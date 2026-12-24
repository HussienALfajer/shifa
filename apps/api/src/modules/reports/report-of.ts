// One report and its rows, whichever it is: what the page asks for and what a file holds (slices
// A-12-02, A-12-03), with what depends on the reader beyond the report's own right: exporting it,
// and what was paid to the doctors beside the revenue and the expenses (A-12-01 gap 8).
import type { Money, Report, ReportRows } from '@shifa/contracts';
import { cashSession, doctorPayout, type Tx } from '@shifa/db';
import { and, eq, gte, lt } from 'drizzle-orm';
import { worthAt } from './convert.ts';
import { eventReport, isEventReport } from './event-reports.ts';
import { eventRows } from './event-rows.ts';
import { installmentRows, installments } from './installments.ts';
import { instantsOf } from './periods.ts';
import { receivableRows, receivables } from './receivables.ts';
import { money } from './report-parts.ts';
import type { ReportScope, Who } from './report-scope.ts';
import { sessionRows, sessionsReport } from './sessions-report.ts';

/** Paid to the doctors in the period, reversals taken off, each at the rate of its moment. */
async function paidToDoctors(tx: Tx, who: Who, s: ReportScope): Promise<Money | null> {
  const [first] = s.branches;
  const whole = s.branches.length === s.ofBranches && s.memberIds.length === 0;
  if (!first || !whole || (s.key !== 'revenue' && s.key !== 'expenses')) return null;
  if (who.principal.support !== undefined) return null;
  if (!who.permissions.holds(who.principal, 'commissions.view')) return null;
  const { lo, hi } = instantsOf(s.period.now, s.timeZone);
  const rows = await tx
    .select({
      at: doctorPayout.createdAt,
      base: doctorPayout.baseEquivalentMinor,
      branchId: cashSession.branchId,
    })
    .from(doctorPayout)
    .leftJoin(cashSession, eq(cashSession.id, doctorPayout.sessionId))
    .where(and(gte(doctorPayout.createdAt, lo), lt(doctorPayout.createdAt, hi)));
  const sum = rows.reduce((n, r) => {
    const of = { branchId: r.branchId ?? first.id, currency: s.base, own: r.base, at: r.at };
    return n + (worthAt(s, of) ?? 0n);
  }, 0n);
  return money(s.currency, sum);
}

const mayExport = ({ permissions, principal }: Who): boolean =>
  principal.support === undefined && permissions.holds(principal, 'reports.export');

/** The report of the scope `s`. */
export async function reportOf(tx: Tx, who: Who, s: ReportScope): Promise<Report> {
  const report = isEventReport(s.key)
    ? await eventReport(tx, s, s.key)
    : s.key === 'receivables'
      ? await receivables(tx, who, s)
      : s.key === 'installments'
        ? await installments(tx, who, s)
        : await sessionsReport(tx, s);
  return {
    ...report,
    doctorPayouts: await paidToDoctors(tx, who, s),
    allowed: [...(mayExport(who) ? (['export'] as const) : []), ...report.allowed],
  };
}

export function rowsOf(
  tx: Tx,
  who: Who,
  s: ReportScope,
  asked: { rowsKey: string; cursor?: string | undefined },
): Promise<ReportRows> {
  if (isEventReport(s.key)) return eventRows(tx, who, s, asked);
  if (s.key === 'receivables') return receivableRows(tx, who, s, asked);
  return s.key === 'installments'
    ? installmentRows(tx, who, s, asked)
    : sessionRows(tx, who, s, asked);
}
