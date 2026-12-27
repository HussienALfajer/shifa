// Accounts' side of cash sessions and the Z report (spec A-06 criteria 25, 26, 46, 49; slice
// A-06-05; contract rows «الصناديق» The day, Left open, Remind the cashier; the Z report data):
// * `day`: `billing.cash.approve` in the branch (404 otherwise, as if it did not exist); the
//   sessions opened on the date (on today, also earlier ones left open or awaiting approval) and
//   the day per currency, never netted: the counted sessions' expected, counted and difference,
//   what the uncounted ones hold now, the safe deposits, and late cash the offline sync wrote after
//   a count (A-06-08), also that of an earlier session when it arrived on the date (that session is
//   listed after the day's own); a future date is refused;
// * `waiting` (A-13-02): the drawers that wait for a decision, of any day;
// * `remind`: only a session past its day (409 `not_not_closed`), stored and signalled;
// * `zReport`: the own session or one in a branch the reader approves in, once counted (409
//   `not_closed` before), with the frozen figures, the approval and its currencies, and the rates
//   in force.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  billingSessionsWaiting,
  RequestQuery,
  SessionDay,
  WaitingSessions,
  ZReport,
} from '@shifa/contracts';
import { branch, cashSession, tenant } from '@shifa/db';
import { CURRENCIES, type Currency } from '@shifa/money';
import { and, asc, eq, inArray, lt, or } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { dayBounds, todayIn } from '../scheduling/index.ts';
import { ratesFooter } from './invoice-actions.service.ts';
import { moneyOf } from './invoices-store.ts';
import { invalid } from './invoices-writes.ts';
import {
  activeBranch,
  approvedSession,
  approverIn,
  readableSession,
  viewFor,
  viewsFor,
  type Who,
} from './session-access.ts';
import { lateOutside, sessionsReached } from './sessions-late.ts';
import { expectedIn, factsOf, money, sessionPastDay, zoneOf } from './sessions-store.ts';
import { saveSession } from './sessions-writes.ts';
import { billingValues, enabledByBranch } from './settings-store.ts';
import { awaitingSessions } from './waiting.ts';

interface DaySums {
  closedExpected: bigint;
  counted: bigint;
  difference: bigint;
  openNow: bigint;
  safeDeposits: bigint;
  closedCount: number;
  sessionCount: number;
  late: bigint;
}

