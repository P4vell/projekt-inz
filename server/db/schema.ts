import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const createdAt = () => timestamptz("created_at").notNull().defaultNow();
const updatedAt = () =>
  timestamptz("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

export const connectionStatusEnum = pgEnum("calendar_connection_status", [
  "connected",
  "disconnected",
  "error",
]);
export const bookingStatusEnum = pgEnum("booking_status", [
  "pending",
  "confirmed",
  "cancelled",
  "declined",
]);
export const bookingCreatorEnum = pgEnum("booking_creator", ["invitee", "host"]);
export const cancelledByEnum = pgEnum("booking_cancelled_by", ["invitee", "host"]);
export const locationKindEnum = pgEnum("location_kind", [
  "google_meet",
  "phone",
  "in_person",
  "custom_url",
]);
export const questionKindEnum = pgEnum("question_kind", ["text", "textarea", "select"]);
export const bookingTokenPurposeEnum = pgEnum("booking_token_purpose", ["reschedule", "cancel"]);
export const googleSyncStatusEnum = pgEnum("google_sync_status", [
  "not_applicable",
  "pending",
  "synced",
  "failed",
]);
export const recommendationStatusEnum = pgEnum("recommendation_status", [
  "proposed",
  "applied",
  "dismissed",
]);
export const recommendationKindEnum = pgEnum("recommendation_kind", [
  "focus_block",
  "add_buffer",
  "limit_day",
  "reschedule_meeting",
  "adjust_availability",
]);
export const timeFormatEnum = pgEnum("time_format", ["24h", "12h"]);
export const dateFormatEnum = pgEnum("date_format", ["short", "numeric", "iso"]);

export const users = pgTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").notNull().unique(),
  emailVerified: timestamp("email_verified", { withTimezone: true, mode: "date" }),
  image: text("image"),
  createdAt: createdAt(),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (table) => [
    primaryKey({ columns: [table.provider, table.providerAccountId] }),
    index("accounts_user_id_idx").on(table.userId),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    sessionToken: text("session_token").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expires: timestamp("expires", { withTimezone: true, mode: "date" }).notNull(),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)],
);

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { withTimezone: true, mode: "date" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.identifier, table.token] })],
);

export const passwordCredentials = pgTable("password_credentials", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  passwordHash: text("password_hash").notNull(),
  updatedAt: updatedAt(),
});

export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamptz("expires_at").notNull(),
    usedAt: timestamptz("used_at"),
    createdAt: createdAt(),
  },
  (table) => [index("password_reset_tokens_user_id_idx").on(table.userId)],
);

export const profiles = pgTable("profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  slug: text("slug").notNull().unique(),
  bio: text("bio"),
  timeZone: text("time_zone").notNull().default("Europe/Warsaw"),
  timeFormat: timeFormatEnum("time_format").notNull().default("24h"),
  dateFormat: dateFormatEnum("date_format").notNull().default("short"),
  onboardingStep: integer("onboarding_step").notNull().default(1),
  onboardingCompleted: boolean("onboarding_completed").notNull().default(false),
  avatar: bytea("avatar"),
  avatarMimeType: text("avatar_mime_type"),
  avatarUpdatedAt: timestamptz("avatar_updated_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const calendarConnections = pgTable(
  "calendar_connections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull().default("google"),
    providerAccountId: text("provider_account_id").notNull(),
    accountEmail: text("account_email").notNull(),
    accessTokenEncrypted: text("access_token_encrypted"),
    accessTokenExpiresAt: timestamptz("access_token_expires_at"),
    refreshTokenEncrypted: text("refresh_token_encrypted"),
    scope: text("scope"),
    status: connectionStatusEnum("status").notNull().default("connected"),
    lastSyncedAt: timestamptz("last_synced_at"),
    lastError: text("last_error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("calendar_connections_user_provider_idx").on(table.userId, table.provider),
  ],
);

export const connectedCalendars = pgTable(
  "connected_calendars",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    connectionId: uuid("connection_id")
      .notNull()
      .references(() => calendarConnections.id, { onDelete: "cascade" }),
    googleCalendarId: text("google_calendar_id").notNull(),
    summary: text("summary").notNull(),
    backgroundColor: text("background_color"),
    isPrimary: boolean("is_primary").notNull().default(false),
    accessRole: text("access_role").notNull().default("reader"),
    checkConflicts: boolean("check_conflicts").notNull().default(false),
    isWriteTarget: boolean("is_write_target").notNull().default(false),
    syncToken: text("sync_token"),
    lastSyncedAt: timestamptz("last_synced_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("connected_calendars_connection_calendar_idx").on(
      table.connectionId,
      table.googleCalendarId,
    ),
    uniqueIndex("connected_calendars_single_write_target_idx")
      .on(table.connectionId)
      .where(sql`${table.isWriteTarget}`),
  ],
);

