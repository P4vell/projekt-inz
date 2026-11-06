import { formatTime } from "../format";
import { type BusyBlock } from "./conflicts";
import { buildDay, focusGaps, preferredFocusWindow } from "./day-model";
import { minuteMs, type Interval } from "./intervals";
import { formatMinutes, meetingsCount, onWeekday, toWeekday, weekdayName } from "./labels";
import {
  summarizeWeek,
  scheduleScoreFromDays,
  type DaySummary,
  type WeekInput,
} from "./schedule-score";
import { rankSlots } from "./scoring";
import { generateSlots, localDateKey } from "./slots";
import { smartConfig } from "./weights";

export type RecommendationKind =
  "focus_block" | "add_buffer" | "limit_day" | "reschedule_meeting" | "adjust_availability";

export type MeetingMeta = {
  id: string;
  title: string;
  eventTypeId: string | null;
  createdBy: "host" | "invitee";
  status: "confirmed" | "pending";
  start: number;
  end: number;
  bufferBefore: number;
  bufferAfter: number;
};

export type EventTypeMeta = {
  id: string;
  bufferAfterMinutes: number;
  maxBookingsPerDay: number | null;
  isActive: boolean;
};

export type RecommendationPayload =
  | { type: "focus_block"; date: string; start: string; end: string }
  | { type: "add_buffer"; eventTypeIds: string[]; bufferMinutes: number }
  | { type: "limit_day"; eventTypeIds: string[]; maxPerDay: number; date: string }
  | {
      type: "reschedule_meeting";
      bookingId: string;
      from: string;
      to: string;
      createdBy: "host" | "invitee";
    };

export type RecommendationDraft = {
  kind: RecommendationKind;
  fingerprint: string;
  title: string;
  description: string;
  payload: RecommendationPayload;
  scoreBefore: number;
  scoreAfter: number;
};

export type RecommendationInput = WeekInput & {
  weekStart: string;
  now: Date;
  meetings: readonly MeetingMeta[];
  eventTypes: readonly EventTypeMeta[];
  canCreateFocusBlocks: boolean;
};

const halfHourMs = 30 * minuteMs;
const kindLimits: Record<RecommendationKind, number> = {
  focus_block: 2,
  reschedule_meeting: 2,
  add_buffer: 1,
  limit_day: 1,
  adjust_availability: 1,
};

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function eventTypesLabel(count: number): string {
  return count === 1 ? "1 typu wydarzenia" : `${count} typów wydarzeń`;
}

function scoreWith(input: RecommendationInput, busy: readonly BusyBlock[]): DaySummary[] {
  return summarizeWeek({ ...input, busy });
}

function focusBlockDrafts(input: RecommendationInput, before: number): RecommendationDraft[] {
  const preferences = input.preferences;
  if (!input.canCreateFocusBlocks || !preferences.protectFocusBlocks) return [];
  const focusMs = preferences.focusMinMinutes * minuteMs;
  const earliest = Math.ceil(input.now.getTime() / halfHourMs) * halfHourMs;
  const drafts: RecommendationDraft[] = [];
  for (const date of input.dates) {
    const day = buildDay(date, input);
    if (day.dayEnd <= earliest || day.focusBlocks.length > 0) continue;
    const gaps = focusGaps(day, preferences)
      .map((gap) => ({ start: Math.max(gap.start, earliest), end: gap.end }))
      .filter((gap) => gap.end - gap.start >= focusMs);
    if (gaps.length === 0) continue;
    const window = preferredFocusWindow(day, preferences, input.timeZone);
    const overlapWith = (gap: Interval) =>
      window ? Math.max(0, Math.min(gap.end, window.end) - Math.max(gap.start, window.start)) : 0;
    const gap = [...gaps].sort((a, b) => overlapWith(b) - overlapWith(a) || a.start - b.start)[0];
    if (!gap) continue;
    const preferredStart = window && overlapWith(gap) > 0 ? window.start : gap.start;
    const start = Math.min(Math.max(preferredStart, gap.start), gap.end - focusMs);
    const block = { start, end: start + focusMs };
    const after = scheduleScoreFromDays(
      scoreWith(input, [...input.busy, { ...block, source: "focus", id: `focus:${date}` }]),
    ).score;
    const range = `${formatTime(new Date(block.start), input.timeZone)}–${formatTime(new Date(block.end), input.timeZone)}`;
    drafts.push({
      kind: "focus_block",
      fingerprint: `${input.weekStart}:focus:${date}`,
      title: `Zablokuj ${formatMinutes(preferences.focusMinMinutes)} skupienia ${onWeekday(day.weekday)}`,
      description: `Dodamy wydarzenie „Czas skupienia” w Google Calendar (${range}), aby nikt nie zarezerwował tego czasu.`,
      payload: {
        type: "focus_block",
        date,
        start: new Date(block.start).toISOString(),
        end: new Date(block.end).toISOString(),
      },
      scoreBefore: before,
      scoreAfter: after,
    });
  }
  return drafts;
}

