// What a deposit is for (spec A-06 criterion 18; A-06-01 gaps 16, 27; slice A-06-07): one invoice,
// a draft included (its lines may still change, so nothing is allocated until it is issued), or a
// patient with no invoice (the money becomes their credit). A voided or paid invoice takes no
// deposit (400 `deposit_target`). A deposit with no invoice is taken in the branch of the
// cashier's open session, with `billing.charge` there and the chart in their reach (404).
import { NotFoundException } from '@nestjs/common';
import { cashSession, type Tx } from '@shifa/db';
import { and, desc, eq, ne } from 'drizzle-orm';
import { ApiError } from '../../platform/errors.ts';
import { chartGroup } from '../patients/index.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { assertChart, reachIn, type Who, writeReach } from './invoice-access.ts';
import { findInvoice, type InvoiceRow, lockInvoice } from './invoices-store.ts';
import { invalid } from './invoices-writes.ts';
import { assertCashier } from './session-access.ts';

/** The invoice a deposit names, checked and (when `lock`) locked. */
export async function depositInvoice(
  tx: Tx,
  who: Who,
  id: string,
  lock: boolean,
): Promise<InvoiceRow> {
  const row = lock ? await lockInvoice(tx, id) : await findInvoice(tx, id);
  if (!row) throw new NotFoundException();
  await writeReach(tx, who, row);
  assertCashier(who, row.branchId);
  if (row.state !== 'draft' && row.state !== 'issued' && row.state !== 'partly_paid') {
    throw invalid('body.invoiceIds', 'deposit_target');
  }
  return row;
}

/** The branch a deposit with no invoice is taken in, once the chart is checked. */
export async function depositChart(tx: Tx, who: Who, patientId: string): Promise<string> {
  const me = await memberOfUser(tx, who.scope.userId);
  const [session] =
    me === null
      ? []
      : await tx
          .select({ branchId: cashSession.branchId })
          .from(cashSession)
          .where(and(eq(cashSession.memberId, me), ne(cashSession.state, 'closed')))
          .orderBy(desc(cashSession.openedAt))
          .limit(1);
  if (!session) throw new ApiError(409, 'no_open_session');
  const reach = await reachIn(tx, who, session.branchId);
  if (!reach) throw new NotFoundException();
  const group = await chartGroup(tx, patientId);
  if (!group || group.state === 'merged') throw new NotFoundException();
  await assertChart(tx, reach, patientId);
  if (!reach.charges) throw new ApiError(403, 'forbidden');
  assertCashier(who, session.branchId);
  return session.branchId;
}
