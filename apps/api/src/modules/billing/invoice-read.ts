// The read log of an invoice whose lines name teeth (B-02-08): a treatment's tooth is the patient's
// record, so who opened it is written as a view of the dental chart, once a day for each member and
// chart (the drawer reads it again by itself). One without teeth is billing alone and writes none.
import type { Invoice } from '@shifa/contracts';
import { auditEvent, type Tx } from '@shifa/db';
import type { ReadAudit } from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';
import { clinicRoles } from '../appointments/index.ts';
import { notReadToday } from '../patients/index.ts';
import type { Who } from './invoice-access.ts';

const VIEWED = { event: 'dental.chart_viewed', part: 'invoice' } as const;

export async function invoiceViewRow(
  tx: Tx,
  who: Who,
  invoice: Invoice,
  { clock, requestId }: { readonly clock: Clock; readonly requestId: string },
): Promise<ReadAudit | null> {
  if (invoice.lines.every((l) => l.teeth.length === 0)) return null;
  const targetId = invoice.patient.id;
  const [news] = await notReadToday(tx, who, [targetId], { ...VIEWED, clock });
  if (news === undefined) return null;
  const grantId = who.principal.support?.grantId;
  return {
    event: VIEWED.event,
    targetId,
    requestId,
    data: {
      part: VIEWED.part,
      invoiceId: invoice.id,
      roles: [...new Set(clinicRoles(who.principal))].sort(),
      branchId: invoice.branchId,
      ...(grantId === undefined ? {} : { grantId }),
    },
  };
}

export async function writeInvoiceView(tx: Tx, { scope }: Who, row: ReadAudit): Promise<void> {
  const { event, targetId, requestId, data } = row;
  const by = { tenantId: scope.tenantId, actorId: scope.userId };
  await tx.insert(auditEvent).values({ ...by, event, targetId, requestId, data });
}
