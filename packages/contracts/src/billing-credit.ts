// Deposits and the patient's credit (spec A-06 criterion 18; A-06-01 gaps 16, 17, 27; OD-206;
// slice A-06-07; screen contract rows «الدفع» `deposit`, `credit` and «عربون أو رصيد»): what a
// payment request adds for them. A deposit «عربون» (`kind: deposit`) is taken on one invoice, a
// draft included (the draft's currency locks, `lockReason: deposit`), or with no invoice for the
// patient (`patientId`), when all of it becomes credit in the base currency at today's receive
// rate. Credit is used in a later payment with `useCredit` (base minor units): a tender line
// `credit`, converted at today's receive rate, no cash moved. A draft's deposit above the total
// becomes credit at issue (OD-206).
import { z } from 'zod';

/** A positive amount in minor units. */
export const CreditMinor = z
  .string()
  .regex(/^[1-9]\d{0,14}$/)
  .meta({ id: 'CreditMinor' });

/** What a payment or its preview may add for a deposit or the patient's credit. */
export interface DepositFields {
  kind?: 'payment' | 'deposit' | 'refund' | undefined;
  invoiceIds: readonly string[];
  tenders: readonly unknown[];
  patientId?: string | undefined;
  useCredit?: string | undefined;
}

/**
 * A payment names one or more invoices and no patient; a deposit names one invoice or a patient,
 * never both (400 `deposit_target`); `kind: refund` goes to `POST /billing/refunds` (400). A deposit
 * takes no credit. Tenders may be empty only when the credit pays.
 */
export function checkTarget(body: DepositFields, ctx: z.RefinementCtx): void {
  const kind = body.kind ?? 'payment';
  const issue = (path: string, reason: string) => {
    ctx.addIssue({ code: 'custom', path: [path], params: { reason } });
  };
  if (body.tenders.length === 0 && body.useCredit === undefined) {
    ctx.addIssue({ code: 'too_small', path: ['tenders'], minimum: 1, origin: 'array' });
  }
  if (kind === 'refund') {
    ctx.addIssue({ code: 'invalid_value', path: ['kind'], values: ['payment', 'deposit'] });
    return;
  }
  if (kind === 'payment') {
    if (body.invoiceIds.length === 0) {
      ctx.addIssue({ code: 'too_small', path: ['invoiceIds'], minimum: 1, origin: 'array' });
    }
    if (body.patientId !== undefined) issue('patientId', 'deposit_target');
    return;
  }
  const targets = body.invoiceIds.length + (body.patientId === undefined ? 0 : 1);
  if (targets !== 1) issue('invoiceIds', 'deposit_target');
  if (body.useCredit !== undefined) issue('useCredit', 'deposit_target');
}
