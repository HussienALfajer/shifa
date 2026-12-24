// The billing the reception device shows offline (slice A-06-13; spec A-06 criteria 27, 28): the
// stored billing (`billing-store.ts`) with the outbox on top, as `local-day.ts` does for the queue.
// Each billing command's outbox entry carries the invoices and the receipt the device worked out
// when it was made (`CommandView.billing`), applied in the order made: an `issue_invoice` adds
// «فاتورة مؤقتة 12»; a `pay`, `deposit` or `refund` replaces its invoices and adds its receipt.
// What the drawer holds moves with the cash lines of the own session's receipts (the change
// warning's yes or no only, OD-224), and the patient's credit with what a receipt kept or spent.
// The server's rows are never edited here: a pull replaces them and the outbox stays on top.
import type { Schemas } from '@shifa/api-client-ts';
import type { StoredBilling } from './billing-store.ts';
import type { OutboxEntry } from './store.ts';

type Invoice = Schemas['Invoice'];
type Receipt = Schemas['Receipt'];
type Money = Schemas['Money'];

/** A row of «بانتظار الدفع اليوم» from the device, with its provisional number. */
export type LocalUnpaid = Schemas['UnpaidInvoiceItem'] & { provisionalNumber: number | null };

export interface LocalBilling {
  /** The rates as last synced (`syncedAt` apart). */
  rates: Schemas['RatesNow'];
  syncedAt: string;
  context: Schemas['BillingContext'];
  services: Schemas['BranchService'][];
  session: Schemas['OfflineSession'] | null;
  /** The stored invoices, then those issued on the device, each as the outbox leaves it. */
  invoices: Invoice[];
  unpaid: LocalUnpaid[];
  /** The receipts made on the device, in the order made. */
  receipts: Receipt[];
  /** Their print data as built on the device, by receipt id. */
  prints: ReadonlyMap<string, Schemas['ReceiptPrint']>;
  /** What the own drawer holds after the queued moves (never shown, OD-224). */
  drawerCash: Money[];
  /** The rate rows the device works with and their values (`ratesSeen` of each command). */
  ratesSeen: Schemas['OfflineRateSeen'][];
  /** A patient's credit in the base currency after the queued receipts, or null for none. */
  creditOf: (patientId: string) => Money | null;
}

const UNPAID: ReadonlySet<string> = new Set(['draft', 'issued', 'partly_paid']);

/** `minor` of each currency, added up. */
function addTo(totals: Map<string, bigint>, currency: string, minor: bigint): void {
  totals.set(currency, (totals.get(currency) ?? 0n) + minor);
}

const asMoney = (totals: Map<string, bigint>): Money[] =>
  [...totals].map(([currency, minor]) => ({
    currency: currency as Money['currency'],
    minor: minor.toString(),
  }));

function unpaidOf(inv: Invoice): LocalUnpaid {
  return {
    id: inv.id,
    number: inv.number,
    provisionalNumber: inv.provisionalNumber,
    state: inv.state,
    patient: inv.patient,
    doctor: inv.doctor,
    balance: inv.totals.balance,
    equivalents: inv.equivalents,
    createdAt: inv.createdAt,
  };
}

export function localBilling(stored: StoredBilling, outbox: readonly OutboxEntry[]): LocalBilling {
  const { syncedAt, ...rates } = stored.rates;
  const invoices = new Map(stored.invoices.map((inv) => [inv.id, inv]));
  const receipts: Receipt[] = [];
  const prints = new Map<string, Schemas['ReceiptPrint']>();
  for (const entry of outbox) {
    const made = entry.view.billing;
    if (!made) continue;
    for (const inv of made.invoices) invoices.set(inv.id, inv);
    if (made.receipt) {
      receipts.push(made.receipt);
      if (made.print) {
        // One saved by an app older than A-08-04 has no `branding`.
        const branding = { printedName: made.print.clinicName, logo: null };
        prints.set(made.receipt.id, Object.assign({ branding }, made.print));
      }
    }
  }
  const cash = new Map<string, bigint>();
  for (const m of stored.drawerCash) addTo(cash, m.currency, BigInt(m.minor));
  const credit = new Map<string, bigint>();
  for (const c of stored.patientCredit) credit.set(c.patientId, BigInt(c.credit.minor));
  const sessionId = stored.session?.id ?? null;
  for (const r of receipts) {
    for (const line of r.lines) {
      const sign = line.direction === 'in' ? 1n : -1n;
      if (line.credit) {
        // Credit spent as a tender (base currency).
        credit.set(r.patientId, (credit.get(r.patientId) ?? 0n) - BigInt(line.amount.minor));
      } else if (!line.nonCash && r.sessionId === sessionId && sessionId !== null) {
        addTo(cash, line.currency, sign * BigInt(line.amount.minor));
      }
    }
    if (r.toCredit) {
      credit.set(r.patientId, (credit.get(r.patientId) ?? 0n) + BigInt(r.toCredit.minor));
    }
  }
  const all = [...invoices.values()];
  const base = stored.context.base;
  return {
    rates,
    syncedAt,
    context: stored.context,
    services: stored.services,
    session: stored.session,
    invoices: all,
    unpaid: all.filter((inv) => UNPAID.has(inv.state)).map(unpaidOf),
    receipts,
    prints,
    drawerCash: asMoney(cash),
    ratesSeen: rates.rates.flatMap((r) =>
      r.current?.receive && r.current.give
        ? [{ rateId: r.current.id, receive: r.current.receive, give: r.current.give }]
        : [],
    ),
    creditOf: (patientId) => {
      const minor = credit.get(patientId);
      return minor === undefined || minor <= 0n
        ? null
        : { currency: base, minor: minor.toString() };
    },
  };
}
