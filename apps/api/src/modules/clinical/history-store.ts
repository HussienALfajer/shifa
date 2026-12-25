// The rows of a chart's history (spec A-07 criteria 14, 15, 46, 49–51; slice A-07-05), read and
// written in the transaction TenantDb opened. This module and the chart merge
// (patients/merge-clinical.ts) are their only writers. What an item says leaves these rows only
// into the answer of a member who may read the chart: never into audit data, logs or signals.
import type {
  ClinicalAction,
  HistoryItem,
  HistoryReviewed,
  NamedDiagnosis,
} from '@shifa/contracts';
import {
  type HistoryItemFields,
  historyItem,
  historyItemRevision,
  historyReview,
  type Tx,
} from '@shifa/db';
import { and, asc, count, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import { namesByUser } from '../appointments/index.ts';
import { fileNumbersOf } from '../patients/index.ts';
import { DEFAULT_TIME_ZONE, wallClockOf } from '../scheduling/index.ts';
import { type DiagnosisLists, namedOf } from './diagnosis-list.ts';

export type HistoryRow = typeof historyItem.$inferSelect;
export type HistoryType = HistoryItem['type'];
type ItemRow = HistoryRow & { type: HistoryType };

export interface HistoryWriter {
  readonly tenantId: string;
  readonly userId: string;
  readonly at: Date;
  /** The clinic's date of `at`. */
  readonly today: string;
}

const isItem = (row: HistoryRow): row is ItemRow => row.type !== 'no_known_allergy';

/** One change at a time of a chart's history, after the chart itself is held (holdChart). */
export async function lockHistory(tx: Tx, patientId: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('history'), hashtext(${patientId}))`);
}

export async function findItem(tx: Tx, id: string): Promise<HistoryRow | undefined> {
  const [row] = await tx.select().from(historyItem).where(eq(historyItem.id, id));
  return row;
}

/** A chart's active items, the allergy statement among them; newest first. */
export function activeHistory(tx: Tx, patientId: string): Promise<HistoryRow[]> {
  return tx
    .select()
    .from(historyItem)
    .where(
      and(
        eq(historyItem.patientId, patientId),
        isNull(historyItem.endedOn),
        isNull(historyItem.combinedIntoId),
      ),
    )
    .orderBy(desc(historyItem.recordedAt), desc(historyItem.id));
}

/** Every item but those combined into another: active first, newest first in each. */
export async function wholeHistory(tx: Tx, patientId: string): Promise<HistoryRow[]> {
  const rows = await tx
    .select()
    .from(historyItem)
    .where(and(eq(historyItem.patientId, patientId), isNull(historyItem.combinedIntoId)))
    .orderBy(desc(historyItem.recordedAt), desc(historyItem.id));
  return [...rows.filter((r) => r.endedOn === null), ...rows.filter((r) => r.endedOn !== null)];
}

export async function historyCount(tx: Tx, patientId: string): Promise<number> {
  const [row] = await tx
    .select({ n: count() })
    .from(historyItem)
    .where(and(eq(historyItem.patientId, patientId), isNull(historyItem.combinedIntoId)));
  return row?.n ?? 0;
}

export async function insertItem(
  tx: Tx,
  { tenantId, userId, at }: HistoryWriter,
  values: Pick<HistoryRow, 'patientId' | 'type' | 'fields' | 'flagged'> &
    Partial<Pick<HistoryRow, 'source'>>,
): Promise<HistoryRow> {
  const [row] = await tx
    .insert(historyItem)
    .values({
      tenantId,
      ...values,
      recordedBy: userId,
      recordedAt: at,
      savedBy: userId,
      savedAt: at,
    })
    .returning();
  if (!row) throw new Error('history item not written');
  return row;
}

/** `set` over the row read under the history's lock, at its next version. */
export async function updateItem(
  tx: Tx,
  row: HistoryRow,
  set: Partial<typeof historyItem.$inferInsert>,
): Promise<HistoryRow> {
  const [next] = await tx
    .update(historyItem)
    .set({ ...set, version: row.version + 1 })
    .where(eq(historyItem.id, row.id))
    .returning();
  if (!next) throw new Error('history item not changed');
  return next;
}

/** New fields or flag; what they replace is kept with who had saved it. */
export async function changeItem(
  tx: Tx,
  { tenantId, userId, at }: HistoryWriter,
  row: HistoryRow,
  next: Pick<HistoryRow, 'fields' | 'flagged'> &
    Partial<Pick<HistoryRow, 'confirmedBy' | 'confirmedAt'>>,
): Promise<HistoryRow> {
  await tx.insert(historyItemRevision).values({
    tenantId,
    itemId: row.id,
    version: row.version,
    fields: row.fields,
    flagged: row.flagged,
    savedBy: row.savedBy,
    savedAt: row.savedAt,
    replacedBy: userId,
    replacedAt: at,
  });
  return updateItem(tx, row, {
    ...next,
    revisions: row.revisions + 1,
    savedBy: userId,
    savedAt: at,
  });
}

export const endItem = (
  tx: Tx,
  { userId, at }: HistoryWriter,
  row: HistoryRow,
  on: string,
  reason: string | null,
): Promise<HistoryRow> =>
  updateItem(tx, row, { endedOn: on, endedBy: userId, endedAt: at, endedReason: reason });

/** What a change replaced, newest first. */
export function revisionsOfItem(tx: Tx, itemId: string) {
  return tx
    .select()
    .from(historyItemRevision)
    .where(eq(historyItemRevision.itemId, itemId))
    .orderBy(desc(historyItemRevision.version));
}

/** Who saved the item last and when: a change, an ending or a confirmation. */
export function lastSaveOf(row: HistoryRow): { at: Date; by: string } {
  const saves = [
    { at: row.savedAt, by: row.savedBy },
    ...(row.endedAt && row.endedBy ? [{ at: row.endedAt, by: row.endedBy }] : []),
    ...(row.confirmedAt && row.confirmedBy ? [{ at: row.confirmedAt, by: row.confirmedBy }] : []),
  ];
  return saves.reduce((last, s) => (s.at > last.at ? s : last));
}

export async function addReview(
  tx: Tx,
  { tenantId, userId, at, today }: HistoryWriter,
  patientId: string,
): Promise<void> {
  await tx
    .insert(historyReview)
    .values({ tenantId, patientId, reviewedOn: today, reviewedBy: userId, reviewedAt: at });
}

/**
 * The last «راجعتُه اليوم»; null when the history was never reviewed, or a merge has since brought
 * items the reviewer did not see.
 */
export async function lastReview(tx: Tx, patientId: string): Promise<HistoryReviewed | null> {
  const [row] = await tx
    .select()
    .from(historyReview)
    .where(eq(historyReview.patientId, patientId))
    .orderBy(desc(historyReview.reviewedAt), desc(historyReview.id))
    .limit(1);
  if (!row) return null;
  const [unseen] = await tx
    .select({ id: historyItem.id })
    .from(historyItem)
    .where(
      and(
        eq(historyItem.patientId, patientId),
        isNull(historyItem.combinedIntoId),
        gt(historyItem.joinedAt, row.reviewedAt),
      ),
    )
    .limit(1);
  if (unseen) return null;
  const names = await namesByUser(tx, [row.reviewedBy]);
  return { on: row.reviewedOn, byName: names.get(row.reviewedBy) ?? null };
}

/** The clinic's date of an instant: a chart belongs to no branch. */
export const clinicDay = (at: Date): string => wallClockOf(at, DEFAULT_TIME_ZONE).date;

/** A chronic disease as its card shows it. */
export function diseaseOf(lists: DiagnosisLists, fields: HistoryItemFields): NamedDiagnosis {
  const { code, listVersion, text } = fields;
  return namedOf(
    lists,
    code === undefined
      ? { kind: 'free_text', code: null, listVersion: null, text: text ?? '' }
      : { kind: 'list', code, listVersion: listVersion ?? null, text: null },
  );
}

/** What an item of `type` says, every field its type lacks null. */
export function saysOf(lists: DiagnosisLists, type: HistoryType, fields: HistoryItemFields) {
  const chronic = type === 'chronic';
  return {
    agent: fields.agent ?? null,
    reaction: fields.reaction ?? null,
    severity: fields.severity ?? null,
    disease: chronic ? diseaseOf(lists, fields) : null,
    sinceYear: fields.sinceYear ?? null,
    name: fields.name ?? null,
    dose: fields.dose ?? null,
    anticoagulant: type === 'medication' ? (fields.anticoagulant ?? false) : null,
    year: fields.year ?? null,
    text: chronic ? null : (fields.text ?? null),
    expectedDate: fields.expectedDate ?? null,
  };
}

/** What the member may do with a chart's items. */
export interface HistoryRights {
  readonly edit: boolean;
  readonly confirm: boolean;
}

function allowedOnItem(row: HistoryRow, { edit, confirm }: HistoryRights): ClinicalAction[] {
  if (row.endedOn !== null) return [];
  return [
    ...(edit ? (['edit_history', 'end_history'] as const) : []),
    ...(confirm && row.source === 'self_reported' ? (['confirm_self_reported'] as const) : []),
  ];
}

/** The rows as answers carry them (the allergy statement aside, which `noKnownAllergy` is). */
export async function historyViews(
  tx: Tx,
  lists: DiagnosisLists,
  rows: readonly HistoryRow[],
  rights: HistoryRights,
): Promise<HistoryItem[]> {
  const items = rows.filter(isItem);
  if (items.length === 0) return [];
  const combined = await tx
    .select()
    .from(historyItem)
    .where(
      inArray(
        historyItem.combinedIntoId,
        items.map((r) => r.id),
      ),
    )
    .orderBy(asc(historyItem.recordedAt), asc(historyItem.id));
  const names = await namesByUser(tx, [
    ...items.flatMap((r) => [r.recordedBy, r.confirmedBy, r.endedBy]),
    ...combined.map((r) => r.recordedBy),
  ]);
  const nameOf = (id: string | null) => (id === null ? null : (names.get(id) ?? null));
  const files = await fileNumbersOf(
    tx,
    combined.map((r) => r.fromPatientId),
  );
  return items.map((row) => ({
    id: row.id,
    type: row.type,
    ...saysOf(lists, row.type, row.fields),
    flagged: row.flagged,
    source: row.source,
    recordedByName: nameOf(row.recordedBy),
    recordedAt: row.recordedAt.toISOString(),
    confirmed: row.confirmedAt
      ? { byName: nameOf(row.confirmedBy), at: row.confirmedAt.toISOString() }
      : null,
    ended:
      row.endedOn === null
        ? null
        : { on: row.endedOn, reason: row.endedReason ?? '', byName: nameOf(row.endedBy) },
    alsoFrom: combined
      .filter((c) => c.combinedIntoId === row.id)
      .map((c) => ({
        source: c.source,
        recordedByName: nameOf(c.recordedBy),
        recordedAt: c.recordedAt.toISOString(),
        fileNumber: c.fromPatientId === null ? null : (files.get(c.fromPatientId) ?? null),
      })),
    revisions: row.revisions,
    allowed: allowedOnItem(row, rights),
    version: row.version,
  }));
}
