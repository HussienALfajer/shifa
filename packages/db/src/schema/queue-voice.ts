// Voice calling in a branch (spec A-10 criteria 2, 3, 21–28, 36, 40, 41, 45; slice A-10-03): what it
// says, how loud, who speaks and what became of each call. Tenant tables: tenant_id leads every key
// and index, ENABLE + FORCE RLS with the tenant policy (custom migration), an isolation case each.
// Nothing of a patient: numbers, ids, keys, times and the room's own name.
// * queue_voice: a branch's voice document (one row from its first save) and its mute, which has its
//   own columns so that muting never makes the owner's open page stale.
// * queue_voice_room: the ready phrase of a room; `room_name` is its name when the owner last looked,
//   so a renamed room can be shown to be checked.
// * queue_voice_screen: whether a screen speaks, its correction, and what its device last said of its
//   sound; `screen_id` null is the reception's own window. `speaks` null: the owner has not said.
// * queue_call_result: what one screen did with one call, written once and never changed.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt } from './columns.ts';
import { tenant } from './platform.ts';
import { queueCall } from './queue-calls.ts';
import { queueScreen } from './queue-screens.ts';
import { room } from './scheduling.ts';
import { branch } from './tenancy.ts';

/** What a device says of its sound. */
export const SOUND_REPORTS = [
  'on',
  'blocked',
  'downloading',
  'quiet',
  'muted',
  'show_only',
  'off',
] as const;
/** What a screen did with a call; the first three were heard. */
export const CALL_RESULTS = ['voice', 'partial', 'chime', 'silent', 'missed'] as const;
export const CALL_RESULT_REASONS = [
  'blocked',
  'quiet',
  'muted',
  'show_only',
  'clip_missing',
  'clip_stopped',
  'undone',
  'late',
  'voice_off',
] as const;

const keys = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(', '));
const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });
const VERSION = sql.raw(`'^20[0-9]{2}[.][1-9][0-9]{0,2}$'`);

/** A daily time of its own volume; null is silence. Checked by the API (`voicePeriods`). */
export interface StoredVoicePeriod {
  from: string;
  to: string;
  volume: number | null;
}

export const queueVoice = pgTable(
  'queue_voice',
  {
    tenantId: tenantId(),
    branchId: uuid('branch_id').notNull(),
    enabled: boolean('enabled').notNull(),
    times: smallint('times').notNull(),
    volume: smallint('volume').notNull(),
    periods: jsonb('periods').$type<StoredVoicePeriod[]>().notNull(),
    savedBy: uuid('saved_by').notNull(),
    savedAt: at('saved_at').notNull(),
    mutedUntil: at('muted_until'),
    mutedBy: uuid('muted_by'),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'queue_voice_pkey', columns: [t.tenantId, t.branchId] }),
    foreignKey({
      name: 'queue_voice_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    check('queue_voice_times_check', sql`${t.times} in (1, 2)`),
    check('queue_voice_volume_check', sql`${t.volume} between 10 and 100 and ${t.volume} % 10 = 0`),
    check(
      'queue_voice_periods_check',
      sql`case when jsonb_typeof(${t.periods}) = 'array'
        then jsonb_array_length(${t.periods}) <= 4 else false end`,
    ),
    check('queue_voice_muted_check', sql`(${t.mutedUntil} is null) = (${t.mutedBy} is null)`),
  ],
);

export const queueVoiceRoom = pgTable(
  'queue_voice_room',
  {
    tenantId: tenantId(),
    roomId: uuid('room_id').notNull(),
    /** A key of VOICE_PHRASES; null: the room has none. */
    phraseKey: text('phrase_key'),
    roomName: text('room_name').notNull(),
    setBy: uuid('set_by').notNull(),
    setAt: at('set_at').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'queue_voice_room_pkey', columns: [t.tenantId, t.roomId] }),
    foreignKey({
      name: 'queue_voice_room_room_fk',
      columns: [t.tenantId, t.roomId],
      foreignColumns: [room.tenantId, room.id],
    }),
    check(
      'queue_voice_room_phrase_key_check',
      sql`${t.phraseKey} is null or ${t.phraseKey} ~ '^d[.][a-z]+[.][a-z0-9_-]+$'`,
    ),
  ],
);

export const queueVoiceScreen = pgTable(
  'queue_voice_screen',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().defaultRandom(),
    branchId: uuid('branch_id').notNull(),
    /** Null: the reception's own window. */
    screenId: uuid('screen_id'),
    speaks: boolean('speaks'),
    /** Calls before it are not held against a screen told to speak later. */
    speaksSince: at('speaks_since'),
    correction: smallint('correction').notNull().default(0),
    sound: text('sound').$type<(typeof SOUND_REPORTS)[number]>(),
    percent: smallint('percent'),
    /** The version it holds whole. */
    packVersion: text('pack_version'),
    soundAt: at('sound_at'),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'queue_voice_screen_pkey', columns: [t.tenantId, t.id] }),
    unique('queue_voice_screen_branch_screen_key')
      .on(t.tenantId, t.branchId, t.screenId)
      .nullsNotDistinct(),
    foreignKey({
      name: 'queue_voice_screen_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'queue_voice_screen_screen_fk',
      columns: [t.tenantId, t.screenId],
      foreignColumns: [queueScreen.tenantId, queueScreen.id],
    }),
    check(
      'queue_voice_screen_correction_check',
      sql`${t.correction} between -50 and 50 and ${t.correction} % 10 = 0`,
    ),
    check(
      'queue_voice_screen_sound_check',
      sql`(${t.sound} is null) = (${t.soundAt} is null)
        and (${t.sound} is null or ${t.sound} in (${keys(SOUND_REPORTS)}))`,
    ),
    check(
      'queue_voice_screen_percent_check',
      sql`${t.percent} is null or ${t.percent} between 0 and 100`,
    ),
    check(
      'queue_voice_screen_pack_version_check',
      sql`${t.packVersion} is null or ${t.packVersion} ~ ${VERSION}`,
    ),
  ],
);

export const queueCallResult = pgTable(
  'queue_call_result',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().defaultRandom(),
    callId: uuid('call_id').notNull(),
    /** Null: the reception's own window. */
    screenId: uuid('screen_id'),
    result: text('result').$type<(typeof CALL_RESULTS)[number]>().notNull(),
    reason: text('reason').$type<(typeof CALL_RESULT_REASONS)[number]>(),
    /** When the device says it happened, kept between the call and its report. */
    at: at('at').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'queue_call_result_pkey', columns: [t.tenantId, t.id] }),
    unique('queue_call_result_call_screen_key')
      .on(t.tenantId, t.callId, t.screenId)
      .nullsNotDistinct(),
    foreignKey({
      name: 'queue_call_result_call_fk',
      columns: [t.tenantId, t.callId],
      foreignColumns: [queueCall.tenantId, queueCall.id],
    }),
    foreignKey({
      name: 'queue_call_result_screen_fk',
      columns: [t.tenantId, t.screenId],
      foreignColumns: [queueScreen.tenantId, queueScreen.id],
    }),
    check('queue_call_result_result_check', sql`${t.result} in (${keys(CALL_RESULTS)})`),
    check(
      'queue_call_result_reason_check',
      sql`${t.reason} is null or ${t.reason} in (${keys(CALL_RESULT_REASONS)})`,
    ),
  ],
);
