// A clinic's own drugs and a doctor's favourite ones (spec A-08 criteria 3, 4, 42, 54; slice
// A-08-02). Tenant tables: tenant_id leads every key and index, ENABLE + FORCE RLS with the tenant
// policy (custom migration), an isolation case each. The platform's own list is code
// (@shifa/clinical-templates).
// * clinic_drug: what the clinic added, edited, archived and restored in place, never deleted. The
//   same name, strength and form is there once while active: `match_key` is the name and the
//   strength folded (Arabic spelling, case, spaces) by the API.
// * doctor_drug_favourite: the drugs a doctor starred in this clinic, each with the dose they
//   usually write. A platform drug is named by its id in the list, a clinic one by its row.
// What a doctor prefers is the clinic's: never in audit data, logs, errors or signals.
import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { tenant } from './platform.ts';
import { membership } from './tenancy.ts';

export const DRUG_SOURCES = ['platform', 'clinic'] as const;
export type DrugSourceName = (typeof DRUG_SOURCES)[number];

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

export const clinicDrug = pgTable(
  'clinic_drug',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    /** As the clinic typed it, in Arabic or Latin. */
    name: text('name').notNull(),
    strength: text('strength'),
    /** A key of the platform's forms. */
    form: text('form').notNull(),
    tradeName: text('trade_name'),
    /** A key of the platform's drug groups; null: the clinic does not know it. */
    groupKey: text('group_key'),
    matchKey: text('match_key').notNull(),
    version: integer('version').notNull().default(1),
    archivedAt: at('archived_at'),
    /** The user who added it: with the owner, who edits and archives it. */
    addedBy: uuid('added_by').notNull(),
    addedAt: at('added_at').notNull(),
    updatedBy: uuid('updated_by').notNull(),
    updatedAt: at('updated_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'clinic_drug_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('clinic_drug_tenant_id_match_key_form_key')
      .on(t.tenantId, t.matchKey, t.form)
      .where(sql`${t.archivedAt} is null`),
    index('clinic_drug_tenant_id_added_at_idx').on(t.tenantId, t.addedAt),
    check(
      'clinic_drug_check',
      sql`char_length(${t.name}) between 1 and 120 and char_length(${t.strength}) between 1 and 40 and char_length(${t.tradeName}) between 1 and 80 and char_length(${t.matchKey}) between 1 and 400 and ${t.form} ~ '^[a-z_]{2,20}$' and ${t.groupKey} ~ '^[a-z][a-z0-9-]{1,39}$' and ${t.version} >= 1`,
    ),
  ],
);

export const doctorDrugFavourite = pgTable(
  'doctor_drug_favourite',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    memberId: uuid('member_id').notNull(),
    source: text('source').$type<DrugSourceName>().notNull(),
    /** The platform drug's id, which keeps its meaning over every version. */
    drugId: text('drug_id'),
    clinicDrugId: uuid('clinic_drug_id'),
    /** The doctor's usual dose (the contract's `Dose`), null when none was given. */
    dose: jsonb('dose').$type<Record<string, unknown>>(),
    createdAt: at('created_at').notNull(),
    updatedAt: at('updated_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'doctor_drug_favourite_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('doctor_drug_favourite_tenant_id_member_id_drug_id_key')
      .on(t.tenantId, t.memberId, t.drugId)
      .where(sql`${t.drugId} is not null`),
    uniqueIndex('doctor_drug_favourite_tenant_id_member_id_clinic_drug_id_key')
      .on(t.tenantId, t.memberId, t.clinicDrugId)
      .where(sql`${t.clinicDrugId} is not null`),
    index('doctor_drug_favourite_tenant_id_clinic_drug_id_idx').on(t.tenantId, t.clinicDrugId),
    foreignKey({
      name: 'doctor_drug_favourite_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    foreignKey({
      name: 'doctor_drug_favourite_clinic_drug_fk',
      columns: [t.tenantId, t.clinicDrugId],
      foreignColumns: [clinicDrug.tenantId, clinicDrug.id],
    }),
    check(
      'doctor_drug_favourite_drug_check',
      sql`(${t.source} = 'platform' and ${t.drugId} is not null and ${t.clinicDrugId} is null and ${t.drugId} ~ '^[a-z0-9-]{1,100}$') or (${t.source} = 'clinic' and ${t.drugId} is null and ${t.clinicDrugId} is not null)`,
    ),
    check(
      'doctor_drug_favourite_dose_check',
      sql`${t.dose} is null or (jsonb_typeof(${t.dose}) = 'object' and octet_length(${t.dose}::text) <= 1024)`,
    ),
  ],
);