export const externalEvents = pgTable(
  "external_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    calendarId: uuid("calendar_id")
      .notNull()
      .references(() => connectedCalendars.id, { onDelete: "cascade" }),
    googleEventId: text("google_event_id").notNull(),
    summary: text("summary"),
    startAt: timestamptz("start_at").notNull(),
    endAt: timestamptz("end_at").notNull(),
    isAllDay: boolean("is_all_day").notNull().default(false),
    isBusy: boolean("is_busy").notNull().default(true),
    slotlyBookingId: uuid("slotly_booking_id"),
    slotlyFocusBlock: boolean("slotly_focus_block").notNull().default(false),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("external_events_calendar_event_idx").on(table.calendarId, table.googleEventId),
    index("external_events_calendar_start_idx").on(table.calendarId, table.startAt),
  ],
);

export const freebusyCache = pgTable(
  "freebusy_cache",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    connectionId: uuid("connection_id")
      .notNull()
      .references(() => calendarConnections.id, { onDelete: "cascade" }),
    rangeStart: timestamptz("range_start").notNull(),
    rangeEnd: timestamptz("range_end").notNull(),
    busy: jsonb("busy").$type<Array<{ start: string; end: string }>>().notNull(),
    expiresAt: timestamptz("expires_at").notNull(),
  },
  (table) => [
    uniqueIndex("freebusy_cache_range_idx").on(
      table.connectionId,
      table.rangeStart,
      table.rangeEnd,
    ),
  ],
);

export const availabilitySchedules = pgTable(
  "availability_schedules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    timeZone: text("time_zone").notNull(),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("availability_schedules_user_id_idx").on(table.userId),
    uniqueIndex("availability_schedules_single_default_idx")
      .on(table.userId)
      .where(sql`${table.isDefault}`),
  ],
);

export const availabilityRules = pgTable(
  "availability_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    scheduleId: uuid("schedule_id")
      .notNull()
      .references(() => availabilitySchedules.id, { onDelete: "cascade" }),
    weekday: integer("weekday").notNull(),
    startMinute: integer("start_minute").notNull(),
    endMinute: integer("end_minute").notNull(),
  },
  (table) => [index("availability_rules_schedule_id_idx").on(table.scheduleId)],
);

export type MinuteRange = { start: number; end: number };

export const availabilityOverrides = pgTable(
  "availability_overrides",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    scheduleId: uuid("schedule_id")
      .notNull()
      .references(() => availabilitySchedules.id, { onDelete: "cascade" }),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    isUnavailable: boolean("is_unavailable").notNull().default(true),
    ranges: jsonb("ranges").$type<MinuteRange[]>().notNull().default([]),
    label: text("label"),
    createdAt: createdAt(),
  },
  (table) => [index("availability_overrides_schedule_id_idx").on(table.scheduleId)],
);

export const eventTypes = pgTable(
  "event_types",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scheduleId: uuid("schedule_id").references(() => availabilitySchedules.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description"),
    durationMinutes: integer("duration_minutes").notNull(),
    color: text("color").notNull().default("primary"),
    locationKind: locationKindEnum("location_kind").notNull().default("google_meet"),
    locationValue: text("location_value"),
    minimumNoticeMinutes: integer("minimum_notice_minutes").notNull().default(240),
    bookingWindowDays: integer("booking_window_days").notNull().default(60),
    bufferBeforeMinutes: integer("buffer_before_minutes").notNull().default(0),
    bufferAfterMinutes: integer("buffer_after_minutes").notNull().default(0),
    maxBookingsPerDay: integer("max_bookings_per_day"),
    slotIntervalMinutes: integer("slot_interval_minutes"),
    requiresConfirmation: boolean("requires_confirmation").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    position: integer("position").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("event_types_user_slug_idx").on(table.userId, table.slug),
    index("event_types_schedule_id_idx").on(table.scheduleId),
  ],
);

