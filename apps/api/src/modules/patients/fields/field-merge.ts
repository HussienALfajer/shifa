// Custom field values in a merge (spec A-03 criterion 8; slice A-03-08): for each field, the kept
// chart's value stays; where it has none, the other chart's row moves to it (its `search_key`
// stays valid: it depends on the field and value only); the other's remaining rows are deleted.
// Also what the preview shows: the fields the member may view that would be filled, and those whose
// value would be deleted (audit PAT-05).
import type { MergeDroppedField } from '@shifa/contracts';
import { patientFieldValue, type Tx } from '@shifa/db';
import { and, eq, inArray, ne } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { LoadedField } from './field-store.ts';
import { chartFieldsOf } from './field-values.ts';

async function fieldIdsOf(tx: Tx, chartIds: readonly string[]) {
  return tx
    .select({
      id: patientFieldValue.id,
      patientId: patientFieldValue.patientId,
      fieldId: patientFieldValue.fieldId,
    })
    .from(patientFieldValue)
    .where(inArray(patientFieldValue.patientId, [...chartIds]));
}

/** The other's value rows of fields the kept chart has no value for. */
async function filling(tx: Tx, keepId: string, otherId: string) {
  const rows = await fieldIdsOf(tx, [keepId, otherId]);
  const kept = new Set(rows.filter((r) => r.patientId === keepId).map((r) => r.fieldId));
  return rows.filter((r) => r.patientId === otherId && !kept.has(r.fieldId));
}

/** The merge step of `patient_field_value_patient_fk`. */
export async function mergeFieldValues(
  tx: Tx,
  { keepId, otherId }: { keepId: string; otherId: string },
): Promise<void> {
  const moving = await filling(tx, keepId, otherId);
  if (moving.length > 0) {
    await tx
      .update(patientFieldValue)
      .set({ patientId: keepId })
      .where(
        and(
          eq(patientFieldValue.patientId, otherId),
          inArray(
            patientFieldValue.id,
            moving.map((r) => r.id),
          ),
        ),
      );
  }
  await tx.delete(patientFieldValue).where(eq(patientFieldValue.patientId, otherId));
}

/**
 * The preview's `fieldsDropped`: the fields `roles` may view that both charts fill differently, so
 * the other's value is deleted; and how many more go of fields archived or not theirs to view.
 */
export async function fieldsDroppedBy(
  tx: Tx,
  keepId: string,
  otherId: string,
  fields: readonly LoadedField[],
  roles: readonly string[],
): Promise<{ fieldsDropped: MergeDroppedField[]; fieldsDroppedHidden: number }> {
  const keep = alias(patientFieldValue, 'keep_value');
  const lost = await tx
    .select({ fieldId: patientFieldValue.fieldId })
    .from(patientFieldValue)
    .innerJoin(keep, and(eq(keep.patientId, keepId), eq(keep.fieldId, patientFieldValue.fieldId)))
    .where(and(eq(patientFieldValue.patientId, otherId), ne(keep.value, patientFieldValue.value)));
  if (lost.length === 0) return { fieldsDropped: [], fieldsDroppedHidden: 0 };
  const ids = new Set(lost.map((r) => r.fieldId));
  const differing = fields.filter(({ row }) => ids.has(row.id));
  const kept = await chartFieldsOf(tx, keepId, differing, roles);
  const others = new Map(
    (await chartFieldsOf(tx, otherId, differing, roles)).map((f) => [f.key, f]),
  );
  const fieldsDropped = kept.flatMap((field) => {
    const other = others.get(field.key);
    return other ? [{ keep: field, other }] : [];
  });
  return { fieldsDropped, fieldsDroppedHidden: differing.length - fieldsDropped.length };
}

/** The preview's `fieldsFilled`: active fields among `visible`, in their order. */
export async function fieldsFilledBy(
  tx: Tx,
  keepId: string,
  otherId: string,
  visible: readonly LoadedField[],
): Promise<{ key: string; label: string }[]> {
  const filled = new Set((await filling(tx, keepId, otherId)).map((r) => r.fieldId));
  return visible
    .filter(({ row }) => filled.has(row.id))
    .map(({ row }) => ({ key: row.key, label: row.label }));
}
