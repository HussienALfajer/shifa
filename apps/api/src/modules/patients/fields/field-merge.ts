// Custom field values in a merge (spec A-03 criterion 8; slice A-03-08): for each field, the kept
// chart's value stays; where it has none, the other chart's row moves to it (its `search_key`
// stays valid: it depends on the field and value only); the other's remaining rows are deleted.
// Also what the preview shows: the fields the member may view that would be filled.
import { patientFieldValue, type Tx } from '@shifa/db';
import { and, eq, inArray } from 'drizzle-orm';
import type { LoadedField } from './field-store.ts';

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
