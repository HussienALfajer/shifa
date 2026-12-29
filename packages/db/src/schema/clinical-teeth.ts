// The dental chart (spec B-01a criteria 1–17; slice B-01-02). Tenant tables: tenant_id leads every
// key and index, ENABLE + FORCE RLS with the tenant policy (custom migration), an isolation case
// each.
// * tooth_event: append-only, and the only store of the chart: everything done on a record (a
//   tooth's, a note, a diagnosis, the kind of teeth) as one event, in the order of `written_at` and `position`. What
//   stands now, a tooth's version and the mouth on a day are computed from the events by
//   @shifa/dental-chart, never kept. It hangs off the visit it was written in and holds no chart,
//   so a chart merge moves it with the visit. The triggers of the custom migration refuse a row for
//   a signed or deleted visit, and any change of a row.
// * tooth_merge: append-only; when two charts that both wrote on the teeth were merged, the visits
//   of each side (B-01-03). It too hangs off the visit and holds no chart. What the charts disagree
//   on is computed from it and the events.
// * dental_favourite: a member's favourites bar, for adults and for milk teeth.
// The keys of `item`, `detail` and `reason` are that package's; here only their shape is checked, so
// a new one needs no migration.
// Every row is the patient's record: never in audit data, logs, errors, URLs or signals.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { visit } from './clinical.ts';
import { tenant } from './platform.ts';
import { membership } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));

export const TOOTH_SUBJECTS = ['tooth', 'note', 'diagnosis', 'dentition', 'settled'] as const;
export type ToothSubjectName = (typeof TOOTH_SUBJECTS)[number];
export const TOOTH_EVENT_KINDS = ['added', 'changed', 'marked_done', 'ended', 'undone'] as const;
export type ToothEventKindName = (typeof TOOTH_EVENT_KINDS)[number];
export const TOOTH_COMMANDS = [
  'add',
  'change',
  'remove',
  'mark_done',
  'mark_wrong',
  'note',
  'diagnosis',
  'dentition',
  'undo',
  'set_aside',
  'settle',
] as const;
export type ToothCommandName = (typeof TOOTH_COMMANDS)[number];
export const TOOTH_STATUSES = [
  'finding',
  'planned',
  'done_here',
  'existing',
  'here_before',
  'elsewhere',
] as const;
export type ToothStatusName = (typeof TOOTH_STATUSES)[number];
export const TOOTH_ENDS = ['replaced', 'done', 'wrong'] as const;
export type ToothEndName = (typeof TOOTH_ENDS)[number];
export const TOOTH_ROLES = ['abutment', 'pontic', 'cantilever'] as const;
export type ToothRoleName = (typeof TOOTH_ROLES)[number];
export const TOOTH_AREAS = ['mouth', 'upper', 'lower', 'q1', 'q2', 'q3', 'q4'] as const;
export type ToothAreaName = (typeof TOOTH_AREAS)[number];
export const TOOTH_SURFACES = ['M', 'O', 'D', 'B', 'L', 'V'] as const;
export type ToothSurfaceName = (typeof TOOTH_SURFACES)[number];
export const TOOTH_DENTITIONS = ['primary', 'mixed', 'permanent'] as const;
export type ToothDentitionName = (typeof TOOTH_DENTITIONS)[number];
export const TOOTH_DIAGNOSIS_KINDS = ['pulp', 'apical', 'caries', 'gum'] as const;
export type ToothDiagnosisKindName = (typeof TOOTH_DIAGNOSIS_KINDS)[number];

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const at = (name: string) => timestamp(name, { withTimezone: true });

