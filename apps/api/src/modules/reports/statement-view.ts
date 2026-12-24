// A statement as its reader sees it (spec A-12 criteria 16–22, 48–50, 58; screen contract «كشوف
// الأطباء», «كشفي»; slice A-12-03): the head of the list, and the whole of one with its lines.
// * `staff`: everything, with what the reader may do next;
// * `support`: no payout, so the state stops at `approved` and nothing may be done;
// * `own`: the doctor's own, without the checks; nothing may be done.
// Names travel in answers only; a chart the reader may not see has none.
import type {
  CommissionRule,
  Payout,
  Statement,
  StatementAction,
  StatementChecks,
  StatementHead,
  StatementState,
} from '@shifa/contracts';
import { STATEMENT_LIMITS } from '@shifa/contracts';
import {
  cashSession,
  doctorPayout,
  doctorStatementLine,
  invoiceLine,
  permissionOverride,
  type Tx,
} from '@shifa/db';
import type { Currency } from '@shifa/money';
import { and, asc, eq, gte, inArray, isNotNull, lte, ne } from 'drizzle-orm';
import { memberNames, type RuleRow, ruleWire, userNames } from '../billing/index.ts';
import { sumsOf } from './events.ts';
import { patientNames } from './names.ts';
import { monthOf, monthSpan } from './periods.ts';
import { money } from './report-parts.ts';
import type { Who } from './report-scope.ts';
import { revenueEvents } from './revenue-events.ts';
import type { BuiltLine, BuiltStatement, Ledger } from './statement-build.ts';
import { type LineFacts, lineFacts } from './statement-reads.ts';

export type Reading = 'staff' | 'support' | 'own';

/** Whose statement the reader's own membership is, for «nobody pays themselves». */
export interface Reader {
  who: Who;
  as: Reading;
  me: string | null;
}

/** What is left to pay in the base currency: nothing before approval or for a negative total. */
export const remainingOf = ({ frozen, total }: BuiltStatement): bigint =>
  frozen === null || total <= 0n ? 0n : total - frozen.paid - frozen.fraction;

export const versionOf = ({ frozen }: BuiltStatement): number =>
  frozen === null ? 0 : 1 + frozen.payouts;

/** The month is over for the clinic. */
export const isOver = (l: Ledger, month: string): boolean => month < monthOf(l.scope.today);

export function stateOf(l: Ledger, s: BuiltStatement): StatementState {
  if (s.settled) return 'paid';
  if (s.frozen === null) return isOver(l, s.month) ? 'ready' : 'open';
  if (s.total < 0n) return 'carried';
  if (remainingOf(s) === 0n) return 'paid';
  return s.frozen.payouts > 0 && s.frozen.paid !== 0n ? 'partly_paid' : 'approved';
}

/** The rules in force in the month, in order; an approved month keeps those it was approved with. */
export function rulesIn(l: Ledger, s: BuiltStatement): RuleRow[] {
  const { from, to } = monthSpan(s.month);
  const known = (l.rules.get(s.memberId) ?? [])
    .filter((r) => r.effectiveFrom <= to && (!s.frozen || r.createdAt <= s.frozen.createdAt))
    .sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? -1 : 1));
  const first = known.findLastIndex((r) => r.effectiveFrom <= from);
  return known.slice(Math.max(0, first));
}

const mayPay = ({ who, me }: Reader, memberId: string): boolean =>
  who.permissions.holds(who.principal, 'commissions.pay') &&
  (me !== memberId || who.permissions.holds(who.principal, 'commissions.approve'));

/** 403 `own_statement` is for one who may pay others but not themselves. */
export const isOwnUnpaid = (r: Reader, memberId: string): boolean =>
  r.me === memberId && !r.who.permissions.holds(r.who.principal, 'commissions.approve');

function allowedOf(l: Ledger, r: Reader, s: BuiltStatement): StatementAction[] {
  if (r.as !== 'staff') return [];
  const approver = r.who.permissions.holds(r.who.principal, 'commissions.approve');
  const pays = mayPay(r, s.memberId);
  const waits = stateOf(l, s) === 'ready' && s.blockedBy === null;
  return [
    ...(approver && waits ? (['approve'] as const) : []),
    ...(pays && remainingOf(s) > 0n ? (['pay'] as const) : []),
    ...(pays && s.frozen !== null && s.frozen.paid !== 0n ? (['reverse'] as const) : []),
    ...(approver && l.doctors.some((d) => d.memberId === s.memberId)
      ? (['show_live'] as const)
      : []),
  ];
}