function bufferDraft(
  input: RecommendationInput,
  days: DaySummary[],
  before: number,
): RecommendationDraft | null {
  const minimum = input.preferences.minBufferMinutes;
  if (minimum === 0) return null;
  const meta = new Map(input.meetings.map((meeting) => [meeting.id, meeting]));
  const eventTypes = new Map(input.eventTypes.map((eventType) => [eventType.id, eventType]));
  const ids = new Set<string>();
  const perDay = new Map<string, number>();
  for (const date of input.dates) {
    const day = buildDay(date, input);
    const sorted = [...day.meetings].sort((a, b) => a.start - b.start);
    for (let index = 1; index < sorted.length; index += 1) {
      const previous = sorted[index - 1];
      const current = sorted[index];
      if (!previous || !current) continue;
      if ((current.start - previous.end) / minuteMs >= minimum) continue;
      perDay.set(date, (perDay.get(date) ?? 0) + 1);
      const eventTypeId = previous.id ? meta.get(previous.id)?.eventTypeId : null;
      const eventType = eventTypeId ? eventTypes.get(eventTypeId) : undefined;
      if (eventType && eventType.bufferAfterMinutes < minimum) ids.add(eventType.id);
    }
  }
  if (ids.size === 0) return null;
  const [worstDate, count] = [...perDay.entries()].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  const worst = days.find((day) => day.date === worstDate);
  const after = scheduleScoreFromDays(days, undefined, { buffers: 1 }).score;
  const sortedIds = [...ids].sort();
  return {
    kind: "add_buffer",
    fingerprint: `${input.weekStart}:buffer:${minimum}:${sortedIds.join(",")}`,
    title: `Dodaj ${minimum}-minutowy bufor`,
    description: `Unikniesz ${count === 1 ? "spotkania" : `${count} spotkań`} bez przerwy${worst ? ` ${onWeekday(worst.weekday)}` : ""}. Ustawimy bufor po spotkaniu dla ${eventTypesLabel(sortedIds.length)}.`,
    payload: { type: "add_buffer", eventTypeIds: sortedIds, bufferMinutes: minimum },
    scoreBefore: before,
    scoreAfter: after,
  };
}

function limitDraft(
  input: RecommendationInput,
  days: DaySummary[],
  before: number,
): RecommendationDraft | null {
  const max = input.preferences.maxMeetingsPerDay;
  const worst = [...days]
    .filter((day) => day.overloaded)
    .sort((a, b) => b.meetings - a.meetings)[0];
  if (!worst) return null;
  const ids = input.eventTypes
    .filter(
      (eventType) =>
        eventType.isActive &&
        (eventType.maxBookingsPerDay === null || eventType.maxBookingsPerDay > max),
    )
    .map((eventType) => eventType.id)
    .sort();
  if (ids.length === 0) return null;
  const after = scheduleScoreFromDays(days, undefined, { overload: 1 }).score;
  return {
    kind: "limit_day",
    fingerprint: `${input.weekStart}:limit:${max}`,
    title: `Ustaw limit ${max} spotkań dziennie`,
    description: `${capitalize(weekdayName(worst.weekday))} ma ${meetingsCount(worst.meetings)} przy Twoim limicie ${max}. Ustawimy dzienny limit rezerwacji dla ${eventTypesLabel(ids.length)}.`,
    payload: { type: "limit_day", eventTypeIds: ids, maxPerDay: max, date: worst.date },
    scoreBefore: before,
    scoreAfter: after,
  };
}

function rescheduleDescription(
  beforeDays: DaySummary[],
  afterDays: DaySummary[],
  originDate: string,
  createdBy: "host" | "invitee",
): string {
  const before = beforeDays.find((day) => day.date === originDate);
  const after = afterDays.find((day) => day.date === originDate);
  let text = "Lepiej rozłożysz spotkania w tygodniu.";
  if (before && after) {
    const focusGain = after.focusMinutes - before.focusMinutes;
    if (focusGain >= 30) {
      text = `Zyskasz ${formatMinutes(focusGain)} nieprzerwanego czasu skupienia ${onWeekday(before.weekday)}.`;
    } else if (before.overloaded && !after.overloaded) {
      text = `${capitalize(weekdayName(before.weekday))} przestanie przekraczać limit spotkań.`;
    } else if (after.fragmentedMinutes < before.fragmentedMinutes) {
      text = `Mniej rozbitych okienek ${onWeekday(before.weekday)}.`;
    } else if (after.bufferViolations < before.bufferViolations) {
      text = `Odzyskasz przerwę między spotkaniami ${onWeekday(before.weekday)}.`;
    }
  }
  return createdBy === "invitee"
    ? `${text} To rezerwacja uczestnika — wyślesz mu link do wyboru nowego terminu.`
    : text;
}