export const eventTypeQuestions = pgTable(
  "event_type_questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventTypeId: uuid("event_type_id")
      .notNull()
      .references(() => eventTypes.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    kind: questionKindEnum("kind").notNull(),
    required: boolean("required").notNull().default(false),
    options: jsonb("options").$type<string[]>().notNull().default([]),
    position: integer("position").notNull().default(0),
  },
  (table) => [index("event_type_questions_event_type_id_idx").on(table.eventTypeId)],
);

export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: text("host_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventTypeId: uuid("event_type_id").references(() => eventTypes.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    startAt: timestamptz("start_at").notNull(),
    endAt: timestamptz("end_at").notNull(),
    status: bookingStatusEnum("status").notNull(),
    inviteeName: text("invitee_name").notNull(),
    inviteeEmail: text("invitee_email").notNull(),
    inviteeTimeZone: text("invitee_time_zone").notNull(),
    hostNotes: text("host_notes"),
    locationKind: locationKindEnum("location_kind").notNull(),
    locationValue: text("location_value"),
    meetUrl: text("meet_url"),
    bufferBeforeMinutes: integer("buffer_before_minutes").notNull().default(0),
    bufferAfterMinutes: integer("buffer_after_minutes").notNull().default(0),
    googleCalendarId: text("google_calendar_id"),
    googleEventId: text("google_event_id"),
    googleEtag: text("google_etag"),
    googleSyncStatus: googleSyncStatusEnum("google_sync_status")
      .notNull()
      .default("not_applicable"),
    googleSyncError: text("google_sync_error"),
    cancelReason: text("cancel_reason"),
    cancelledAt: timestamptz("cancelled_at"),
    cancelledBy: cancelledByEnum("cancelled_by"),
    createdBy: bookingCreatorEnum("created_by").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("bookings_host_start_idx").on(table.hostId, table.startAt),
    index("bookings_event_type_id_idx").on(table.eventTypeId),
    index("bookings_host_status_idx").on(table.hostId, table.status),
  ],
);

export const bookingAnswers = pgTable(
  "booking_answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    questionId: uuid("question_id").references(() => eventTypeQuestions.id, {
      onDelete: "set null",
    }),
    label: text("label").notNull(),
    answer: text("answer").notNull(),
    position: integer("position").notNull().default(0),
  },
  (table) => [
    index("booking_answers_booking_id_idx").on(table.bookingId),
    index("booking_answers_question_id_idx").on(table.questionId),
  ],
);

export const bookingTokens = pgTable(
  "booking_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    purpose: bookingTokenPurposeEnum("purpose").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamptz("expires_at").notNull(),
    usedAt: timestamptz("used_at"),
    createdAt: createdAt(),
  },
  (table) => [index("booking_tokens_booking_id_idx").on(table.bookingId)],
);

export type PreferredWindow = { start: number; end: number; weight: number };

export const schedulingPreferences = pgTable("scheduling_preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  preferredWindows: jsonb("preferred_windows").$type<PreferredWindow[]>().notNull().default([]),
  maxMeetingsPerDay: integer("max_meetings_per_day").notNull().default(5),
  minBufferMinutes: integer("min_buffer_minutes").notNull().default(15),
  groupMeetings: boolean("group_meetings").notNull().default(true),
  protectFocusBlocks: boolean("protect_focus_blocks").notNull().default(true),
  focusMinMinutes: integer("focus_min_minutes").notNull().default(120),
  focusPreferredStartMinute: integer("focus_preferred_start_minute").notNull().default(540),
  focusPreferredEndMinute: integer("focus_preferred_end_minute").notNull().default(720),
  avoidWeekdays: jsonb("avoid_weekdays").$type<number[]>().notNull().default([]),
  updatedAt: updatedAt(),
});

export const recommendations = pgTable(
  "recommendations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    weekStart: date("week_start", { mode: "string" }).notNull(),
    kind: recommendationKindEnum("kind").notNull(),
    status: recommendationStatusEnum("status").notNull().default("proposed"),
    fingerprint: text("fingerprint").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    scoreBefore: integer("score_before").notNull(),
    scoreAfter: integer("score_after").notNull(),
    resultReference: text("result_reference"),
    createdAt: createdAt(),
    resolvedAt: timestamptz("resolved_at"),
  },
  (table) => [
    uniqueIndex("recommendations_user_fingerprint_idx").on(table.userId, table.fingerprint),
    index("recommendations_user_week_idx").on(table.userId, table.weekStart),
  ],
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: timestamptz("window_start").notNull(),
  count: integer("count").notNull(),
});
