// «الأدوية الحالية» from an issued prescription (spec A-08 criterion 12; slice A-08-03): the lines the
// doctor ticked join the chart's history with the drug's id and the document that added them; an
// equal active item is updated, not repeated. Cancelling the document may end what it added. The
// caller holds the visit's lock and the history's.
import { HISTORY_RULES, type PrescriptionLine } from '@shifa/contracts';
import {
  type AuditEventName,
  auditEvent,
  type HistoryItemFields,
  historyItem,
  type Tx,
} from '@shifa/db';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { squashed } from './diagnosis-list.ts';
import { invalidHistory } from './history-input.ts';
import {
  activeHistory,
  changeItem,
  endItem,
  type HistoryRow,
  type HistoryWriter,
  historyCount,
  insertItem,
  updateItem,
} from './history-store.ts';
import { drugTitle } from './rx-lines.ts';

type Writer = HistoryWriter & { readonly requestId: string };

/** What the chart says an item ended for: read in the history as a doctor's own reason is. */
const CANCELLED = 'أُلغيت الوصفة التي أضافته';

const SAID = ['name', 'dose', 'anticoagulant'] as const;
const CHANGED = [...SAID, 'drugId', 'clinicDrugId', 'documentId'] as const;

async function audit(
  tx: Tx,
  { tenantId, userId, requestId }: Writer,
  event: AuditEventName,
  row: HistoryRow,
  data: Record<string, string | readonly string[]>,
): Promise<void> {
  await tx.insert(auditEvent).values({
    tenantId,
    actorId: userId,
    targetId: row.id,
    event,
    requestId,
    data: { patientId: row.patientId, version: row.version, ...data },
  });
}

/** The groups the chart warns of as «مميّع دم» (A-07 criterion 15). */
const BLOOD_THINNERS: ReadonlySet<string> = new Set(['anticoagulants', 'antiplatelets']);

const cut = (text: string, max: number) => text.trim().slice(0, max).trim();

function fieldsOf({ drug, freeText, instruction }: PrescriptionLine): HistoryItemFields {
  return {
    name: cut(drug ? drugTitle(drug) : (freeText?.name ?? ''), HISTORY_RULES.nameMax),
    dose: cut(instruction, HISTORY_RULES.detailMax),
    ...(BLOOD_THINNERS.has(drug?.group ?? '') ? { anticoagulant: true } : {}),
    ...(drug?.source === 'platform' ? { drugId: drug.id } : {}),
    ...(drug?.source === 'clinic' ? { clinicDrugId: drug.id } : {}),
  };
}

/**
 * The active item of the same medicine: the same drug by its id, or one typed by hand whose name is
 * the drug's, with its strength or without. Another strength from the lists is another medicine.
 */
function equalOf(rows: readonly HistoryRow[], line: PrescriptionLine): HistoryRow | undefined {
  const { drug, freeText } = line;
  const names = new Set(
    (drug ? [drugTitle(drug), drug.nameLatin, drug.nameAr] : [freeText?.name ?? null])
      .filter((n) => n !== null)
      .map(squashed),
  );
  const { drugId, clinicDrugId } = fieldsOf(line);
  const active = rows.filter((r) => r.type === 'medication');
  return (
    active.find(
      ({ fields: f }) =>
        (drugId !== undefined && f.drugId === drugId) ||
        (clinicDrugId !== undefined && f.clinicDrugId === clinicDrugId),
    ) ??
    active.find(
      ({ fields: f }) =>
        f.drugId === undefined && f.clinicDrugId === undefined && names.has(squashed(f.name ?? '')),
    )
  );
}

/**
 * Adds these lines to the chart. An item an earlier document added stays that document's, but for
 * one this document replaces.
 */
export async function addMedications(
  tx: Tx,
  writer: Writer,
  patientId: string,
  { id: documentId, replaces }: { id: string; replaces: string | null },
  lines: readonly PrescriptionLine[],
): Promise<void> {
  for (const line of lines) {
    const fields = fieldsOf(line);
    const held = equalOf(await activeHistory(tx, patientId), line);
    if (!held) {
      if ((await historyCount(tx, patientId)) >= HISTORY_RULES.itemsMax) {
        throw invalidHistory('medicationLineIds', 'history_full');
      }
      const values = { patientId, type: 'medication', flagged: false } as const;
      const row = await insertItem(tx, writer, { ...values, fields: { ...fields, documentId } });
      await audit(tx, writer, 'clinical.history_added', row, { type: 'medication' });
      continue;
    }
    const mine = replaces !== null && held.fields.documentId === replaces;
    const next = { ...held.fields, ...fields, ...(mine ? { documentId } : {}) };
    const changed = CHANGED.filter((f) => next[f] !== held.fields[f]);
    let row = held;
    if (changed.length > 0) {
      row = await changeItem(tx, writer, held, { fields: next, flagged: held.flagged });
      const said = changed.filter((f) => SAID.some((s) => s === f));
      await audit(tx, writer, 'clinical.history_changed', row, { fields: said });
    }
    if (row.source === 'self_reported') {
      // The doctor prescribes it: no longer the patient's word alone.
      const { userId: confirmedBy, at: confirmedAt } = writer;
      row = await updateItem(tx, row, { source: 'clinic', confirmedBy, confirmedAt });
      await audit(tx, writer, 'clinical.history_confirmed', row, {});
    }
  }
}

/** The active items a document added. */
export function medicationsAddedBy(tx: Tx, documentId: string): Promise<HistoryRow[]> {
  return tx
    .select()
    .from(historyItem)
    .where(
      and(
        eq(historyItem.type, 'medication'),
        sql`${historyItem.fields}->>'documentId' = ${documentId}`,
        isNull(historyItem.endedOn),
        isNull(historyItem.combinedIntoId),
      ),
    );
}

/** Ends them today; answers how many. */
export async function endMedications(tx: Tx, writer: Writer, documentId: string): Promise<number> {
  const rows = await medicationsAddedBy(tx, documentId);
  for (const row of rows) {
    const ended = await endItem(tx, writer, row, writer.today, CANCELLED);
    await audit(tx, writer, 'clinical.history_ended', ended, {});
  }
  return rows.length;
}
