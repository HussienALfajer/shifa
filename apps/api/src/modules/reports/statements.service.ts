// The doctors' statements and their approval, and the doctor's own (spec A-12 criteria 16–19, 45–50,
// 58; screen contract «كشوف الأطباء», «كشفي»; slice A-12-03). Approving freezes a month: the
// statement and its lines are written once and never changed. It runs under the doctor's own lock,
// which setting a commission rule and paying take too, and works the month out again inside it, so
// what is frozen is what the owner read (`expectTotal`) or nothing. Logs and audit rows carry ids
// and the month only.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  ApproveStatementRequest,
  LiveStatement,
  MyStatementQuery,
  MyStatements,
  Statement,
  StatementHead,
  StatementList,
  StatementQuery,
  WaitingStatements,
} from '@shifa/contracts';
import { auditEvent, doctorStatement, doctorStatementLine, type Tx } from '@shifa/db';
import { eq, sql } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { doctorRows } from '../billing/index.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { setMemberSwitch } from '../team/index.ts';
import { monthOf, shiftMonth } from './periods.ts';
import { money } from './report-parts.ts';
import { PLAIN, ReportReads, withinTime } from './report-reads.ts';
import { clinicFacts, type Who } from './report-scope.ts';
import {
  type BuiltStatement,
  buildMonth,
  type Ledger,
  ledgerOf,
  settlements,
  startOf,
  waitingStatements,
} from './statement-build.ts';
import { frozenStatements } from './statement-reads.ts';
import {
  headsOf,
  isOver,
  type Paging,
  type Reader,
  type Reading,
  remainingOf,
  rulesIn,
  statementOf,
  stateOf,
} from './statement-view.ts';

const LINES_AT_ONCE = 500;
const byName = new Intl.Collator('ar');

/** The reader of the clinic's statements, or (`own`) of their own. */
export async function readerOf(tx: Tx, who: Who, as?: Reading): Promise<Reader> {
  return {
    who,
    as: as ?? (who.principal.support === undefined ? 'staff' : 'support'),
    me: await memberOfUser(tx, who.scope.userId),
  };
}

export async function openLedger(tx: Tx, who: Who, clock: Clock): Promise<Ledger> {
  return ledgerOf(tx, await clinicFacts(tx, who, {}), clock.now());
}

/** One writer of a doctor's statements, payments or rules at a time. */
export const lockDoctor = (tx: Tx, who: Who, memberId: string) =>
  tx.execute(
    sql`select pg_advisory_xact_lock(hashtext(${who.scope.tenantId}), hashtext(${`commission:${memberId}`}))`,
  );

/** The doctor's month; 404 before they joined, for a month to come and for no doctor. */
export async function builtOf(
  tx: Tx,
  l: Ledger,
  memberId: string,
  month: string,
): Promise<BuiltStatement> {
  const start = startOf(l, memberId);
  if (start === null || month < start || month > monthOf(l.scope.today)) {
    throw new NotFoundException();
  }
  const [built] = await buildMonth(tx, l, month, [memberId]);
  if (!built) throw new NotFoundException();
  return built;
}

/** The statement as it is after a write of this transaction. */
export async function freshStatement(
  tx: Tx,
  l: Ledger,
  r: Reader,
  memberId: string,
  month: string,
): Promise<Statement> {
  l.frozen.set(memberId, await frozenStatements(tx, [memberId]));
  return statementOf(tx, l, r, await builtOf(tx, l, memberId, month));
}

/** A refusal that carries what the screen shows instead. */
export function refusal(
  code: ConstructorParameters<typeof ApiError>[1],
  figures: NonNullable<ApiError['figures']>,
): ApiError {
  const error = new ApiError(409, code);
  error.figures = figures;
  return error;
}

