// The money of a plan on a server of its own (slice B-02-08): agreements on installments, the plan's
// account and stops that reduce an invoice, as the API answers them (contracts of `dental-plan-account.ts`;
// apps/api `modules/dental-plans`). The contract test parses what it answers. Synthetic data only.
import type { Schemas } from '@shifa/api-client-ts';
import { cutSchedule, scheduleGap } from '@shifa/dental-plans';
import { must } from './a03-support.ts';
import { AID, BRANCH } from './a04-support.ts';
import { invoice, PATIENT_ID } from './a06-invoice-support.ts';
import { nextId } from './b01-teeth-support.ts';
import { invalid, Refused } from './b02-plans-book.ts';
import type { Kept } from './b02-plans-lines.ts';
import { FakePlans } from './b02-plans-server.ts';

type Money = Schemas['Money'];
type Currency = Money['currency'];
const STAMP = '2026-12-03T08:10:00.000Z';

interface Line {
  readonly itemId: string;
  readonly lineId: string;
  readonly name: string;
  readonly teeth: number[];
  readonly amount: bigint;
}
interface Bill {
  readonly id: string;
  readonly number: string;
  readonly currency: Currency;
  readonly kind: 'agreement' | 'visit';
  readonly lines: readonly Line[];
  version: number;
  paid: bigint;
  reduced: bigint;
  schedule: { down: bigint; rows: { id: string; dueDate: string; amount: bigint }[] } | null;
  reductions: Schemas['InvoiceReduction'][];
}
const sum = (all: readonly bigint[]) => all.reduce((n, m) => n + m, 0n);
const totalOf = (b: Bill) => sum(b.lines.map((l) => l.amount));
const dueOf = (b: Bill) => totalOf(b) - b.reduced;

/** The receipt of what was handed back in notes. */
const cashBack = (id: string, bill: Bill, amount: Money): Schemas['Receipt'] => ({
  ...{ id, number: '2026-000901', kind: 'refund', at: STAMP, branchId: BRANCH, copy: false },
  ...{ patientId: PATIENT_ID, cashierName: 'لين تجريبية', currency: bill.currency },
  ...{ invoiceIds: [bill.id], allocations: [], offline: false, provisionalNumber: null },
  ...{ reasonCode: 'not_provided', refundsReceiptId: null, rounding: null, sessionId: AID(982) },
  toCredit: null,
  lines: [
    {
      ...{ amount, currency: bill.currency, direction: 'out', how: null, credit: false },
      ...{ nonCash: false, override: null, rate: '1', rateId: null, rateKind: 'give' },
      ...{ reference: null, invoiceEquivalent: amount, baseEquivalent: amount },
    },
  ],
});

interface Cut {
  readonly bill: Bill;
  readonly out: readonly Line[];
  readonly amount: bigint;
  readonly excess: bigint;
  readonly schedule: Bill['schedule'];
}

export class FakeMoney extends FakePlans {
  readonly bills: Bill[] = [];
  /** The patient's, in cents. */
  credit = 0;
  /** Whether this member may give money back. */
  refunds = true;
  readonly #did = new Map<string, unknown>();

  /** Done once for each command, as the server does. */
  #again<T>(commandId: string, act: () => T): T {
    if (!this.#did.has(commandId)) this.#did.set(commandId, act());
    return this.#did.get(commandId) as T;
  }
  #next = () => `2026-${String(412 + this.bills.length).padStart(6, '0')}`;

