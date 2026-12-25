// The doctors a patient searches over all clinics (spec A-11b criteria 13, 58, 60; slice A-11b-04).
// * published_doctor: one listed doctor of one published clinic, taken from its published copy: the
//   folded names, the places, the nearest free time as last computed, and the answer strangers get.
//   Public fields only and the ids that refresh it, which no answer carries. A clinic writes its own
//   rows; every stranger reads all. A clinic's stopped page has none.
import { sql } from 'drizzle-orm';
import { check, index, jsonb, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { tenant } from './platform.ts';
import { MEDICAL_SPECIALTIES, type MedicalSpecialtyName } from './public-directory.ts';

const at = (name: string) => timestamp(name, { withTimezone: true });
const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const publishedDoctor = pgTable(
  'published_doctor',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => tenant.id),
    memberId: uuid('member_id').notNull(),
    /** The names as a search folds them (ADR-0034). */
    nameKey: text('name_key').notNull(),
    clinicKey: text('clinic_key').notNull(),
    specialty: text('specialty').$type<MedicalSpecialtyName>().notNull(),
    cityIds: uuid('city_ids').array().notNull(),
    areaIds: uuid('area_ids').array().notNull(),
    /** Null: not booked online, or nothing free. */
    nearestAt: at('nearest_at'),
    /** The API's `FoundDoctor`; read back through its own schema. */
    content: jsonb('content').$type<unknown>().notNull(),
    refreshedAt: at('refreshed_at').notNull(),
  },
  (t) => [
    unique('published_doctor_clinic_id_member_id_key').on(t.clinicId, t.memberId),
    index('published_doctor_specialty_nearest_at_idx').on(t.specialty, t.nearestAt),
    check(
      'published_doctor_check',
      sql`${t.specialty} in (${words(MEDICAL_SPECIALTIES)})
        and char_length(${t.nameKey}) <= 400 and char_length(${t.clinicKey}) <= 400
        and jsonb_typeof(${t.content}) = 'object' and octet_length(${t.content}::text) <= 20000`,
    ),
  ],
);
