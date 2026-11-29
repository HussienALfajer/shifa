// What a merge decides (spec A-03 criteria 8, 34; slice A-03-08): the identity fields that differ
// between the two charts, the kept chart's identity after the owner's choices, and the cards of
// the preview. The kept chart's values win unless `other` is chosen; when the contact phone left
// behind differs from the kept one and the kept chart has no second phone, it becomes the second
// phone (criterion 34).
import {
  MERGE_FIELDS,
  type MergeChoices,
  type MergeDifference,
  type MergeField,
  type MergePreviewCard,
} from '@shifa/contracts';
import { auditEvent, branch, type Tx } from '@shifa/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { cardOf } from './cards.ts';
import type { ChartRow } from './charts.ts';

/** A field's value as the preview shows it and the comparison sees it. */
function valueOf(row: ChartRow, field: MergeField): string | null {
  if (field === 'birthDate') return row.birthDate;
  return row[field];
}

/** True when the two charts hold `field` alike (`birthDate` with its estimate flag). */
function same(keep: ChartRow, other: ChartRow, field: MergeField): boolean {
  if (field === 'birthDate') {
    return (
      keep.birthDate === other.birthDate && keep.birthDateEstimated === other.birthDateEstimated
    );
  }
  return valueOf(keep, field) === valueOf(other, field);
}

/** The differing fields in `MERGE_FIELDS` order, and how many are alike. */
export function differencesOf(
  keep: ChartRow,
  other: ChartRow,
): { differences: MergeDifference[]; sameCount: number } {
  const differing = MERGE_FIELDS.filter((field) => !same(keep, other, field));
  return {
    differences: differing.map((field) => ({
      field,
      keepValue: valueOf(keep, field),
      otherValue: valueOf(other, field),
      ...(field === 'birthDate'
        ? { keepEstimated: keep.birthDateEstimated, otherEstimated: other.birthDateEstimated }
        : {}),
    })),
    sameCount: MERGE_FIELDS.length - differing.length,
  };
}

export type MergedIdentity = Pick<ChartRow, MergeField | 'birthDateEstimated'>;

/**
 * The kept chart's identity after `choices`, and the differing fields taken from the other chart
 * (the audit's `fields`, in `MERGE_FIELDS` order).
 */
export function mergedIdentity(
  keep: ChartRow,
  other: ChartRow,
  choices: MergeChoices,
): { identity: MergedIdentity; taken: MergeField[] } {
  const taken = MERGE_FIELDS.filter((f) => choices[f] === 'other' && !same(keep, other, f));
  const from = (field: MergeField) => (taken.includes(field) ? other : keep);
  const identity: MergedIdentity = {
    givenName: from('givenName').givenName,
    fatherName: from('fatherName').fatherName,
    familyName: from('familyName').familyName,
    motherName: from('motherName').motherName,
    contactPhone: from('contactPhone').contactPhone,
    secondPhone: from('secondPhone').secondPhone,
    sex: from('sex').sex,
    birthDate: from('birthDate').birthDate,
    birthDateEstimated: from('birthDate').birthDateEstimated,
    previousFileNumber: from('previousFileNumber').previousFileNumber,
  };
  const left = from('contactPhone') === keep ? other.contactPhone : keep.contactPhone;
  // The second phone is never the contact phone (review N2): the phone left behind takes its place.
  if (identity.secondPhone === identity.contactPhone) identity.secondPhone = null;
  if (identity.secondPhone === null && left !== identity.contactPhone) identity.secondPhone = left;
  return { identity, taken };
}

/** The preview's cards: registered when and where, and how often opened. */
export async function previewCards(
  tx: Tx,
  rows: readonly ChartRow[],
): Promise<Map<string, MergePreviewCard>> {
  const branchIds = rows.flatMap((r) => (r.registeredBranchId ? [r.registeredBranchId] : []));
  const branches = branchIds.length
    ? await tx
        .select({ id: branch.id, name: branch.name })
        .from(branch)
        .where(inArray(branch.id, branchIds))
    : [];
  const reads = await tx
    .select({ id: auditEvent.targetId, count: sql<number>`count(*)::int` })
    .from(auditEvent)
    .where(
      and(
        eq(auditEvent.event, 'patient.chart_viewed'),
        inArray(
          auditEvent.targetId,
          rows.map((r) => r.id),
        ),
      ),
    )
    .groupBy(auditEvent.targetId);
  return new Map(
    rows.map((row) => [
      row.id,
      {
        ...cardOf(row),
        createdAt: row.createdAt.toISOString(),
        branchName: branches.find((b) => b.id === row.registeredBranchId)?.name ?? null,
        readCount: reads.find((r) => r.id === row.id)?.count ?? 0,
      },
    ]),
  );
}