/** The heads of `built`, by their order. */
export async function headsOf(
  tx: Tx,
  l: Ledger,
  r: Reader,
  built: readonly BuiltStatement[],
): Promise<StatementHead[]> {
  const base = l.scope.base;
  const names = await memberNames(
    tx,
    built.map((s) => s.memberId),
  );
  const rules = new Map(built.map((s) => [s, rulesIn(l, s).at(-1) ?? null]));
  const authors = await userNames(
    tx,
    [...rules.values()].map((x) => x?.createdBy ?? null),
  );
  return built.map((s) => {
    const rule = rules.get(s) ?? null;
    const state = stateOf(l, s);
    const hidden = r.as === 'support';
    return {
      memberId: s.memberId,
      name: names.get(s.memberId) ?? '',
      active: l.doctors.some((d) => d.memberId === s.memberId),
      month: s.month,
      state: hidden && s.frozen && s.total >= 0n ? 'approved' : state,
      rule: rule ? ruleWire(rule, authors) : null,
      collected: money(base, s.collected),
      share: money(base, s.total),
      paid: hidden ? null : money(base, s.frozen?.paid ?? 0n),
      remaining: hidden ? null : money(base, remainingOf(s)),
      blockedBy: s.blockedBy,
      // It counts the payments, which a support session does not see.
      version: hidden ? Math.min(versionOf(s), 1) : versionOf(s),
      allowed: allowedOf(l, r, s),
    };
  });
}

/** The lines of an approved month, as they were frozen. */
async function frozenLines(tx: Tx, statementId: string): Promise<BuiltLine[]> {
  const rows = await tx
    .select()
    .from(doctorStatementLine)
    .where(eq(doctorStatementLine.statementId, statementId))
    .orderBy(asc(doctorStatementLine.position));
  return rows.map((r) => ({
    kind: r.kind,
    cause: r.cause,
    month: r.month,
    allocationId: r.allocationId,
    receiptId: r.receiptId,
    lineId: r.invoiceLineId,
    day: r.dayOn,
    own: r.ownMinor,
    currency: r.ownCurrency,
    collected: r.collectedMinor,
    lab: r.labMinor,
    share: r.shareMinor,
    ruleId: r.ruleId,
    labCost: r.labCostMinor,
  }));
}

async function payoutsOf(tx: Tx, statementId: string, base: Currency): Promise<Payout[]> {
  const rows = await tx
    .select()
    .from(doctorPayout)
    .where(eq(doctorPayout.statementId, statementId))
    .orderBy(asc(doctorPayout.createdAt), asc(doctorPayout.id));
  const names = await userNames(
    tx,
    rows.map((r) => r.createdBy),
  );
  const undone = new Map(rows.flatMap((r) => (r.reversesId ? [[r.reversesId, r.id]] : [])));
  return rows.map((r) => ({
    id: r.id,
    at: r.createdAt.toISOString(),
    byName: names.get(r.createdBy) ?? null,
    source: r.source,
    sessionId: r.sessionId,
    amount: money(r.currency, r.amountMinor),
    rate: r.rate,
    baseEquivalent: money(base, r.baseEquivalentMinor),
    fraction: money(base, r.fractionMinor),
    note: r.note,
    reverses: r.reversesId,
    reversedBy: undone.get(r.id) ?? null,
  }));
}

async function openSessions(tx: Tx, month: string): Promise<StatementChecks['openSessions']> {
  const { from, to } = monthSpan(month);
  const rows = await tx
    .select({
      id: cashSession.id,
      memberId: cashSession.memberId,
      branchDay: cashSession.branchDay,
    })
    .from(cashSession)
    .where(
      and(
        gte(cashSession.branchDay, from),
        lte(cashSession.branchDay, to),
        ne(cashSession.state, 'closed'),
      ),
    )
    .orderBy(asc(cashSession.branchDay), asc(cashSession.id));
  const names = await memberNames(
    tx,
    rows.map((r) => r.memberId),
  );
  return rows.map((r) => ({
    sessionId: r.id,
    memberName: names.get(r.memberId) ?? null,
    branchDay: r.branchDay,
  }));
}

/** Lines whose rule deducts a lab cost, without one, of a service that has one elsewhere. */
async function missingLabCost(
  tx: Tx,
  l: Ledger,
  s: BuiltStatement,
  facts: ReadonlyMap<string, LineFacts>,
): Promise<StatementChecks['missingLabCost']> {
  const deducts = new Set(
    (l.rules.get(s.memberId) ?? []).filter((r) => r.labMode !== 'off').map((r) => r.id),
  );
  const without = new Map(
    s.lines
      .filter((x) => x.labCost === null && x.ruleId !== null && deducts.has(x.ruleId))
      .map((x) => [x.lineId, x]),
  );
  const services = [...without.keys()].flatMap((id) => facts.get(id)?.serviceId ?? []);
  if (services.length === 0) return [];
  const costly = await tx
    .selectDistinct({ id: invoiceLine.serviceId })
    .from(invoiceLine)
    .where(
      and(
        inArray(invoiceLine.serviceId, [...new Set(services)]),
        isNotNull(invoiceLine.labCostMinor),
      ),
    );
  const known = new Set(costly.map((c) => c.id));
  return [...without].flatMap(([id, x]) => {
    const line = facts.get(id);
    if (!line || !known.has(line.serviceId)) return [];
    return [{ invoiceId: line.invoiceId, service: line.service, on: x.day }];
  });
}

