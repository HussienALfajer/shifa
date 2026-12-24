// «التقارير» (spec A-12 criteria 43, 44, 55; slice A-12-02): a card for each report the reader may
// open with its main figure of the month, and what needs attention, each by its report's own right.
// A reader who may not see the clinic's totals gets their cards without a figure.
import type {
  ReportAttention,
  ReportCard,
  ReportKey,
  ReportsHome,
  ReportsHomeQuery,
} from '@shifa/contracts';
import { cashSession, type Tx } from '@shifa/db';
import { and, count, eq, inArray, sql } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { unbookedFollowUps } from '../clinical/index.ts';
import { addDays, DEFAULT_TIME_ZONE, todayIn } from '../scheduling/index.ts';
import { overdueParts } from './debts.ts';
import { eventCard, isEventReport } from './event-reports.ts';
import { memberSql } from './events.ts';
import { installments } from './installments.ts';
import { homeMonth, monthOf, monthSpan } from './periods.ts';
import { receivables } from './receivables.ts';
import { money } from './report-parts.ts';
import {
  type ClinicFacts,
  idList,
  type ReportScope,
  RIGHT_OF,
  readable,
  reportScope,
  type Who,
} from './report-scope.ts';
import { sessionsReport } from './sessions-report.ts';
import { waitingMonths } from './statement-build.ts';

const KEYS = Object.keys(RIGHT_OF) as ReportKey[];
/** The unbooked follow-ups worth a call now: as A-09's list, 3 days ahead to 14 behind. */
const AHEAD_DAYS = 3;
const BEHIND_DAYS = 14;

async function cardOf(tx: Tx, who: Who, s: ReportScope): Promise<ReportCard> {
  const { key } = s;
  if (isEventReport(key)) return { key, ...(await eventCard(tx, s, key)) };
  if (!s.totals) return { key, figure: null, series: [] };
  const report =
    key === 'sessions'
      ? await sessionsReport(tx, s)
      : key === 'receivables'
        ? await receivables(tx, who, s)
        : await installments(tx, who, s);
  return { key, figure: report.figures[0] ?? null, series: [] };
}

async function overdue(tx: Tx, s: ReportScope): Promise<ReportAttention> {
  const parts = await overdueParts(tx, s);
  const sum = parts.reduce((n, p) => n + (p.worth.left ?? 0n), 0n);
  return {
    key: 'overdue',
    count: parts.length,
    amount: s.totals ? money(s.currency, sum) : null,
    report: 'installments',
  };
}

/** Drawers whose difference waits for a decision, whenever they were counted. */
async function differences(tx: Tx, s: ReportScope): Promise<ReportAttention> {
  const [row] = await tx
    .select({ n: count() })
    .from(cashSession)
    .where(
      and(
        eq(cashSession.state, 'awaiting_approval'),
        inArray(
          cashSession.branchId,
          s.branches.map((b) => b.id),
        ),
      ),
    );
  return { key: 'session_difference', count: row?.n ?? 0, amount: null, report: 'sessions' };
}

async function unbooked(tx: Tx, s: ReportScope): Promise<ReportAttention> {
  const branches = JSON.stringify(s.branches.map((b) => ({ branch: b.id, own: b.own })));
  const { rows } = await tx.execute<{ n: number }>(sql`
    with s as (select * from jsonb_to_recordset(${branches}::jsonb) as x(branch uuid, own uuid))
    select count(*)::int as n from ${unbookedFollowUps()} u join s on s.branch = u.branch_id
    where (s.own is null or u.member_id = s.own) and ${memberSql(s, sql`u.member_id`)}
      and u.due_on between ${addDays(s.today, -BEHIND_DAYS)}::date
        and ${addDays(s.today, AHEAD_DAYS)}::date`);
  return { key: 'unbooked', count: rows[0]?.n ?? 0, amount: null, report: 'follow_ups' };
}

const ATTENTION: Partial<Record<ReportKey, (tx: Tx, s: ReportScope) => Promise<ReportAttention>>> =
  { installments: overdue, sessions: differences, follow_ups: unbooked };

export async function reportsHome(
  tx: Tx,
  who: Who,
  facts: ClinicFacts,
  query: ReportsHomeQuery,
  clock: Clock,
): Promise<ReportsHome> {
  const asked = idList(query.branchIds);
  const zone =
    facts.branches.find((b) => asked.length === 0 || asked.includes(b.id))?.timeZone ??
    DEFAULT_TIME_ZONE;
  const today = todayIn(zone, clock);
  const month = query.month ?? homeMonth(today);
  // The current month up to today; another one whole.
  const period =
    month === monthOf(today)
      ? { period: 'month' as const }
      : { period: 'custom' as const, ...monthSpan(month) };
  const cards: ReportCard[] = [];
  const attention: ReportAttention[] = [];
  for (const key of KEYS) {
    if (readable(who, facts, key, asked).length === 0) continue;
    const s = reportScope(who, facts, key, { ...period, branchIds: query.branchIds }, clock);
    cards.push(await cardOf(tx, who, s));
    const item = await ATTENTION[key]?.(tx, s);
    if (item && item.count > 0) attention.push(item);
  }
  let statements: ReportsHome['statements'] = null;
  if (who.permissions.holds(who.principal, 'commissions.view')) {
    statements = { waiting: await waitingMonths(tx, todayIn(DEFAULT_TIME_ZONE, clock)) };
    if (statements.waiting > 0) {
      attention.push({
        key: 'unapproved',
        count: statements.waiting,
        amount: null,
        report: null,
      });
    }
  }
  return {
    month,
    currency: facts.currency,
    cards,
    statements,
    attention,
    generatedAt: clock.now().toISOString(),
    timeZone: zone,
  };
}
