// A payment whose answer was lost (slice A-06-11a; security review B1): the request as sent, kept
// in memory outside the dialog until the server answers it, so closing and reopening the dialog,
// or changing the amounts, retries the same payment with the same command and never records it a
// second time. Ids and amounts only, never a name; gone with the page.
import type { PaymentRequest } from '../invoice-data.ts';

const pending = new Map<string, PaymentRequest>();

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
