// The account of a plan (spec B-02b criterion 16; slice B-02-07): in each of its currencies what the
// patient agreed to, what was done, and what its invoices say of it. A line on a draft is not
// invoiced yet, though its invoice is in the list.
import type { PlanAccount } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { accountOf, lineOfTerms, netOf } from '@shifa/dental-plans';
import type { Currency } from '@shifa/money';
import type { Clock } from '../../platform/clock.ts';
import { invoiceBriefs, type LineMoney, lineMoneyOf, overdueTogether } from '../billing/index.ts';
import type { PlanLine } from './plan-lines.ts';
import type { PlanNow } from './plan-state.ts';
import { moneyOf } from './plan-views.ts';
import type { KeptItem } from './plans-store.ts';
import { termsOf } from './work-prices.ts';
import { type ChargeRow, chargesOf, type DoneRow, worksOf } from './work-store.ts';

const sum = <T>(all: readonly T[], of: (one: T) => bigint) => all.reduce((n, x) => n + of(x), 0n);

/** What was done of a treatment, at what it was charged for or, on no line of its own, at its terms. */
function doneValue(
  item: KeptItem,
  work: DoneRow | undefined,
  charges: readonly ChargeRow[],
  lines: ReadonlyMap<string, LineMoney>,
): bigint {
  const units = work?.units ?? item.terms.count;
  const agreed = charges.find((c) => c.by === 'agreement');
  const own = charges.flatMap((c) =>
    c.by === 'agreement' ? [] : (lines.get(c.lineId ?? '') ?? []),
  );
  if (own.length === 0) return lineOfTerms(termsOf(item), units).net;
  const under = agreed ? Math.min(units, agreed.units) : 0;
  const inAgreement = under === 0 ? 0n : lineOfTerms(termsOf(item), under).net;
  return inAgreement + sum(own, (l) => l.cost);
}

export async function planAccount(
  tx: Tx,
  { kept, lines: treatments }: PlanNow,
  clock: Clock,
): Promise<PlanAccount> {
  const itemIds = kept.items.map((i) => i.id);
  const charges = await chargesOf(tx, { doneIds: [], itemIds });
  const works = (await worksOf(tx, { recordIds: [], itemIds })).filter((w) => !w.row.undoneAt);
  const invoices = await invoiceBriefs(
    tx,
    charges.map((c) => c.invoiceId),
    clock,
  );
  const lines = await lineMoneyOf(
    tx,
    invoices.map((i) => i.id),
  );
  const issued = new Set(invoices.flatMap((i) => (i.state === 'draft' ? [] : [i.id])));
  const agreement = new Set(charges.flatMap((c) => (c.by === 'agreement' ? [c.invoiceId] : [])));
  const itemOf = (id: string | null) => kept.items.find((i) => i.id === id);
  const isAgreed = (l: PlanLine) => l.state === 'accepted' || l.state === 'done';
  const counted = treatments.filter((l) => isAgreed(l) || (l.charged && l.state === 'impossible'));
  const charged = charges.flatMap((charge) => {
    const line = lines.get(charge.lineId ?? '');
    const done = itemOf(charge.planItemId)?.doneOn !== null;
    return line && issued.has(charge.invoiceId) ? [{ ...line, done }] : [];
  });
  const currencies = new Set<Currency>([
    ...counted.map((l) => l.currency),
    ...charged.map((l) => l.currency),
  ]);
  const parts = [...currencies].map((currency) => {
    const own = counted.filter((l) => l.currency === currency);
    const { invoiced, paid, left, prepaid } = accountOf(
      charged.filter((l) => l.currency === currency),
    );
    const done = sum(own, (l) => {
      const item = itemOf(l.id);
      if (l.state !== 'done' || !item) return 0n;
      const of = charges.filter((c) => c.planItemId === l.id);
      const work = works.find((w) => w.row.planItemId === l.id)?.row;
      return doneValue(item, work, of, lines);
    });
    const late = invoices.flatMap((i) => (i.currency === currency ? (i.overdue ?? []) : []));
    return {
      ...{ currency, agreed: moneyOf(currency, sum(own, netOf)), done: moneyOf(currency, done) },
      ...{ invoiced: moneyOf(currency, invoiced), paid: moneyOf(currency, paid) },
      ...{ left: moneyOf(currency, left), prepaid: moneyOf(currency, prepaid) },
      overdue: overdueTogether(late)[0] ?? null,
    };
  });
  return {
    planId: kept.row.id,
    parts: parts.toSorted((a, b) => (a.currency < b.currency ? -1 : 1)),
    invoices: invoices.map((i) => ({
      ...{ id: i.id, number: i.number, state: i.state, issuedAt: i.issuedAt },
      ...{ total: i.total, due: i.due, paid: i.paid, balance: i.balance },
      nextInstallment: i.nextInstallment,
      kind: agreement.has(i.id) ? 'agreement' : 'visit',
    })),
  };
}
