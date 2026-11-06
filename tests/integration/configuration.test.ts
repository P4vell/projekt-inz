import { beforeEach, describe, expect, it } from "vitest";
import { eventTypeSchema } from "@/lib/validation/event-type";
import {
  addOverride,
  createSchedule,
  deleteOverride,
  deleteSchedule,
  getDefaultSchedule,
  getOwnedSchedule,
  listSchedules,
  setDefaultSchedule,
  updateSchedule,
} from "@/server/services/availability";
import {
  createEventType,
  deleteEventType,
  duplicateEventType,
  getOwnedEventType,
  listEventTypes,
  setEventTypeActive,
  updateEventType,
} from "@/server/services/event-types";
import {
  isSlugAvailable,
  saveProfileBasics,
  suggestAvailableSlug,
} from "@/server/services/profile";
import { createTestUser, resetDatabase } from "../support/db";

const eventTypeInput = (overrides: Record<string, unknown> = {}) =>
  eventTypeSchema.parse({
    name: "Konsultacja",
    slug: "konsultacja",
    description: "",
    durationMinutes: 30,
    color: "primary",
    locationKind: "google_meet",
    locationValue: "",
    scheduleId: null,
    minimumNoticeMinutes: 60,
    bookingWindowDays: 30,
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 0,
    maxBookingsPerDay: null,
    slotIntervalMinutes: null,
    requiresConfirmation: false,
    isActive: true,
    questions: [{ label: "Temat", kind: "text", required: true, options: [] }],
    ...overrides,
  });

beforeEach(async () => {
  await resetDatabase();
});

describe("profile slugs", () => {
  it("rejects taken and reserved slugs and suggests free ones", async () => {
    const anna = await createTestUser({ slug: "anna-kowalska" });
    const other = await createTestUser();
    expect(await isSlugAvailable("anna-kowalska", other.id)).toBe(false);
    expect(await isSlugAvailable("anna-kowalska", anna.id)).toBe(true);
    expect(await isSlugAvailable("app", other.id)).toBe(false);
    expect(await suggestAvailableSlug("Anna Kowalska", other.id)).toBe("anna-kowalska-2");
    const result = await saveProfileBasics(other.id, { name: "Anna", slug: "anna-kowalska" });
    expect(result.ok).toBe(false);
  });
});

describe("event types", () => {
  it("supports the full lifecycle with ownership checks", async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const created = await createEventType(owner.id, eventTypeInput());
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    expect(await getOwnedEventType(stranger.id, created.data.id)).toBeNull();
    expect((await updateEventType(stranger.id, created.data.id, eventTypeInput())).ok).toBe(false);
    expect((await deleteEventType(stranger.id, created.data.id)).ok).toBe(false);

    const duplicate = await createEventType(owner.id, eventTypeInput());
    expect(duplicate).toMatchObject({ ok: false, fieldErrors: { slug: expect.any(String) } });

    const loaded = await getOwnedEventType(owner.id, created.data.id);
    const questionId = loaded?.questions[0]?.id;
    expect(questionId).toBeDefined();
    const updated = await updateEventType(
      owner.id,
      created.data.id,
      eventTypeInput({
        name: "Konsultacja 45",
        durationMinutes: 45,
        questions: [
          { id: questionId, label: "Temat rozmowy", kind: "text", required: true, options: [] },
          { label: "Branża", kind: "select", required: false, options: ["IT", "Finanse"] },
        ],
      }),
    );
    expect(updated.ok).toBe(true);
    const reloaded = await getOwnedEventType(owner.id, created.data.id);
    expect(reloaded?.durationMinutes).toBe(45);
    expect(reloaded?.questions.map((question) => question.label)).toEqual([
      "Temat rozmowy",
      "Branża",
    ]);
    expect(reloaded?.questions[0]?.id).toBe(questionId);

    const copy = await duplicateEventType(owner.id, created.data.id);
    expect(copy.ok).toBe(true);
    const copyAgain = await duplicateEventType(owner.id, created.data.id);
    expect(copyAgain.ok).toBe(true);
    const all = await listEventTypes(owner.id);
    expect(all.map((eventType) => eventType.slug).sort()).toEqual([
      "konsultacja",
      "konsultacja-kopia",
      "konsultacja-kopia-2",
    ]);
    expect(all.filter((eventType) => eventType.isActive)).toHaveLength(1);

    await setEventTypeActive(owner.id, created.data.id, false);
    expect(await listEventTypes(owner.id, { activeOnly: true })).toHaveLength(0);
    expect(await listEventTypes(owner.id, { query: "kopia" })).toHaveLength(2);
    expect(await listEventTypes(owner.id, { query: "100%_" })).toHaveLength(0);
    expect((await deleteEventType(owner.id, created.data.id)).ok).toBe(true);
  });

  it("refuses schedules owned by someone else", async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const foreign = await createSchedule(stranger.id, { name: "Obcy", timeZone: "UTC" });
    if (!foreign.ok) throw new Error("setup failed");
    const result = await createEventType(owner.id, eventTypeInput({ scheduleId: foreign.data.id }));
    expect(result.ok).toBe(false);
  });
});

