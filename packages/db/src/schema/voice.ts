// The waiting room's voice packs (spec A-10 criteria 7–11, 34, 35, 43–45; slice A-10-02). Platform
// data: Shifa's own recordings, one set for every clinic. No clinic, no patient.
// * voice_pack_upload: an archive on its way, sent in chunks; deleted once a pack is made of it or
//   its day is over.
// * voice_pack: a version, its machine check and who sent it. Fixed once checked (guard).
// * voice_clip_audio: a sound once, by its SHA-256, whichever versions hold it. Never changed.
// * voice_pack_clip: what a version says under each key. Never changed.
// * voice_clip_mark: append-only; what a listener heard. The newest row of a clip's key and sound
//   counts, in every version that holds that sound under that key.
// * voice_pack_release: append-only; every publishing and return. The newest is the version in use.
// shifa_platform writes them in their own actions; shifa_app reads by column what was released
// (custom migration).
import { sql } from 'drizzle-orm';
import {
  bytea,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { SHA256_HEX_CHECK } from './columns.ts';

export const VOICE_PACK_STATES = ['checking', 'failed', 'checked'] as const;
export type VoicePackStateName = (typeof VOICE_PACK_STATES)[number];
export const VOICE_VERDICTS = ['right', 'wrong'] as const;
export type VoiceVerdictName = (typeof VOICE_VERDICTS)[number];
export const VOICE_RELEASE_ACTIONS = ['publish', 'restore'] as const;
export type VoiceReleaseActionName = (typeof VOICE_RELEASE_ACTIONS)[number];

const MAX_PACK_BYTES = 20 * 1024 * 1024;
const MAX_CLIP_BYTES = 64 * 1024;

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));
const HASH = sql.raw(SHA256_HEX_CHECK);
const VERSION = sql.raw(`'^20[0-9]{2}[.][1-9][0-9]{0,2}$'`);
const KEY = sql.raw(`'^[a-z0-9_.]{1,40}$'`);
const at = (name: string) => timestamp(name, { withTimezone: true });