async function freeze(
  tx: Tx,
  who: Who,
  l: Ledger,
  s: BuiltStatement,
  { commandId, at }: { commandId: string; at: Date },
): Promise<string> {
  const { tenantId, userId } = who.scope;
  const [saved] = await tx
    .insert(doctorStatement)
    .values({
      tenantId,
      memberId: s.memberId,
      month: s.month,
      currency: l.scope.base,
      collectedMinor: s.collected,
      labMinor: s.lab,
      shareMinor: s.share,
      adjustmentsMinor: s.adjusted,
      carriedInMinor: s.carriedIn,
      totalMinor: s.total,
      commandId,
      createdBy: userId,
      createdAt: at,
    })
    .returning({ id: doctorStatement.id });
  if (!saved) throw new Error('statement not written');
  const lines = [...s.lines, ...s.adjustments].map((x, position) => ({
    tenantId,
    statementId: saved.id,
    position,
    kind: x.kind,
    cause: x.cause,
    month: x.month,
    allocationId: x.allocationId,
    receiptId: x.receiptId,
    invoiceLineId: x.lineId,
    dayOn: x.day,
    ownMinor: x.own,
    ownCurrency: x.currency,
    collectedMinor: x.collected,
    labMinor: x.lab,
    shareMinor: x.share,
    ruleId: x.ruleId,
    labCostMinor: x.labCost,
  }));
  for (let i = 0; i < lines.length; i += LINES_AT_ONCE) {
    await tx.insert(doctorStatementLine).values(lines.slice(i, i + LINES_AT_ONCE));
  }
  return saved.id;
}

const holdsSomething = (s: BuiltStatement): boolean =>
  s.frozen !== null || s.lines.length > 0 || s.adjustments.length > 0 || s.carriedIn !== 0n;

