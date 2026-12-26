// «إغلاقات الصناديق» (spec A-12 criterion 15; slice A-12-02): the drawers counted in the period, one
// line per session and currency with what was expected, counted, the difference, who approved it and
// how many offline movements came after the count. The members chosen are the cashiers.
import type { Report, ReportGroup, ReportPoint, ReportRows } from '@shifa/contracts';
import { cashMovement, cashSession, cashSessionCurrency, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { and, count, eq, gte, inArray, isNotNull, lt, or } from 'drizzle-orm';
import { afterCount, memberNames, userNames } from '../billing/index.ts';
import { todayIn } from '../scheduling/index.ts';
import { worthAt } from './convert.ts';
import { branchNames } from './names.ts';
import { bucketsOf, instantsOf, monthOf } from './periods.ts';
import { addTo, cellOf, column, figureOf, frameOf, money, ownOf } from './report-parts.ts';
import type { ReportScope, Who } from './report-scope.ts';
import {
  amountCell,
  pageOfList,
  readableLinks,
  rowsAnswer,
  rowsKeyOf,
  textCell,
} from './row-parts.ts';

interface Counted {
  key: string;
  sessionId: string;
  branchId: string;
  memberId: string;
  approvedBy: string | null;
  at: Date;
  day: string;
  currency: Currency;
  expected: bigint;
  counted: bigint;
  difference: bigint;
  /** The difference in the reporting currency at the count. */
  worth: bigint | null;
}

async function countedIn(tx: Tx, s: ReportScope, when: 'now' | 'before'): Promise<Counted[]> {
  const spans = s.branches.map((b) => {
    const { lo, hi } = instantsOf(s.period[when], b.timeZone);
    return and(
      eq(cashSession.branchId, b.id),
      gte(cashSession.countedAt, lo),
      lt(cashSession.countedAt, hi),
    );
  });
  const rows = await tx
    .select({ session: cashSession, line: cashSessionCurrency })
    .from(cashSession)
    .innerJoin(cashSessionCurrency, eq(cashSessionCurrency.sessionId, cashSession.id))
    .where(
      and(
        or(...spans),
        isNotNull(cashSessionCurrency.differenceMinor),
        s.memberIds.length === 0 ? undefined : inArray(cashSession.memberId, s.memberIds),
      ),
    )
    .orderBy(cashSession.countedAt, cashSession.id, cashSessionCurrency.currency);
  const zones = new Map(s.branches.map((b) => [b.id, b.timeZone]));
  return rows.flatMap(({ session, line }): Counted[] => {
    const at = session.countedAt;
    if (!at) return [];
    const { branchId } = session;
    const difference = line.differenceMinor ?? 0n;
    return [
      {
        key: `${session.id}:${line.currency}`,
        sessionId: session.id,
        branchId,
        memberId: session.memberId,
        approvedBy: session.approvedBy,
        at,
        day: todayIn(zones.get(branchId) ?? s.timeZone, { now: () => at }),
        currency: line.currency,
        expected: line.expectedMinor ?? 0n,
        counted: line.countedMinor ?? 0n,
        difference,
        worth: worthAt(s, { branchId, currency: line.currency, own: difference, at }),
      },
    ];
  });
}

const sessionsIn = (rows: readonly Counted[]): number => new Set(rows.map((r) => r.sessionId)).size;

/** What was missing (positive) and what was over, per line: they never cancel out. */
const SIDES = {
  short: (r: Counted) => (r.difference < 0n ? -1n : 0n),
  over: (r: Counted) => (r.difference > 0n ? 1n : 0n),
} as const;
type Side = keyof typeof SIDES;
const isSide = (kind: string): kind is Side => kind in SIDES;

function sideFigure(
  s: ReportScope,
  side: Side,
  now: readonly Counted[],
  before: readonly Counted[],
) {
  const own = new Map<Currency, bigint>();
  for (const r of now) addTo(own, r.currency, r.difference * SIDES[side](r));
  const sum = (rows: readonly Counted[]) =>
    rows.reduce((n, r) => n + (r.worth ?? 0n) * SIDES[side](r), 0n);
  return figureOf(s, {
    key: side,
    type: 'money',
    value: sum(now),
    previous: sum(before),
    own: ownOf(own),
  });
}

function seriesOf(s: ReportScope, rows: readonly Counted[]): ReportPoint[] {
  const points = new Map<string, bigint>();
  for (const r of rows) {
    const bucket = s.period.bucket === 'day' ? r.day : `${monthOf(r.day)}-01`;
    for (const side of ['short', 'over'] as const) {
      addTo(points, `${side}:${bucket}`, (r.worth ?? 0n) * SIDES[side](r));
    }
  }
  return bucketsOf(s.period).map((day) => ({
    day,
    values: (['short', 'over'] as const).map((side) =>
      cellOf(s, 'money', points.get(`${side}:${day}`) ?? 0n),
    ),
  }));
}

/** Offline movements that came after each session's count, by session and currency. */
async function lateMovements(tx: Tx, ids: readonly string[]): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: cashMovement.sessionId, currency: cashMovement.currency, n: count() })
    .from(cashMovement)
    .innerJoin(cashSession, eq(cashSession.id, cashMovement.sessionId))
    .where(and(inArray(cashMovement.sessionId, [...new Set(ids)]), afterCount()))
    .groupBy(cashMovement.sessionId, cashMovement.currency);
  return new Map(rows.map((r) => [`${r.id}:${r.currency}`, r.n]));
}

