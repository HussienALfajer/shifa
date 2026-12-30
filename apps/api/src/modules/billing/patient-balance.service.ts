// `GET /billing/patients/:patientId/balance` and `…/movements` (spec A-06 criterion 45; A-06-01
// gaps 27–29, improvements 14, 15; slice A-06-07; contract rows «حساب المريض» and «الحركات»): the
// chart's balance card and its billing movements, over the chart and the charts merged into it, in
// the branches the member may read (`patientReach`). Read only; a doctor reads own patients.
import { Inject, Injectable } from '@nestjs/common';
import type { NextInstallment, PatientBalance, PatientMovements } from '@shifa/contracts';
import { invoice, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { and, asc, inArray } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { creditBalance, creditRows, creditSince } from './credit-store.ts';
import type { Who } from './invoice-access.ts';
import { planNamesOf } from './invoice-reductions.ts';
import { converted, NoRateError } from './invoice-rules.ts';
import {
  type BranchMoney,
  balanceOf,
  dueOf,
  equivalentsWire,
  type InvoiceRow,
  memberNames,
  money,
  moneyOf,
  numberText,
} from './invoices-store.ts';
import { movementsPage } from './patient-movements.ts';
import { type PatientReach, patientReach } from './patient-reach.ts';
import { nextOf, planFacts } from './plans-store.ts';

/** The overdue installment first, then the earliest date. */
function earlier(a: NextInstallment, b: NextInstallment): boolean {
  if ((a.state === 'overdue') !== (b.state === 'overdue')) return a.state === 'overdue';
  return a.dueDate < b.dueDate;
}

/** What is owed less the credit, in base at today's receive rates; null when nothing is owed. */
function approxBase(
  m: BranchMoney,
  owed: ReadonlyMap<Currency, bigint>,
  credit: bigint,
): bigint | null {
  if (owed.size === 0) return null;
  let total = 0n;
  try {
    for (const [currency, minor] of owed) {
      total += currency === m.base ? minor : converted(m.base, m.rates, currency, m.base, minor);
    }
  } catch (err) {
    if (err instanceof NoRateError) return null;
    throw err;
  }
  const left = total - credit;
  return left > 0n ? left : 0n;
}

@Injectable()
export class BillingPatientBalanceService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  balance(who: Who, patientId: string): Promise<PatientBalance> {
    return this.tenants.run(who.scope, async (tx) => {
      const reach = await patientReach(tx, who, patientId);
      return this.#card(tx, who, reach);
    });
  }

  movements(who: Who, patientId: string, cursor: string | undefined): Promise<PatientMovements> {
    return this.tenants.run(who.scope, async (tx) => {
      const reach = await patientReach(tx, who, patientId);
      return movementsPage(tx, reach, cursor);
    });
  }

  async #card(tx: Tx, who: Who, reach: PatientReach): Promise<PatientBalance> {
    const monies = new Map<string, BranchMoney>();
    const moneyIn = async (branchId: string) => {
      const known = monies.get(branchId);
      if (known) return known;
      const m = await moneyOf(tx, who.scope.tenantId, branchId, this.clock);
      monies.set(branchId, m);
      return m;
    };
    const [home] = reach.branches;
    const m = await moneyIn(home ?? '');
    const rows = await tx
      .select()
      .from(invoice)
      .where(and(inArray(invoice.patientId, reach.ids), inArray(invoice.branchId, reach.branches)))
      .orderBy(
        asc(invoice.issuedAt),
        asc(invoice.numberYear),
        asc(invoice.number),
        asc(invoice.id),
      );
    const open = rows.filter(
      (r) => (r.state === 'issued' || r.state === 'partly_paid') && balanceOf(r) > 0n,
    );
    const owed = new Map<Currency, bigint>();
    for (const r of open) owed.set(r.currency, (owed.get(r.currency) ?? 0n) + balanceOf(r));
    const credit = await creditBalance(tx, reach.ids);
    const since = credit > 0n ? creditSince(await creditRows(tx, reach.ids)) : null;
    return {
      patientId: reach.id,
      owes: [...owed].map(([currency, minor]) => ({
        amount: money(currency, minor),
        equivalents: equivalentsWire(m, currency, minor),
      })),
      credit: {
        amount: money(m.base, credit),
        equivalents: equivalentsWire(m, m.base, credit),
        since: since?.toISOString() ?? null,
      },
      nextInstallment: await this.#next(tx, open, moneyIn),
      approxTotalBase: (() => {
        const approx = approxBase(m, owed, credit);
        return approx === null ? null : money(m.base, approx);
      })(),
      openInvoices: await openItems(tx, open),
      hasInvoices: rows.some((r) => r.issuedAt !== null),
    };
  }

  async #next(
    tx: Tx,
    open: readonly InvoiceRow[],
    moneyIn: (branchId: string) => Promise<BranchMoney>,
  ): Promise<NextInstallment | null> {
    let best: NextInstallment | null = null;
    for (const r of open) {
      const today = (await moneyIn(r.branchId)).today;
      const next = nextOf(r, await planFacts(tx, r, today));
      if (next && (best === null || earlier(next, best))) best = next;
    }
    return best;
  }
}

async function openItems(tx: Tx, open: readonly InvoiceRow[]) {
  const names = await memberNames(
    tx,
    open.map((r) => r.doctorMemberId),
  );
  const plans = await planNamesOf(
    tx,
    open.map((r) => r.id),
  );
  return open.map((r) => ({
    id: r.id,
    number: numberText(r),
    issuedAt: r.issuedAt?.toISOString() ?? null,
    doctor: { name: names.get(r.doctorMemberId) ?? null },
    // What it comes to now: a reduced invoice asks for less than it was issued for.
    total: money(r.currency, dueOf(r)),
    balance: money(r.currency, balanceOf(r)),
    state: r.state,
    planName: plans.get(r.id) ?? null,
  }));
}
