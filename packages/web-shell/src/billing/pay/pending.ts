// A payment or a refund whose answer was lost (slices A-06-11a and A-06-11b; security reviews B1):
// the request as sent, kept
// in memory outside the dialog until the server answers it, so closing and reopening the dialog,
// or changing the amounts, retries the same payment with the same command and never records it a
// second time. Ids and amounts only, never a name; gone with the page.
import type { RefundRequest } from '../account-data.ts';
import type { PaymentRequest } from '../invoice-data.ts';

const pending = new Map<string, PaymentRequest>();
const refunds = new Map<string, RefundRequest>();

/** The clinic, the kind and the invoices: the payment a reopened dialog would make again. */
export const pendingKey = (tenantId: string, kind: string, invoiceIds: readonly string[]) =>
  [tenantId, kind, ...[...invoiceIds].sort()].join('|');

export const pendingPayment = (key: string) => pending.get(key);

export function keepPayment(key: string, request: PaymentRequest) {
  pending.set(key, request);
}

export function dropPayment(key: string) {
  pending.delete(key);
}

export const pendingRefund = (key: string) => refunds.get(key);

export function keepRefund(key: string, request: RefundRequest) {
  refunds.set(key, request);
}

export function dropRefund(key: string) {
  refunds.delete(key);
}