/** What the revenue report says the doctor collected in the month. */
async function reportSays(tx: Tx, l: Ledger, s: BuiltStatement): Promise<bigint> {
  const span = monthSpan(s.month);
  const scope = {
    ...l.scope,
    memberIds: [s.memberId],
    period: { kind: 'custom' as const, now: span, before: span, bucket: 'month' as const },
  };
  const sums = await sumsOf(tx, scope, revenueEvents(scope), null);
  return sums.reduce((n, x) => (x.now && x.kind === 'collected' ? n + x.value : n), 0n);
}

/** Whether the doctor `memberId` is shown the open month. */
export async function liveFor(tx: Tx, memberId: string): Promise<boolean> {
  const [row] = await tx
    .select({ granted: permissionOverride.granted })
    .from(permissionOverride)
    .where(
      and(
        eq(permissionOverride.membershipId, memberId),
        eq(permissionOverride.key, 'commissions.own_live'),
      ),
    );
  return row?.granted === true;
}

export interface Paging {
  cursor?: string | undefined;
  all?: boolean | undefined;
}

export async function statementOf(
  tx: Tx,
  l: Ledger,
  r: Reader,
  built: BuiltStatement,
  { cursor, all }: Paging = {},
): Promise<Statement> {
  const base = l.scope.base;
  const { frozen } = built;
  const [head] = await headsOf(tx, l, r, [built]);
  if (!head) throw new Error('statement without a head');
  const kept = frozen ? await frozenLines(tx, frozen.id) : [...built.lines, ...built.adjustments];
  const lines = kept.filter((x) => x.kind === 'line');
  const adjustments = kept.filter((x) => x.kind === 'adjustment');
  const from = all ? 0 : Number(cursor ?? '0');
  const page = all ? lines : lines.slice(from, from + STATEMENT_LIMITS.linesPage);
  const checked = r.as !== 'own' && frozen === null && !built.settled;
  const shown = [...(checked ? lines : page), ...adjustments];
  const facts = await lineFacts(tx, [...new Set(shown.map((x) => x.lineId))]);
  const { names } = await patientNames(
    tx,
    r.who,
    [...page, ...adjustments].map((x) => facts.get(x.lineId)?.patientId ?? null),
  );
  const rules = rulesIn(l, built);
  const pctOf = new Map((l.rules.get(built.memberId) ?? []).map((x) => [x.id, x]));
  const authors = await userNames(tx, [
    ...rules.map((x) => x.createdBy),
    frozen?.createdBy ?? null,
  ]);
  const wire = (x: RuleRow): CommissionRule => ruleWire(x, authors);
  const [only] = rules;
  const single =
    only !== undefined && rules.length === 1 && lines.every((x) => x.ruleId === only.id);
  const about = (x: BuiltLine) => {
    const line = facts.get(x.lineId);
    if (!line) throw new Error('statement line without its invoice line');
    return {
      invoiceId: line.invoiceId,
      patientName: names.get(line.patientId) ?? null,
      service: line.service,
      on: x.day,
    };
  };
  const next = from + page.length;
  return {
    ...head,
    ladder: {
      collected: money(base, built.collected),
      labCost: money(base, built.lab),
      afterLab: money(base, built.collected - built.lab),
      pct: single ? wire(only).pct : null,
      own: money(base, built.share),
      adjustments: money(base, built.adjusted),
      carriedIn: money(base, built.carriedIn),
      total: money(base, built.total),
      carriedOut: money(base, built.total < 0n ? built.total : 0n),
    },
    rules: rules.map(wire),
    lines: page.map((x) => {
      const rule = x.ruleId === null ? undefined : pctOf.get(x.ruleId);
      return {
        ...about(x),
        receiptId: x.receiptId,
        collected: money(base, x.collected),
        labCost: money(base, x.lab),
        pct: rule ? wire(rule).pct : null,
        share: money(base, x.share),
        own: money(x.currency, x.own),
      };
    }),
    lineCount: lines.length,
    nextCursor: next < lines.length ? String(next) : null,
    adjustments: adjustments.map((x) => {
      if (x.cause === null) throw new Error('adjustment without a cause');
      return {
        ...about(x),
        month: x.month,
        causeKey: x.cause,
        amount: money(base, x.share),
      };
    }),
    payouts: r.as === 'support' ? null : frozen ? await payoutsOf(tx, frozen.id, base) : [],
    checks: checked
      ? {
          openSessions: await openSessions(tx, built.month),
          missingLabCost: await missingLabCost(tx, l, built, facts),
          matchesReport: built.reported === (await reportSays(tx, l, built)),
        }
      : null,
    approval: frozen
      ? {
          byName: authors.get(frozen.createdBy) ?? null,
          at: frozen.createdAt.toISOString(),
        }
      : null,
    liveForDoctor: await liveFor(tx, built.memberId),
  };
}