@Injectable()
export class BillingSessionDayService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * «بانتظار الموافقة» (A-13-02): the counted drawers that wait for a decision, of any day, the
   * oldest count first. In the branch named (404 where the reader does not approve), else in the
   * session's, else (or asked for `all`) wherever they approve, an archived branch too.
   */
  waiting(who: Who, query: RequestQuery<typeof billingSessionsWaiting>): Promise<WaitingSessions> {
    return this.tenants.run(who.scope, async (tx) => {
      const asked = query.branches === 'all' ? undefined : query.branchId;
      const branchId = query.branches === 'all' ? null : (asked ?? who.scope.branchId);
      const known = await tx.select({ id: branch.id }).from(branch);
      const ids = known
        .map((b) => b.id)
        .filter((id) => (branchId === null || id === branchId) && approverIn(who, id));
      if (asked !== undefined && ids.length === 0) throw new NotFoundException();
      const rows = await awaitingSessions(tx, ids);
      return { sessions: await viewsFor(tx, who, null, rows, this.clock) };
    });
  }

  day(who: Who, branchId: string, date: string): Promise<SessionDay> {
    return this.tenants.run(who.scope, async (tx) => {
      const { timeZone } = await activeBranch(tx, branchId);
      if (!approverIn(who, branchId)) throw new NotFoundException();
      const today = todayIn(timeZone, this.clock);
      if (date > today) throw invalid('query.date', 'not_today');
      const onDate = eq(cashSession.branchDay, date);
      const rows = await tx
        .select()
        .from(cashSession)
        .where(
          and(
            eq(cashSession.branchId, branchId),
            date === today
              ? or(
                  onDate,
                  and(
                    lt(cashSession.branchDay, date),
                    // Left open, or counted over the threshold and waiting for an approver.
                    inArray(cashSession.state, ['open', 'counting', 'awaiting_approval']),
                  ),
                )
              : onDate,
          ),
        )
        .orderBy(asc(cashSession.openedAt), asc(cashSession.id));
      const facts = await factsOf(
        tx,
        rows.map((r) => r.id),
      );
      const enabled = (await enabledByBranch(tx, [branchId])).get(branchId) ?? [];
      const sums = new Map<Currency, DaySums>();
      const sumOf = (c: Currency): DaySums => {
        const found = sums.get(c);
        if (found) return found;
        const fresh: DaySums = {
          closedExpected: 0n,
          counted: 0n,
          difference: 0n,
          openNow: 0n,
          safeDeposits: 0n,
          closedCount: 0,
          sessionCount: 0,
          late: 0n,
        };
        sums.set(c, fresh);
        return fresh;
      };
      for (const c of enabled) sumOf(c);
      let nonCash = 0n;
      let rounding = 0n;
      for (const f of facts.values()) {
        nonCash += f.nonCash;
        rounding += f.rounding;
        const live = expectedIn(f);
        for (const c of f.currencies) {
          const s = sumOf(c.currency);
          s.sessionCount += 1;
          s.safeDeposits += f.totals.get(c.currency)?.safeDeposits ?? 0n;
          if (c.countedMinor === null) {
            s.openNow += live.get(c.currency) ?? 0n;
            continue;
          }
          s.closedCount += 1;
          s.closedExpected += c.expectedMinor ?? 0n;
          s.counted += c.countedMinor;
          s.difference += c.differenceMinor ?? 0n;
        }
      }
      // Cash the offline sync wrote after a count (A-06-08, OD-208), for review: on the day's own
      // sessions, and what arrived that day on an earlier one, whose other figures stay on its day.
      const own = rows.map((r) => r.id);
      const arrived = dayBounds(date, timeZone);
      const reached = (await sessionsReached(tx, branchId, arrived)).filter(
        (id) => !own.includes(id),
      );
      for (const late of [await lateOutside(tx, own), await lateOutside(tx, reached, arrived)]) {
        for (const [currency, minor] of late) sumOf(currency).late += minor;
      }
      const earlier =
        reached.length === 0
          ? []
          : await tx
              .select()
              .from(cashSession)
              .where(inArray(cashSession.id, reached))
              .orderBy(asc(cashSession.openedAt), asc(cashSession.id));
      const { base } = await billingValues(tx, who.scope.tenantId);
      return {
        branchId,
        date,
        timeZone,
        day: CURRENCIES.filter((c) => sums.has(c)).map((c) => {
          const s = sumOf(c);
          return {
            currency: c,
            closedExpected: money(c, s.closedExpected),
            counted: money(c, s.counted),
            difference: money(c, s.difference),
            openNow: money(c, s.openNow),
            safeDeposits: money(c, s.safeDeposits),
            closedCount: s.closedCount,
            sessionCount: s.sessionCount,
            late: money(c, s.late),
          };
        }),
        roundingTotal: money(base, rounding),
        nonCash: money('SYP', nonCash),
        sessions: await viewsFor(tx, who, null, [...rows, ...earlier], this.clock),
      };
    });
  }

  remind(who: Who, id: string): Promise<null> {
    return this.tenants.run(who.scope, async (tx) => {
      const { row } = await approvedSession(tx, who, id, 'allow');
      const zone = await zoneOf(tx, row.branchId);
      if (!sessionPastDay(row, zone, this.clock)) throw new ApiError(409, 'not_not_closed');
      await saveSession(tx, row, this.clock.now(), { remindedAt: this.clock.now() });
      return null;
    });
  }

  zReport(who: Who, id: string, width: ZReport['width']): Promise<ZReport> {
    return this.tenants.run(who.scope, async (tx) => {
      const { row, me } = await readableSession(tx, who, id);
      if (row.countedAt === null) throw new ApiError(409, 'not_closed');
      const view = await viewFor(tx, who, me, row, this.clock);
      const facts = (await factsOf(tx, [row.id])).get(row.id);
      const [names] = await tx
        .select({ clinic: tenant.name, branch: branch.name, zone: branch.timeZone })
        .from(branch)
        .innerJoin(tenant, eq(tenant.id, branch.tenantId))
        .where(eq(branch.id, row.branchId));
      const m = await moneyOf(tx, row.tenantId, row.branchId, this.clock);
      const zero = (c: Currency) => money(c, 0n);
      return {
        width,
        clinicName: names?.clinic ?? '',
        branchName: names?.branch ?? '',
        cashierName: view.member.name,
        timeZone: names?.zone ?? m.zone,
        sessionId: row.id,
        state: view.state,
        openedAt: view.openedAt,
        countedAt: row.countedAt.toISOString(),
        closedAt: view.closedAt,
        perCurrency: view.perCurrency.map((c) => ({
          currency: c.currency,
          float: c.float,
          sales: c.sales ?? zero(c.currency),
          refunds: c.refunds ?? zero(c.currency),
          expenses: c.expenses,
          safeDeposits: c.safeDeposits,
          floatAdjustments: c.floatAdjustments,
          doctorPayouts: c.doctorPayouts,
          expected: c.expected ?? zero(c.currency),
          counted: c.counted ?? zero(c.currency),
          difference: c.difference ?? zero(c.currency),
        })),
        approval: view.approval
          ? {
              ...view.approval,
              currencies: (facts?.currencies ?? [])
                .filter((c) => c.overThreshold === true)
                .map((c) => c.currency),
            }
          : null,
        roundingTotal: view.roundingTotal,
        nonCash: view.nonCash ?? money('SYP', facts?.nonCash ?? 0n),
        receiptCount: view.receiptCount,
        ratesFooter: ratesFooter(m),
      };
    });
  }
}