export async function sessionsReport(tx: Tx, s: ReportScope): Promise<Report> {
  const now = await countedIn(tx, s, 'now');
  const before = await countedIn(tx, s, 'before');
  const shown = now.slice(0, s.limits.groups);
  const late = await lateMovements(
    tx,
    shown.map((r) => r.sessionId),
  );
  const cashiers = await memberNames(
    tx,
    shown.map((r) => r.memberId),
  );
  const approvers = await userNames(
    tx,
    shown.map((r) => r.approvedBy),
  );
  const branches = branchNames(s);
  const missed = now.filter((r) => r.worth === null && r.difference !== 0n);
  return {
    ...frameOf(s),
    figures: [
      figureOf(s, {
        key: 'sessions',
        type: 'count',
        value: BigInt(sessionsIn(now)),
        previous: BigInt(sessionsIn(before)),
      }),
      sideFigure(s, 'short', now, before),
      sideFigure(s, 'over', now, before),
    ],
    seriesKeys: ['short', 'over'],
    series: seriesOf(s, now),
    columns: [
      column('countedOn', 'date'),
      column('branch', 'text'),
      column('expected', 'money'),
      column('counted', 'money'),
      column('difference', 'money', true),
      column('approver', 'text'),
      column('lateMovements', 'count'),
    ],
    rowCount: now.length,
    groups: shown.map(
      (r): ReportGroup => ({
        key: r.key,
        label: cashiers.get(r.memberId) ?? null,
        values: [
          { date: r.day },
          textCell(branches.get(r.branchId)),
          { money: money(r.currency, r.expected) },
          { money: money(r.currency, r.counted) },
          { money: money(r.currency, r.difference) },
          textCell(r.approvedBy && approvers.get(r.approvedBy)),
          { count: late.get(r.key) ?? 0 },
        ],
        rowsKey: `difference:${r.key}`,
        installment: null,
      }),
    ),
    unconverted: (['short', 'over'] as const).flatMap((figure) =>
      (['SYP', 'TRY', 'USD'] as const).flatMap((currency) => {
        const mine = missed.filter((r) => r.currency === currency && SIDES[figure](r) !== 0n);
        if (mine.length === 0) return [];
        const minor = mine.reduce((n, r) => n + r.difference * SIDES[figure](r), 0n);
        return [{ figure, amount: money(currency, minor), count: mine.length }];
      }),
    ),
  };
}

export async function sessionRows(
  tx: Tx,
  who: Who,
  s: ReportScope,
  asked: { rowsKey: string; cursor?: string | undefined },
): Promise<ReportRows> {
  const { kind, group } = rowsKeyOf(asked.rowsKey, ['sessions', 'short', 'over', 'difference']);
  const all = (await countedIn(tx, s, 'now')).filter((r) => group === undefined || r.key === group);
  const sign = isSide(kind) ? SIDES[kind] : () => 1n;
  // The number of sessions opens one line for each; the others one for each currency.
  const mine =
    kind === 'sessions'
      ? // Lines of one session follow each other.
        all.filter((r, i) => all[i - 1]?.sessionId !== r.sessionId)
      : all.filter((r) => sign(r) !== 0n);
  const page = pageOfList(
    s,
    mine.map((r) => ({
      ...r,
      // A cursor is written in small letters.
      id: r.key.toLowerCase(),
      value: r.worth === null ? null : r.worth * sign(r),
    })),
    asked.cursor,
  );
  const cashiers = await memberNames(
    tx,
    page.items.map((r) => r.memberId),
  );
  const branches = branchNames(s);
  const links = await readableLinks(
    tx,
    who,
    page.items.map((r) => ({
      branchId: r.branchId,
      patientId: null,
      link: { kind: 'session', id: r.sessionId },
    })),
  );
  const counted = kind === 'sessions';
  return rowsAnswer(
    page,
    [
      column('cashier', 'text'),
      column('branch', 'text'),
      ...(counted ? [] : [column('difference', 'money')]),
    ],
    page.items.map((r, i) => ({
      id: r.id,
      at: r.at.toISOString(),
      cells: [
        textCell(cashiers.get(r.memberId)),
        textCell(branches.get(r.branchId)),
        ...(counted ? [] : [amountCell(s, r.value)]),
      ],
      own: counted ? null : money(r.currency, r.difference * sign(r)),
      link: links[i] ?? null,
      installment: null,
    })),
    counted ? cellOf(s, 'count', BigInt(page.count)) : amountCell(s, page.sum),
  );
}