function rescheduleDrafts(
  input: RecommendationInput,
  days: DaySummary[],
  before: number,
): RecommendationDraft[] {
  const availability = input.availability;
  const first = input.dates[0];
  const last = input.dates[input.dates.length - 1];
  if (!availability || !first || !last) return [];
  const troubled = new Set(
    days
      .filter(
        (day) => day.values.fragmentation < 1 || day.values.overload < 1 || day.values.buffers < 1,
      )
      .map((day) => day.date),
  );
  const notice = input.now.getTime() + 2 * 60 * minuteMs;
  const weekStart = buildDay(first, input).dayStart;
  const weekEnd = buildDay(last, input).dayEnd;
  const drafts: RecommendationDraft[] = [];

  for (const meeting of input.meetings) {
    if (meeting.status !== "confirmed" || meeting.start < notice) continue;
    const origin = localDateKey(meeting.start, input.timeZone);
    if (!troubled.has(origin)) continue;
    const busy = input.busy.filter((block) => block.id !== meeting.id);
    const durationMinutes = Math.round((meeting.end - meeting.start) / minuteMs);
    const slots = generateSlots({
      rules: {
        durationMinutes,
        slotIntervalMinutes: 30,
        bufferBeforeMinutes: meeting.bufferBefore,
        bufferAfterMinutes: Math.max(meeting.bufferAfter, input.preferences.minBufferMinutes),
        minimumNoticeMinutes: 120,
        bookingWindowDays: 60,
        maxBookingsPerDay: null,
      },
      availability,
      busy,
      range: { from: new Date(Math.max(weekStart, input.now.getTime())), to: new Date(weekEnd) },
      now: input.now,
    }).filter((slot) => slot.start.getTime() !== meeting.start);
    const candidates = rankSlots(
      slots,
      { ...input, busy, now: input.now },
      { count: smartConfig.recommendations.rescheduleCandidates },
    );
    let best: { start: number; end: number; score: number; days: DaySummary[] } | null = null;
    for (const candidate of candidates) {
      const moved: BusyBlock = {
        id: meeting.id,
        source: "booking",
        start: candidate.start.getTime(),
        end: candidate.end.getTime(),
        bufferBefore: meeting.bufferBefore,
        bufferAfter: meeting.bufferAfter,
      };
      const afterDays = scoreWith(input, [...busy, moved]);
      const score = scheduleScoreFromDays(afterDays).score;
      if (!best || score > best.score)
        best = { start: moved.start, end: moved.end, score, days: afterDays };
    }
    if (!best || best.score <= before) continue;
    const target = new Date(best.start);
    const targetDate = localDateKey(best.start, input.timeZone);
    const targetDay = buildDay(targetDate, input);
    const when =
      targetDate === origin
        ? formatTime(target, input.timeZone)
        : `${toWeekday(targetDay.weekday)}, ${formatTime(target, input.timeZone)}`;
    drafts.push({
      kind: "reschedule_meeting",
      fingerprint: `${input.weekStart}:move:${meeting.id}`,
      title: `Przenieś „${meeting.title}” na ${when}`,
      description: rescheduleDescription(days, best.days, origin, meeting.createdBy),
      payload: {
        type: "reschedule_meeting",
        bookingId: meeting.id,
        from: new Date(meeting.start).toISOString(),
        to: target.toISOString(),
        createdBy: meeting.createdBy,
      },
      scoreBefore: before,
      scoreAfter: best.score,
    });
  }
  return drafts;
}

export function generateRecommendations(input: RecommendationInput): RecommendationDraft[] {
  const days = summarizeWeek(input);
  const before = scheduleScoreFromDays(days).score;
  const candidates = [
    ...focusBlockDrafts(input, before),
    bufferDraft(input, days, before),
    limitDraft(input, days, before),
    ...rescheduleDrafts(input, days, before),
  ].filter(
    (draft): draft is RecommendationDraft =>
      draft !== null && draft.scoreAfter - draft.scoreBefore >= smartConfig.recommendations.minGain,
  );
  const perKind = new Map<RecommendationKind, number>();
  const selected: RecommendationDraft[] = [];
  for (const draft of candidates.sort(
    (a, b) =>
      b.scoreAfter - b.scoreBefore - (a.scoreAfter - a.scoreBefore) ||
      a.fingerprint.localeCompare(b.fingerprint),
  )) {
    const used = perKind.get(draft.kind) ?? 0;
    if (used >= kindLimits[draft.kind]) continue;
    perKind.set(draft.kind, used + 1);
    selected.push(draft);
    if (selected.length >= smartConfig.recommendations.max) break;
  }
  return selected;
}