export const toothEvent = pgTable(
  'tooth_event',
  {
    tenantId: tenantId(),
    /** Made by the API. */
    id: uuid('id').notNull(),
    visitId: uuid('visit_id').notNull(),
    /** The client's command it is part of (`clinical_command`). */
    commandId: uuid('command_id').notNull(),
    command: text('command').$type<ToothCommandName>().notNull(),
    subject: text('subject').$type<ToothSubjectName>().notNull(),
    /** The record it is an event of, made by the client. */
    recordId: uuid('record_id').notNull(),
    /** 1, 2, … on its record. */
    version: integer('version').notNull(),
    kind: text('kind').$type<ToothEventKindName>().notNull(),
    /** FDI; null: an area, or the whole mouth. */
    tooth: integer('tooth'),
    /** An extra tooth beside it. */
    beside: boolean('beside').notNull(),
    area: text('area').$type<ToothAreaName>(),
    // What the record says after `added`, `changed` and `marked_done`: of a tooth…
    item: text('item'),
    status: text('status').$type<ToothStatusName>(),
    surfaces: text('surfaces').$type<ToothSurfaceName>().array(),
    detail: text('detail'),
    detailText: text('detail_text'),
    /** Why a tooth is to be extracted: a key, or typed. */
    reason: text('reason'),
    reasonText: text('reason_text'),
    referred: boolean('referred'),
    /** The bridge it is a unit of. */
    groupId: uuid('group_id'),
    role: text('role').$type<ToothRoleName>(),
    doneOn: date('done_on'),
    // … a note or a diagnosis, …
    text: text('text'),
    diagnosisKind: text('diagnosis_kind').$type<ToothDiagnosisKindName>(),
    /** The item of the platform's list it was picked from, and that list's version. */
    diagnosisCode: text('diagnosis_code'),
    diagnosisListVersion: text('diagnosis_list_version'),
    // … or which teeth stand.
    dentition: text('dentition').$type<ToothDentitionName>(),
    milkTeeth: integer('milk_teeth').array(),
    /** With `ended`: how, why, which surfaces (null: all of it) and by which record. */
    endedHow: text('ended_how').$type<ToothEndName>(),
    endedReason: text('ended_reason'),
    endedSurfaces: text('ended_surfaces').$type<ToothSurfaceName>().array(),
    endedByRecordId: uuid('ended_by_record_id'),
    /** With `undone`: the event it takes back. */
    undoes: uuid('undoes'),
    /** The calendar day it counts from in the mouth. */
    day: date('day').notNull(),
    writtenBy: uuid('written_by').notNull(),
    /** After every earlier event of the chart, whatever the clock says. */
    writtenAt: at('written_at').notNull(),
    /** Its place among the events of the same moment, from 0. */
    position: integer('position').notNull(),
  },
  (t) => [
    primaryKey({ name: 'tooth_event_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('tooth_event_tenant_id_record_id_version_key').on(
      t.tenantId,
      t.recordId,
      t.version,
    ),
    index('tooth_event_tenant_id_visit_id_idx').on(t.tenantId, t.visitId),
    foreignKey({
      name: 'tooth_event_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
    foreignKey({
      name: 'tooth_event_undoes_fk',
      columns: [t.tenantId, t.undoes],
      foreignColumns: [t.tenantId, t.id],
    }),
    check(
      'tooth_event_words_check',
      sql`${t.command} in (${words(TOOTH_COMMANDS)}) and ${t.subject} in (${words(TOOTH_SUBJECTS)}) and ${t.kind} in (${words(TOOTH_EVENT_KINDS)}) and ${t.position} >= 0 and ${t.version} >= 1 and (${t.version} = 1) = (${t.kind} = 'added')`,
    ),
    check(
      'tooth_event_place_check',
      sql`(${t.tooth} is null or (${t.tooth} / 10 between 1 and 8 and ${t.tooth} % 10 between 1 and case when ${t.tooth} > 50 then 5 else 8 end)) and (${t.area} is null or ${t.area} in (${words(TOOTH_AREAS)})) and case ${t.subject} when 'tooth' then (${t.tooth} is null) <> (${t.area} is null) when 'dentition' then ${t.tooth} is null and ${t.area} is null when 'settled' then ${t.area} is null else ${t.tooth} is not null and ${t.area} is null end and (not ${t.beside} or (${t.subject} = 'tooth' and ${t.tooth} is not null))`,
    ),
    // What it says is there with the three kinds that say something, of its own subject only.
    check(
      'tooth_event_values_check',
      sql`(${t.item} is not null) = (${t.subject} = 'tooth' and ${t.kind} in ('added', 'changed', 'marked_done')) and (${t.item} is null) = (${t.status} is null) and (${t.item} is null) = (${t.surfaces} is null) and (${t.item} is null) = (${t.referred} is null) and (${t.item} is not null or (${t.detail} is null and ${t.detailText} is null and ${t.reason} is null and ${t.reasonText} is null and ${t.groupId} is null and ${t.role} is null and ${t.doneOn} is null)) and (${t.groupId} is null) = (${t.role} is null) and (${t.text} is not null) = (${t.subject} in ('note', 'diagnosis') and ${t.kind} in ('added', 'changed')) and (${t.diagnosisKind} is not null) = (${t.subject} = 'diagnosis' and ${t.kind} in ('added', 'changed')) and (${t.dentition} is not null) = (${t.subject} = 'dentition' and ${t.kind} = 'added') and (${t.dentition} is null) = (${t.milkTeeth} is null)`,
    ),
    check(
      'tooth_event_picked_check',
      sql`(${t.diagnosisCode} is null) = (${t.diagnosisListVersion} is null) and (${t.diagnosisCode} is null or (${t.diagnosisKind} is not null and ${t.diagnosisCode} ~ '^[a-z]+:[a-z-]{1,50}$' and ${t.diagnosisListVersion} ~ '^[0-9a-z.]{1,20}$'))`,
    ),
    check(
      'tooth_event_shape_check',
      sql`(${t.item} is null or ${t.item} ~ '^[a-z][a-z0-9_]{0,39}$') and (${t.status} is null or ${t.status} in (${words(TOOTH_STATUSES)})) and (${t.surfaces} is null or ${t.surfaces} <@ array[${words(TOOTH_SURFACES)}]::text[]) and (${t.detail} is null or ${t.detail} ~ '^[a-z][a-z0-9_]{0,39}$') and (${t.detailText} is null or char_length(${t.detailText}) between 1 and 80) and (${t.reason} is null or ${t.reason} ~ '^[a-z][a-z0-9_]{0,39}$') and (${t.reasonText} is null or char_length(${t.reasonText}) between 1 and 80) and (${t.role} is null or ${t.role} in (${words(TOOTH_ROLES)})) and (${t.text} is null or char_length(${t.text}) between 1 and 300) and (${t.diagnosisKind} is null or ${t.diagnosisKind} in (${words(TOOTH_DIAGNOSIS_KINDS)})) and (${t.dentition} is null or ${t.dentition} in (${words(TOOTH_DENTITIONS)})) and (${t.milkTeeth} is null or cardinality(${t.milkTeeth}) <= 20)`,
    ),
    check(
      'tooth_event_end_check',
      sql`(${t.endedHow} is not null) = (${t.kind} = 'ended') and (${t.endedHow} is null or ${t.endedHow} in (${words(TOOTH_ENDS)})) and (${t.endedHow} is not null or (${t.endedReason} is null and ${t.endedSurfaces} is null and ${t.endedByRecordId} is null)) and (${t.endedReason} is null or char_length(${t.endedReason}) between 1 and 200) and (${t.endedSurfaces} is null or ${t.endedSurfaces} <@ array[${words(TOOTH_SURFACES)}]::text[]) and (${t.undoes} is not null) = (${t.kind} = 'undone')`,
    ),
  ],
);

export const toothMerge = pgTable(
  'tooth_merge',
  {
    tenantId: tenantId(),
    mergeId: uuid('merge_id').notNull(),
    visitId: uuid('visit_id').notNull(),
    /** Of the chart that was kept; false: of the one merged into it. */
    kept: boolean('kept').notNull(),
    mergedBy: uuid('merged_by').notNull(),
    /** After every event the two charts had. */
    mergedAt: at('merged_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'tooth_merge_pkey', columns: [t.tenantId, t.mergeId, t.visitId] }),
    index('tooth_merge_tenant_id_visit_id_idx').on(t.tenantId, t.visitId),
    foreignKey({
      name: 'tooth_merge_visit_fk',
      columns: [t.tenantId, t.visitId],
      foreignColumns: [visit.tenantId, visit.id],
    }),
  ],
);

export const dentalFavourite = pgTable(
  'dental_favourite',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    memberId: uuid('member_id').notNull(),
    /** The keys of the items, in the bar's order. */
    adult: text('adult').array().notNull(),
    child: text('child').array().notNull(),
    updatedAt: at('updated_at').notNull(),
  },
  (t) => [
    primaryKey({ name: 'dental_favourite_pkey', columns: [t.tenantId, t.id] }),
    uniqueIndex('dental_favourite_tenant_id_member_id_key').on(t.tenantId, t.memberId),
    foreignKey({
      name: 'dental_favourite_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    check(
      'dental_favourite_check',
      sql`cardinality(${t.adult}) <= 9 and cardinality(${t.child}) <= 9 and array_to_string(${t.adult} || ${t.child}, ' ', '?') ~ '^[a-z0-9_ ]*$'`,
    ),
  ],
);