describe("availability schedules", () => {
  it("keeps exactly one default schedule and protects it from deletion", async () => {
    const owner = await createTestUser();
    const first = await createSchedule(owner.id, {
      name: "Godziny pracy",
      timeZone: "Europe/Warsaw",
    });
    const second = await createSchedule(owner.id, {
      name: "Wieczory",
      timeZone: "Europe/Warsaw",
      rules: [],
    });
    if (!first.ok || !second.ok) throw new Error("setup failed");

    expect((await getDefaultSchedule(owner.id))?.id).toBe(first.data.id);
    expect((await deleteSchedule(owner.id, first.data.id)).ok).toBe(false);
    expect((await setDefaultSchedule(owner.id, second.data.id)).ok).toBe(true);
    expect((await getDefaultSchedule(owner.id))?.id).toBe(second.data.id);
    const schedules = await listSchedules(owner.id);
    expect(schedules.filter((schedule) => schedule.isDefault)).toHaveLength(1);
    expect(schedules[0]?.id).toBe(second.data.id);
    expect((await deleteSchedule(owner.id, first.data.id)).ok).toBe(true);
  });

  it("replaces rules and manages overrides with ownership checks", async () => {
    const owner = await createTestUser();
    const stranger = await createTestUser();
    const schedule = await createSchedule(owner.id, {
      name: "Godziny pracy",
      timeZone: "Europe/Warsaw",
    });
    if (!schedule.ok) throw new Error("setup failed");

    const rules = [
      { weekday: 1, start: 540, end: 720 },
      { weekday: 1, start: 780, end: 1020 },
    ];
    expect(
      (await updateSchedule(stranger.id, schedule.data.id, { name: "X", timeZone: "UTC", rules }))
        .ok,
    ).toBe(false);
    await updateSchedule(owner.id, schedule.data.id, { name: "Nowa", timeZone: "UTC", rules });
    const loaded = await getOwnedSchedule(owner.id, schedule.data.id);
    expect(loaded?.name).toBe("Nowa");
    expect(loaded?.rules.map((rule) => [rule.weekday, rule.startMinute, rule.endMinute])).toEqual([
      [1, 540, 720],
      [1, 780, 1020],
    ]);

    const override = {
      startDate: "2026-12-24",
      endDate: "2026-12-26",
      isUnavailable: true,
      ranges: [],
    };
    expect((await addOverride(stranger.id, schedule.data.id, override)).ok).toBe(false);
    expect(
      (await addOverride(owner.id, schedule.data.id, { ...override, label: "Urlop" })).ok,
    ).toBe(true);
    const overrideId = (await getOwnedSchedule(owner.id, schedule.data.id))?.overrides[0]?.id;
    if (!overrideId) throw new Error("override missing");
    expect((await deleteOverride(stranger.id, overrideId)).ok).toBe(false);
    expect((await deleteOverride(owner.id, overrideId)).ok).toBe(true);
  });
});