  /** Those of `names` on one issued invoice; with `rows`, an agreement with this schedule. */
  billed(
    names: readonly string[],
    { paid = 0, down = null as number | null, rows = [] as (readonly [string, number])[] } = {},
  ): this {
    const items = this.view(this.first).items.filter((i) => names.includes(i.name));
    const { currency } = must(items[0]?.net, 'a price');
    const kind = down === null ? 'visit' : 'agreement';
    const bill: Bill = {
      ...{ id: nextId(), number: this.#next(), currency, kind, version: 3 },
      lines: items.map((i) => ({
        ...{ itemId: i.id, lineId: nextId(), name: i.name, teeth: i.teeth },
        amount: BigInt(must(i.net, 'a price').minor),
      })),
      ...{ paid: BigInt(paid), reduced: 0n, reductions: [] },
      schedule:
        down === null
          ? null
          : {
              down: BigInt(down),
              rows: rows.map(([dueDate, amount]) => ({
                ...{ id: nextId(), dueDate },
                amount: BigInt(amount),
              })),
            },
    };
    this.bills.push(bill);
    for (const { itemId } of bill.lines) this.charged.set(itemId, { invoiceId: bill.id, by: kind });
    return this;
  }
  paidOn(bill: Bill, minor: number): void {
    bill.paid += BigInt(minor);
    bill.version += 1;
  }
  billOf = (id: string) =>
    must(
      this.bills.find((b) => b.id === id),
      'an invoice',
    );

  agree(id: string, body: Schemas['AgreementRequest']): Schemas['PlanAgreed'] {
    return this.#again(body.commandId, () => {
      const plan = this.of(id);
      if (plan.version !== body.expectVersion) throw new Refused(409, 'stale');
      const { items } = this.view(plan);
      const chosen = items.filter((i) => body.itemIds.includes(i.id));
      const taken = chosen.filter((i) => i.charged !== null).map((i) => i.id);
      if (taken.length > 0) throw new Refused(409, 'item_charged', { itemIds: taken });
      if (chosen.some((i) => i.state !== 'accepted'))
        throw new Refused(409, 'item_not_accepted', { itemIds: body.itemIds });
      const made = body.perCurrency.map(({ currency, downPayment, installments }) => {
        const own = chosen.filter((i) => i.net?.currency === currency);
        const total = sum(own.map((i) => BigInt(i.net?.minor ?? 0)));
        const rows = installments.map((r) => [r.dueDate, Number(r.amount)] as const);
        if (rows.some(([day]) => day < this.today)) throw invalid('past_due_date');
        const gap = scheduleGap(
          total,
          BigInt(downPayment),
          rows.map(([, amount]) => ({ amount: BigInt(amount) })),
        );
        if (gap !== 0n)
          throw new Refused(400, 'does_not_add_up', {
            difference: { currency, minor: String(gap) },
          });
        this.billed(
          own.map((i) => i.name),
          { down: Number(downPayment), rows },
        );
        return this.invoiceOf(must(this.bills.at(-1), 'an invoice'));
      });
      plan.version += 1;
      return { invoices: made };
    });
  }

  invoiceOf(bill: Bill): Schemas['Invoice'] {
    const money = (minor: bigint): Money => ({ currency: bill.currency, minor: String(minor) });
    const [like] = invoice().lines;
    const total = money(totalOf(bill));
    const left = dueOf(bill) - bill.paid;
    let held = bill.paid;
    const take = (amount: bigint) => {
      const got = held < amount ? held : amount;
      held -= got;
      return got;
    };
    const down = bill.schedule?.down ?? 0n;
    const isDownPaid = take(down) === down && down > 0n;
    return invoice({
      ...{ id: bill.id, number: bill.number, version: bill.version, currency: bill.currency },
      ...{ branchId: BRANCH, issuedAt: STAMP, planName: 'خطة العلاج', due: money(dueOf(bill)) },
      state: left === 0n ? 'paid' : bill.paid > 0n ? 'partly_paid' : 'issued',
      lines: bill.lines.map((l) => ({
        ...{ ...must(like, 'a line'), id: l.lineId, name: l.name, converted: null },
        teeth: l.teeth,
        ...{ unitPrice: money(l.amount), total: money(l.amount), source: 'visit' as const },
        treatment: 'plan' as const,
      })),
      totals: {
        ...{ subtotal: total, discount: money(0n), total, paid: money(bill.paid) },
        ...{ balance: money(left), baseTotal: null },
      },
      equivalents: { items: [], ratesAt: null },
      reductions: bill.reductions,
      plan:
        bill.schedule === null
          ? null
          : {
              ...{ id: AID(980), currency: bill.currency, version: 1 },
              downPayment: { amount: money(down), paidReceiptId: isDownPaid ? AID(981) : null },
              installments: bill.schedule.rows.map((r) => {
                const paid = take(r.amount);
                const isLate = paid < r.amount && r.dueDate < this.today;
                return {
                  ...{ id: r.id, dueDate: r.dueDate, amount: money(r.amount), paid: money(paid) },
                  state: paid === r.amount ? 'paid' : isLate ? 'overdue' : 'upcoming',
                  ...{ overdueDays: isLate ? 5 : 0, reminder: null },
                } as const;
              }),
              reminders: { on: false, clinicOn: false },
            },
    });
  }

  accountOf(id: string): Schemas['PlanAccount'] {
    const plan = this.view(this.of(id));
    const invoices = this.bills.map((bill): Schemas['PlanInvoice'] => {
      const { due, totals, state, plan: rows, number, issuedAt } = this.invoiceOf(bill);
      const next = rows?.installments.find((r) => r.state !== 'paid');
      return {
        ...{ id: bill.id, number, state, kind: bill.kind, issuedAt, due },
        ...{ total: totals.total, paid: totals.paid, balance: totals.balance },
        nextInstallment: next
          ? {
              ...{
                invoiceId: bill.id,
                dueDate: next.dueDate,
                state: next.state,
                overdueDays: next.overdueDays,
              },
              amount: {
                currency: bill.currency,
                minor: String(BigInt(next.amount.minor) - BigInt(next.paid.minor)),
              },
            }
          : null,
      };
    });
    const currencies = (plan.totals ?? []).map((t) => t.currency);
    return {
      ...{ planId: id, invoices, patientCredit: { currency: 'USD', minor: String(this.credit) } },
      parts: currencies.map((currency) => {
        const money = (minor: bigint): Money => ({ currency, minor: String(minor) });
        const taken = plan.items.filter((i) => i.net?.currency === currency);
        const of = (states: string[]) =>
          sum(taken.filter((i) => states.includes(i.state)).map((i) => BigInt(i.net?.minor ?? 0)));
        const here = this.bills.filter((b) => b.currency === currency);
        const late = invoices.find(
          (i) => i.due.currency === currency && i.nextInstallment?.state === 'overdue',
        )?.nextInstallment;
        const paid = sum(here.map((b) => b.paid));
        const done = of(['done']);
        return {
          ...{ currency, agreed: money(of(['accepted', 'done'])), done: money(done) },
          invoiced: money(sum(here.map(dueOf))),
          ...{ paid: money(paid), left: money(sum(here.map(dueOf)) - paid) },
          prepaid: money(paid > done ? paid - done : 0n),
          overdue: late ? { amount: late.amount, since: late.dueDate } : null,
        };
      }),
    };
  }

  #leaving(plan: Kept, itemIds: readonly string[]) {
    const { items } = this.view(plan);
    const left = items.filter(
      (i) => i.state !== 'done' && i.state !== 'cancelled' && (i.state !== 'declined' || i.charged),
    );
    return itemIds.length === 0 ? left : left.filter((i) => itemIds.includes(i.id));
  }
  #cuts(plan: Kept, itemIds: readonly string[]): Cut[] {
    const ids = this.#leaving(plan, itemIds).map((i) => i.id);
    return this.bills.flatMap((bill): Cut[] => {
      const out = bill.lines.filter((l) => ids.includes(l.itemId));
      if (out.length === 0) return [];
      const amount = sum(out.map((l) => l.amount));
      const after = dueOf(bill) - amount;
      const cut = bill.schedule && cutSchedule(bill.schedule.down, bill.schedule.rows, amount);
      return [
        {
          ...{ bill, out, amount, excess: bill.paid > after ? bill.paid - after : 0n },
          schedule: cut && { down: cut.downPayment, rows: [...cut.rows] },
        },
      ];
    });
  }
  stopPreview(id: string, itemIds: readonly string[]): Schemas['StopPreview'] {
    const plan = this.of(id);
    const cuts = this.#cuts(plan, itemIds);
    const leaving = this.#leaving(plan, itemIds);
    const named = (isCharged: boolean) =>
      leaving
        .filter((i) => (i.charged !== null) === isCharged)
        .map((i) => ({ id: i.id, name: i.name, teeth: i.teeth, amount: must(i.net, 'a price') }));
    return {
      ...{ cancelled: named(false), reduced: named(true), mayRefund: this.refunds },
      versions: {
        plan: plan.version,
        invoices: cuts.map(({ bill }) => ({ id: bill.id, version: bill.version })),
      },
      parts: [...Map.groupBy(cuts, (c) => c.bill.currency)].map(([currency, own]) => {
        const all = (of: (c: Cut) => bigint): Money => ({
          currency,
          minor: String(sum(own.map(of))),
        });
        const after = (c: Cut) => dueOf(c.bill) - c.amount;
        return {
          ...{ currency, before: all((c) => dueOf(c.bill)), reduction: all((c) => c.amount) },
          ...{ after: all(after), paid: all((c) => c.bill.paid), excess: all((c) => c.excess) },
          left: all((c) => (after(c) > c.bill.paid ? after(c) - c.bill.paid : 0n)),
        };
      }),
      schedule: cuts.flatMap(({ bill, schedule }) => {
        const money = (minor: bigint): Money => ({ currency: bill.currency, minor: String(minor) });
        const { down, rows } = bill.schedule ?? { down: 0n, rows: [] };
        const now = (rowId: string) => schedule?.rows.find((r) => r.id === rowId)?.amount ?? 0n;
        return [
          ...(down > 0n
            ? [
                {
                  ...{ invoiceId: bill.id, dueDate: null, before: money(down) },
                  after: money(schedule?.down ?? 0n),
                },
              ]
            : []),
          ...rows.map((r) => ({
            ...{ invoiceId: bill.id, dueDate: r.dueDate, before: money(r.amount) },
            after: money(now(r.id)),
          })),
        ];
      }),
    };
  }

  stopCharged(id: string, body: Schemas['StopChargedRequest']): Schemas['PlanStoppedCharged'] {
    return this.#again(body.commandId, () => {
      const plan = this.of(id);
      const cuts = this.#cuts(plan, body.itemIds);
      const seen = body.versions;
      const isSame =
        seen.plan === plan.version &&
        cuts.every(({ bill }) =>
          seen.invoices.some((i) => i.id === bill.id && i.version === bill.version),
        );
      if (!isSame) throw new Refused(409, 'stale');
      if (cuts.some((c) => c.excess > 0n) !== (body.excessAs !== null))
        throw new Refused(409, 'stale');
      const ids = this.#leaving(plan, body.itemIds).map((i) => i.id);
      const receipts: Schemas['Receipt'][] = [];
      const reductions = cuts.map(({ bill, out, amount, excess, schedule }) => {
        const money = (minor: bigint): Money => ({ currency: bill.currency, minor: String(minor) });
        const receiptId = nextId();
        if (excess > 0n && body.excessAs === 'refund')
          receipts.push(cashBack(receiptId, bill, money(excess)));
        const made: Schemas['InvoiceReduction'] = {
          ...{ id: nextId(), invoiceId: bill.id, number: bill.reductions.length + 1, at: STAMP },
          ...{ byName: 'لين تجريبية', reason: body.reason, total: money(amount) },
          lines: out.map((l) => ({ lineId: l.lineId, units: 1, amount: money(l.amount) })),
          excess:
            excess > 0n && body.excessAs !== null
              ? { as: body.excessAs, amount: money(excess), receiptId }
              : null,
        };
        bill.reductions.push(made);
        bill.reduced += amount;
        bill.paid -= excess;
        bill.version += 1;
        bill.schedule = schedule;
        return made;
      });
      if (body.itemIds.length === 0)
        plan.stopped = { at: STAMP, byName: this.me.name, reason: body.reason };
      for (const item of plan.items) if (ids.includes(item.line.id)) item.cancelled = true;
      plan.version += 1;
      return {
        ...{ reductions, receipts },
        ...(this.atDesk
          ? { plan: null, desk: this.deskView(plan) }
          : { plan: this.view(plan), desk: null }),
      };
    });
  }
}