@Injectable()
export class StatementsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ReportReads) private readonly reads: ReportReads,
  ) {}

  list(who: Who, asked: string | undefined): Promise<StatementList> {
    return this.reads.asked(who.scope, false, async (tx) => {
      const l = await openLedger(tx, who, this.clock);
      const current = monthOf(l.scope.today);
      const month = asked ?? shiftMonth(current, -1);
      if (month > current) {
        throw new RequestValidationError([{ path: 'query.month', code: 'invalid_value' }]);
      }
      const working = new Set(l.doctors.map((d) => d.memberId));
      const starts = new Map(
        [...new Set([...working, ...l.active.keys(), ...l.frozen.keys()])].flatMap((id) => {
          const start = startOf(l, id);
          return start === null ? [] : [[id, start] as const];
        }),
      );
      const members = [...starts].filter(([, start]) => start <= month).map(([id]) => id);
      const built = (await buildMonth(tx, l, month, members)).filter(
        (s) => working.has(s.memberId) || holdsSomething(s),
      );
      const r = await readerOf(tx, who);
      const items = await headsOf(tx, l, r, built);
      const total = (of: (s: BuiltStatement) => bigint) =>
        money(
          l.scope.base,
          built.reduce((n, s) => n + of(s), 0n),
        );
      const hidden = r.as === 'support';
      const months: string[] = [];
      const first = [...starts.values()].sort()[0] ?? current;
      for (let m = current; m >= first; m = shiftMonth(m, -1)) months.push(m);
      return {
        month,
        items: items.sort((a, b) => byName.compare(a.name, b.name)),
        totals: {
          share: total((s) => s.total),
          paid: hidden ? null : total((s) => s.frozen?.paid ?? 0n),
          remaining: hidden ? null : total(remainingOf),
          awaiting: total((s) => (stateOf(l, s) === 'ready' ? s.total : 0n)),
        },
        months,
      };
    });
  }

  /**
   * «بانتظار الموافقة» (A-13-02): every ended month not approved, the oldest first, then by name.
   * Seconds in a large clinic with months behind, so it waits its turn as a long report does.
   */
  waiting(who: Who): Promise<WaitingStatements> {
    return this.reads.asked(who.scope, true, async (tx) => {
      const l = await openLedger(tx, who, this.clock);
      const r = await readerOf(tx, who);
      const all = await waitingStatements(tx, l.scope.today);
      const behind = await settlements(tx, l, [...new Set(all.map((w) => w.memberId))]);
      const months = Map.groupBy(all, (w) => w.month);
      const items: StatementHead[] = [];
      for (const [month, waiting] of [...months].sort(([a], [b]) => (a < b ? -1 : 1))) {
        const members = waiting.map((w) => w.memberId);
        const heads = await headsOf(tx, l, r, await buildMonth(tx, l, month, members, behind));
        items.push(...heads.sort((a, b) => byName.compare(a.name, b.name)));
      }
      return { items };
    });
  }

  read(who: Who, memberId: string, month: string, query: StatementQuery): Promise<Statement> {
    return this.reads.asked(who.scope, false, async (tx) => {
      const l = await openLedger(tx, who, this.clock);
      return statementOf(
        tx,
        l,
        await readerOf(tx, who),
        await builtOf(tx, l, memberId, month),
        query,
      );
    });
  }

  approve(
    who: Who,
    memberId: string,
    month: string,
    body: ApproveStatementRequest,
    requestId: string,
  ): Promise<Statement> {
    const work = async (tx: Tx): Promise<Statement> => {
      await tx.execute(PLAIN);
      await lockDoctor(tx, who, memberId);
      const r = await readerOf(tx, who);
      const l = await openLedger(tx, who, this.clock);
      const [held] = await tx
        .select()
        .from(doctorStatement)
        .where(eq(doctorStatement.commandId, body.commandId));
      if (held) {
        const same =
          held.memberId === memberId && held.month === month && held.createdBy === who.scope.userId;
        if (!same) throw new ApiError(409, 'command_id_taken');
        return freshStatement(tx, l, r, memberId, month);
      }
      const built = await builtOf(tx, l, memberId, month);
      const fresh = () => statementOf(tx, l, r, built);
      if (!isOver(l, month)) throw new ApiError(409, 'month_open');
      if (built.frozen !== null || built.settled) {
        throw refusal('already_approved', { statement: await fresh() });
      }
      if (built.blockedBy !== null) {
        throw refusal('earlier_month_open', { month: built.blockedBy });
      }
      const unruled = rulesIn(l, built).length === 0 || built.lines.some((x) => x.ruleId === null);
      if (unruled && body.acceptNoRule !== true) throw new ApiError(409, 'no_rule');
      const { currency, minor } = body.expectTotal;
      if (currency !== l.scope.base || BigInt(minor) !== built.total) {
        throw refusal('total_changed', { statement: await fresh() });
      }
      const at = this.clock.now();
      const id = await freeze(tx, who, l, built, { commandId: body.commandId, at });
      await tx.insert(auditEvent).values({
        tenantId: who.scope.tenantId,
        actorId: who.scope.userId,
        targetId: id,
        event: 'commission.statement_approved',
        requestId,
        data: { memberId, month },
      });
      return freshStatement(tx, l, r, memberId, month);
    };
    return withinTime(() => this.tenants.run(who.scope, work));
  }

  live(who: Who, memberId: string, on: boolean, requestId: string): Promise<LiveStatement> {
    return this.tenants.run(who.scope, async (tx) => {
      if ((await doctorRows(tx, [memberId])).length === 0) throw new NotFoundException();
      // Nobody has the key by their role: off is no switch at all.
      await setMemberSwitch(
        tx,
        who.scope,
        { memberId, key: 'commissions.own_live', granted: on ? true : null },
        requestId,
      );
      return { memberId, liveForDoctor: on };
    });
  }

  mine(who: Who): Promise<MyStatements> {
    return this.reads.asked(who.scope, false, async (tx) => {
      const me = await memberOfUser(tx, who.scope.userId);
      if (me === null) return { items: [], live: null };
      const l = await openLedger(tx, who, this.clock);
      const months = (l.frozen.get(me) ?? []).map((f) => f.month).reverse();
      const items: MyStatements['items'] = [];
      for (const month of months) {
        const s = await builtOf(tx, l, me, month);
        items.push({
          month,
          state: stateOf(l, s),
          share: money(l.scope.base, s.total),
          paid: money(l.scope.base, s.frozen?.paid ?? 0n),
          remaining: money(l.scope.base, remainingOf(s)),
        });
      }
      const month = monthOf(l.scope.today);
      const shown = this.#live(who) && startOf(l, me) !== null;
      return {
        items,
        live: shown
          ? { month, share: money(l.scope.base, (await builtOf(tx, l, me, month)).total) }
          : null,
      };
    });
  }

  myMonth(who: Who, month: string, query: MyStatementQuery): Promise<Statement> {
    return this.reads.asked(who.scope, false, async (tx) => {
      const r = await readerOf(tx, who, 'own');
      if (r.me === null) throw new NotFoundException();
      const l = await openLedger(tx, who, this.clock);
      const s = await builtOf(tx, l, r.me, month);
      const open = month === monthOf(l.scope.today) && this.#live(who);
      if (s.frozen === null && !open) throw new NotFoundException();
      const paging: Paging = { cursor: query.cursor };
      return statementOf(tx, l, r, s, paging);
    });
  }

  #live({ permissions, principal }: Who): boolean {
    return permissions.holds(principal, 'commissions.own_live');
  }
}
