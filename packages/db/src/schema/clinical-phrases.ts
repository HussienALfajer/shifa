// «عباراتي» (spec A-07 criterion 41; slice A-07-06): what a doctor types for themselves, theirs in
// every clinic they work in. Person-level tables, the only ones of the clinical record: no
// tenant_id; ENABLE + FORCE RLS on `user_id = current_user_id()` for every command, so neither
// another person nor a query of a clinic reaches a row (packages/db/test/phrases.test.ts).
// * doctor_phrase: a phrase of one section, in the doctor's order, with its use count. Deleted
//   softly for the seconds an undo lasts, then for good by the doctor's next write.
// * doctor_hidden_phrase: a platform phrase the doctor hid from their own suggestions.
import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, updatedAt } from './columns.ts';
import { user } from './identity.ts';

const userId = () =>
  uuid('user_id')
    .notNull()
    .references(() => user.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

export const doctorPhrase = pgTable(
  'doctor_phrase',
  {
    userId: userId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    /** The note's section, the same in every template version. */
    linkId: text('link_id').notNull(),
    label: text('label'),
    text: text('text').notNull(),
    position: integer('position').notNull(),
    useCount: integer('use_count').notNull().default(0),
    lastUsedAt: at('last_used_at'),
    version: integer('version').notNull().default(1),
    deletedAt: at('deleted_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'doctor_phrase_pkey', columns: [t.userId, t.id] }),
    check(
      'doctor_phrase_check',
      sql`${t.linkId} ~ '^[a-z][a-z0-9_]{0,63}$' and char_length(${t.text}) between 1 and 500 and (${t.label} is null or char_length(${t.label}) between 1 and 24)`,
    ),
    check(
      'doctor_phrase_counts_check',
      sql`${t.position} >= 0 and ${t.useCount} >= 0 and ${t.version} >= 1`,
    ),
  ],
);

export const doctorHiddenPhrase = pgTable(
  'doctor_hidden_phrase',
  {
    userId: userId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    /** The platform phrase's id, the same in every version of the list. */
    phraseId: text('phrase_id').notNull(),
    hiddenAt: at('hidden_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'doctor_hidden_phrase_pkey', columns: [t.userId, t.id] }),
    unique('doctor_hidden_phrase_user_id_phrase_id_key').on(t.userId, t.phraseId),
    check('doctor_hidden_phrase_check', sql`${t.phraseId} ~ '^[a-z0-9_:-]{1,80}$'`),
  ],
);
