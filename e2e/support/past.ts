// What no journey can do through the API (A-12-06): a month that is over. The server writes its own
// time on every document, so a doctor's work and its payment are made today through the API, then
// moved to the tenth of last month here (`rewritePast()`).
import { rewritePast } from './page.ts';

const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Damascus' }).format(new Date());

/** «2026-11», the clinic's month that ended last. */
export function lastMonth(): string {
  const [year = 0, month = 0] = today().split('-').map(Number);
  return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
}

/** The member joined on the first of last month, so a rule may begin then. */
export const joinedLastMonth = (memberId: string) =>
  rewritePast([
    ['UPDATE "membership" SET created_at = $2 WHERE id = $1', memberId, `${lastMonth()}-01T06:00Z`],
  ]);

/** An invoice and the receipt that paid it, both on the tenth of last month. */
export const paidLastMonth = (invoiceId: string, receiptId: string) =>
  rewritePast([
    [
      'UPDATE "invoice" SET created_at = $2, issued_at = $2 WHERE id = $1',
      invoiceId,
      `${lastMonth()}-10T07:00Z`,
    ],
    ['UPDATE "receipt" SET created_at = $2 WHERE id = $1', receiptId, `${lastMonth()}-10T08:00Z`],
  ]);

/** A visit was opened `hours` ago and left since. */
export const startedInThePast = (visitId: string, hours: number) =>
  rewritePast([
    [
      'UPDATE "visit" SET created_at = $2 WHERE id = $1',
      visitId,
      new Date(Date.now() - hours * 3_600_000).toISOString(),
    ],
  ]);

/** An installment fell due on `date`. */
export const dueInThePast = (installmentId: string, date: string) =>
  rewritePast([['UPDATE "installment" SET due_date = $2 WHERE id = $1', installmentId, date]]);

/** A signed visit was on `date`, with what it recorded on the teeth. */
export const teethInThePast = (visitId: string, date: string) =>
  rewritePast([
    [
      `WITH moved AS (
         UPDATE tooth_event SET day = $2::date,
                done_on = CASE WHEN done_on IS NULL THEN NULL ELSE $2::date END, written_at = $2::date + (written_at::time)
          WHERE visit_id = $1)
       UPDATE visit SET created_at = $2::date + (created_at::time), signed_at = $2::date + (signed_at::time)
        WHERE id = $1`,
      visitId,
      date,
    ],
  ]);