export const voicePackUpload = pgTable(
  'voice_pack_upload',
  {
    id: uuid('id').notNull().default(sql`uuidv7()`),
    /** Of the whole archive, as the browser said. */
    size: integer('size').notNull(),
    sha256: text('sha256').notNull(),
    /** What arrived so far, in order. */
    content: bytea('content').notNull().default(sql`''::bytea`),
    createdBy: uuid('created_by').notNull(),
    expiresAt: at('expires_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'voice_pack_upload_pkey', columns: [t.id] }),
    check(
      'voice_pack_upload_size_check',
      sql`${t.size} between 1 and ${sql.raw(String(MAX_PACK_BYTES))}`,
    ),
    check('voice_pack_upload_content_check', sql`octet_length(${t.content}) <= ${t.size}`),
    check('voice_pack_upload_sha256_check', sql`${t.sha256} ~ ${HASH}`),
  ],
);

export const voicePack = pgTable(
  'voice_pack',
  {
    id: uuid('id').notNull().default(sql`uuidv7()`),
    version: text('version').notNull(),
    state: text('state').$type<VoicePackStateName>().notNull(),
    /** What made it, from its manifest. */
    engine: text('engine').notNull(),
    weights: text('weights').notNull(),
    clipCount: integer('clip_count').notNull(),
    /** Of its clips. */
    bytes: integer('bytes').notNull(),
    /** What the machine found: `[{ key, problem }]`. */
    checks: jsonb('checks').$type<{ key: string; problem: string }[]>().notNull(),
    uploadedBy: uuid('uploaded_by').notNull(),
    uploadedByName: text('uploaded_by_name').notNull(),
    uploadedAt: at('uploaded_at').notNull(),
    checkedAt: at('checked_at'),
  },
  (t) => [
    primaryKey({ name: 'voice_pack_pkey', columns: [t.id] }),
    // A version that failed its check is sent again under the same number.
    uniqueIndex('voice_pack_version_key').on(t.version).where(sql`${t.state} <> 'failed'`),
    check('voice_pack_version_check', sql`${t.version} ~ ${VERSION}`),
    check('voice_pack_state_check', sql`${t.state} in (${words(VOICE_PACK_STATES)})`),
    check('voice_pack_checked_check', sql`(${t.checkedAt} is null) = (${t.state} = 'checking')`),
    check('voice_pack_checks_check', sql`jsonb_typeof(${t.checks}) = 'array'`),
    check(
      'voice_pack_failed_check',
      sql`${t.state} <> 'checked' or jsonb_array_length(${t.checks}) = 0`,
    ),
  ],
);

export const voiceClipAudio = pgTable(
  'voice_clip_audio',
  {
    id: uuid('id').notNull().default(sql`uuidv7()`),
    sha256: text('sha256').notNull(),
    /** Ogg Opus. */
    bytes: bytea('bytes').notNull(),
  },
  (t) => [
    primaryKey({ name: 'voice_clip_audio_pkey', columns: [t.id] }),
    unique('voice_clip_audio_sha256_key').on(t.sha256),
    check('voice_clip_audio_sha256_check', sql`encode(sha256(${t.bytes}), 'hex') = ${t.sha256}`),
    check(
      'voice_clip_audio_bytes_check',
      sql`octet_length(${t.bytes}) between 1 and ${sql.raw(String(MAX_CLIP_BYTES))}`,
    ),
  ],
);

export const voicePackClip = pgTable(
  'voice_pack_clip',
  {
    id: uuid('id').notNull().default(sql`uuidv7()`),
    packId: uuid('pack_id').notNull(),
    key: text('key').notNull(),
    sha256: text('sha256').notNull(),
    ms: integer('ms').notNull(),
  },
  (t) => [
    primaryKey({ name: 'voice_pack_clip_pkey', columns: [t.id] }),
    unique('voice_pack_clip_key_key').on(t.packId, t.key),
    // The target of a mark's foreign key: the sound that was heard is the pack's.
    unique('voice_pack_clip_sound_key').on(t.packId, t.key, t.sha256),
    index('voice_pack_clip_sha256_idx').on(t.sha256),
    foreignKey({
      name: 'voice_pack_clip_pack_fk',
      columns: [t.packId],
      foreignColumns: [voicePack.id],
    }),
    foreignKey({
      name: 'voice_pack_clip_audio_fk',
      columns: [t.sha256],
      foreignColumns: [voiceClipAudio.sha256],
    }),
    check('voice_pack_clip_key_check', sql`${t.key} ~ ${KEY}`),
    check('voice_pack_clip_ms_check', sql`${t.ms} between 1 and 60000`),
  ],
);

export const voiceClipMark = pgTable(
  'voice_clip_mark',
  {
    id: uuid('id').notNull().default(sql`uuidv7()`),
    /** The marks of this key and sound in order; taken under its advisory lock. */
    seq: integer('seq').notNull(),
    clipKey: text('clip_key').notNull(),
    sha256: text('sha256').notNull(),
    /** The version it was heard in. */
    packId: uuid('pack_id').notNull(),
    verdict: text('verdict').$type<VoiceVerdictName>().notNull(),
    /** The listener, as typed by the super admin. */
    reviewer: text('reviewer').notNull(),
    markedBy: uuid('marked_by').notNull(),
    at: at('at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'voice_clip_mark_pkey', columns: [t.id] }),
    unique('voice_clip_mark_seq_key').on(t.clipKey, t.sha256, t.seq),
    foreignKey({
      name: 'voice_clip_mark_clip_fk',
      columns: [t.packId, t.clipKey, t.sha256],
      foreignColumns: [voicePackClip.packId, voicePackClip.key, voicePackClip.sha256],
    }),
    check('voice_clip_mark_verdict_check', sql`${t.verdict} in (${words(VOICE_VERDICTS)})`),
    check('voice_clip_mark_reviewer_check', sql`char_length(${t.reviewer}) between 1 and 120`),
  ],
);

export const voicePackRelease = pgTable(
  'voice_pack_release',
  {
    id: uuid('id').notNull().default(sql`uuidv7()`),
    /** The releases in order; taken under the packs' advisory lock. */
    seq: integer('seq').notNull(),
    packId: uuid('pack_id').notNull(),
    action: text('action').$type<VoiceReleaseActionName>().notNull(),
    releasedBy: uuid('released_by').notNull(),
    releasedByName: text('released_by_name').notNull(),
    at: at('at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'voice_pack_release_pkey', columns: [t.id] }),
    unique('voice_pack_release_seq_key').on(t.seq),
    check('voice_pack_release_seq_check', sql`${t.seq} >= 1`),
    // Published once; after that a version is returned to.
    uniqueIndex('voice_pack_release_publish_key').on(t.packId).where(sql`${t.action} = 'publish'`),
    index('voice_pack_release_pack_id_idx').on(t.packId),
    foreignKey({
      name: 'voice_pack_release_pack_fk',
      columns: [t.packId],
      foreignColumns: [voicePack.id],
    }),
    check('voice_pack_release_action_check', sql`${t.action} in (${words(VOICE_RELEASE_ACTIONS)})`),
  ],
);
