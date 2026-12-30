// The account of a plan (spec B-02b criterion 16; slice B-02-07): in each of its currencies what the
// patient agreed to, what was done, and what its invoices say of it. A line on a draft is not
// invoiced yet, though its invoice is in the list, as is one that a reduction took it all off; an invoice
// of a branch whose billing the member does not read is not.
import type { PlanAccount } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { accountOf, lineOfTerms, netOf } from '@shifa/dental-plans';
import type { Currency } from '@shifa/money';
import type { Clock } from '../../platform/clock.ts';
import {
  billingValues,
  creditBalance,
  invoiceBriefs,
  type LineMoney,
  lineMoneyOf,
  overdueTogether,
  visibleInvoiceCharts,
} from '../billing/index.ts';
import type { ClinicalWho } from '../clinical/index.ts';
import type { PlanLine } from './plan-lines.ts';
import type { PlanNow } from './plan-state.ts';
import { moneyOf } from './plan-views.ts';
import type { KeptItem } from './plans-store.ts';
import { termsOf } from './work-prices.ts';
import {
  type ChargeRow,
  chargesOf,
  type DoneRow,
  reducedInvoicesOf,
  worksOf,
} from './work-store.ts';

const sum = <T>(all: readonly T[], of: (one: T) => bigint) => all.reduce((n, x) => n + of(x), 0n);

/**
 * What was done of a treatment, by the currency it was charged in: at its line, for the units of it
 * that were done, and at its terms for those an agreement charges or nothing does yet. A treatment
 * done after its offer ended is charged at the list of that day, which may be in another currency.
 */
function doneValues(
  item: KeptItem,
  work: DoneRow | undefined,
  charges: readonly ChargeRow[],
  lines: ReadonlyMap<string, LineMoney>,
): (readonly [Currency, bigint])[] {
  let left = work?.units ?? item.terms.count;
  const take = (units: number) => {
    const taken = Math.min(units, left);
    left -= taken;
    return taken;
  };
  const agreed = sum(
    charges.filter((c) => c.by === 'agreement'),
    (c) => BigInt(take(c.units)),
  );
  const own = charges.flatMap((c): (readonly [Currency, bigint])[] => {
    const line = c.by === 'agreement' ? undefined : lines.get(c.lineId ?? '');
    if (!line) return [];
    return [[line.currency, (line.cost * BigInt(take(c.units))) / BigInt(c.units)]];
  });
  const atTerms = Number(agreed) + left;
  const { net } = lineOfTerms(termsOf(item), atTerms);
  return atTerms === 0 ? own : [[item.terms.currency, net], ...own];
}

export async function planAccount(
  tx: Tx,
  who: ClinicalWho,
  { kept, lines: treatments }: PlanNow,
  clock: Clock,
): Promise<PlanAccount> {
  const itemIds = kept.items.map((i) => i.id);
  const charges = await chargesOf(tx, { doneIds: [], itemIds });
  const works = (await worksOf(tx, { recordIds: [], itemIds })).filter((w) => !w.row.undoneAt);
  const off = await reducedInvoicesOf(tx, itemIds);
  const invoices = await invoiceBriefs(
    tx,
    [...charges, ...off].map((c) => c.invoiceId),
    clock,
  );
  const lines = await lineMoneyOf(
    tx,
    invoices.map((i) => i.id),
  );
  const issued = new Set(invoices.flatMap((i) => (i.state === 'draft' ? [] : [i.id])));
  const agreement = new Set(
    [...charges, ...off].flatMap((c) => (c.by === 'agreement' ? [c.invoiceId] : [])),
  );
  const itemOf = (id: string | null) => kept.items.find((i) => i.id === id);
  const isAgreed = (l: PlanLine) => l.state === 'accepted' || l.state === 'done';
  const counted = treatments.filter((l) => isAgreed(l) || (l.charged && l.state === 'impossible'));
  const charged = charges.flatMap((charge) => {
    const line = lines.get(charge.lineId ?? '');
    const done = itemOf(charge.planItemId)?.doneOn !== null;
    return line && issued.has(charge.invoiceId) ? [{ ...line, done }] : [];
  });
  const done = counted.flatMap((l) => {
    const item = itemOf(l.id);
    if (l.state !== 'done' || !item) return [];
    const of = charges.filter((c) => c.planItemId === l.id);
    return doneValues(item, works.find((w) => w.row.planItemId === l.id)?.row, of, lines);
  });
  // The plan's treatments wherever they were done; whole invoices only as `GET /billing/invoices/:id`.
  const reads = await visibleInvoiceCharts(
    tx,
    who,
    invoices.map((i) => ({ branchId: i.branchId, patientId: kept.row.patientId })),
  );
  const shown = invoices.filter((i) => reads(i.branchId, kept.row.patientId));
  const currencies = new Set<Currency>([
    ...counted.map((l) => l.currency),
    ...charged.map((l) => l.currency),
    ...done.map(([currency]) => currency),
  ]);
  const parts = [...currencies].map((currency) => {
    const own = counted.filter((l) => l.currency === currency);
    const { invoiced, paid, left, prepaid } = accountOf(
      charged.filter((l) => l.currency === currency),
    );
    const worth = sum(done, ([of, value]) => (of === currency ? value : 0n));
    const late = shown.flatMap((i) => (i.currency === currency ? (i.overdue ?? []) : []));
    return {
      ...{ currency, agreed: moneyOf(currency, sum(own, netOf)), done: moneyOf(currency, worth) },
      ...{ invoiced: moneyOf(currency, invoiced), paid: moneyOf(currency, paid) },
      ...{ left: moneyOf(currency, left), prepaid: moneyOf(currency, prepaid) },
      overdue: overdueTogether(late)[0] ?? null,
    };
  });
  return {
    planId: kept.row.id,
    parts: parts.toSorted((a, b) => (a.currency < b.currency ? -1 : 1)),
    invoices: shown.map((i) => ({
      ...{ id: i.id, number: i.number, state: i.state, issuedAt: i.issuedAt },
      ...{ total: i.total, due: i.due, paid: i.paid, balance: i.balance },
      nextInstallment: i.nextInstallment,
      kind: agreement.has(i.id) ? 'agreement' : 'visit',
    })),
    patientCredit: moneyOf(
      (await billingValues(tx, who.scope.tenantId)).base,
      await creditBalance(tx, [kept.row.patientId]),
    ),
  };
}
