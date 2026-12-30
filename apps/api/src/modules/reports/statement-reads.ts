// What a doctor's statement is worked out from (spec A-12 criteria 16, 18, 45, 48; slice A-12-03):
// * `collectedRows`: each allocation on the doctors' lines with its worth in the base currency, as
//   the revenue report counts it (`collectedCtes`), so the two always agree;
// * `monthsOf`: the months in which something was collected or given back for each doctor, and
//   whether an approved statement holds all of it;
// * `historyOf`: all that was allocated to some lines, to know what a refund gave back;
// * `lineFacts`: each line's net, lab cost, invoice, patient and service;
// * `labSources`: collections already settled with a lab cost that has changed since.
// The tenant is row security's; no name but the service's own leaves here.
import {
  billingCommand,
  branch,
  commissionRule,
  doctorPayout,
  doctorStatement,
  doctorStatementLine,
  invoice,
  invoiceLine,
  invoiceReduction,
  paymentAllocation,
  receipt,
  type Tx,
} from '@shifa/db';
import type { Currency } from '@shifa/money';
import { asc, eq, inArray, type SQL, sql } from 'drizzle-orm';
import { netOfLines } from '../billing/index.ts';
import { frame, idsSql } from './events.ts';
import type { DaySpan } from './periods.ts';
import type { ReportScope } from './report-scope.ts';
import { collectedCtes } from './revenue-events.ts';
import type { Allocated } from './statement-math.ts';

type Raw = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === 'string' ? v : '');
const big = (v: unknown): bigint => BigInt(text(v).split('.')[0] ?? '0');

export interface CollectedRow {
  memberId: string;
  /** The branch's day. */
  day: string;
  us: string;
  allocationId: string;
  receiptId: string;
  invoiceId: string;
  lineId: string;
  currency: Currency;
  /** Negative when given back. */
  own: bigint;
  /** In the base currency. */
  base: bigint;
  /** Moved between the lines of its invoice by a reduction (B-02-07). */
  moved: boolean;
}

/** What was collected for `memberIds` in `span`, oldest first; `left`: in no statement yet. */
export async function collectedRows(
  tx: Tx,
  scope: ReportScope,
  memberIds: readonly string[],
  span: DaySpan,
  { left = false }: { left?: boolean } = {},
): Promise<CollectedRow[]> {
  if (memberIds.length === 0) return [];
  // The period before is the same one: nothing else is read for it.
  const s: ReportScope = {
    ...scope,
    memberIds: [],
    period: { kind: 'custom', now: span, before: span, bucket: 'day' },
  };
  const only = left
    ? sql`and not exists (select 1 from ${doctorStatementLine} f
        where f.allocation_id = x.allocation_id)`
    : sql``;
  const { rows } = await tx.execute<Raw>(sql`
    with ${frame(s)}, ${collectedCtes(s)}
    select x.doctor_member_id::text as member, x.day::text as day,
      (extract(epoch from x.at) * 1000000)::bigint::text as us, x.allocation_id::text as allocation,
      x.doc_id::text as receipt, x.invoice_id::text as invoice, x.invoice_line_id::text as line,
      x.cur, x.own::text as own, coalesce(x.base, 0)::text as base, x.is_pair
    from priced x
    where x.p = 'now' and x.doctor_member_id = any(${idsSql(memberIds)}) ${only}
    order by x.at, x.allocation_id`);
  return rows.map((r) => ({
    memberId: text(r['member']),
    day: text(r['day']),
    us: text(r['us']),
    allocationId: text(r['allocation']),
    receiptId: text(r['receipt']),
    invoiceId: text(r['invoice']),
    lineId: text(r['line']),
    currency: text(r['cur']) as Currency,
    own: big(r['own']),
    base: big(r['base']),
    moved: r['is_pair'] === true,
  }));
}

/**
 * Allocations of issued invoices each at the moment it counts, as revenue-events.ts dates them: a
 * deposit at the issue, a receipt taken offline when the desk took it, and what a reduction moved
 * between lines when it was written, taken from the receipt it came with.
 */
const allocations = (where: SQL): SQL => sql`
  select pa.id, pa.invoice_line_id, pa.receipt_id,
    case when k.id is null then r.refunds_receipt_id else pa.receipt_id end as refunds_receipt_id,
    coalesce(pa.doctor_member_id, l.doctor_member_id) as doctor_member_id,
    pa.amount_minor, m.at, (m.at at time zone b.time_zone)::date as day
  from ${paymentAllocation} pa
  join ${receipt} r on r.id = pa.receipt_id
  join ${invoice} i on i.id = pa.invoice_id and i.issued_at is not null
  join ${invoiceLine} l on l.id = pa.invoice_line_id
  left join ${invoiceReduction} k on k.id = pa.reduction_id
  cross join lateral (select k.id is null and r.kind in ('deposit', 'refund') and (i.issued_at > r.created_at
    or (i.issued_at = r.created_at and r.kind = 'deposit')) as held) h
  cross join lateral (select
    case when h.held or k.id is not null then i.branch_id else r.branch_id end as branch_id,
    case when k.id is not null then k.created_at when h.held then i.issued_at when r.offline then least(r.created_at,
      (select c.device_time from ${billingCommand} c where c.id = r.command_id))
      else r.created_at end as at) m
  join ${branch} b on b.id = m.branch_id
  where not (h.held and r.kind = 'refund') and ${where}`;

export interface ActiveMonth {
  month: string;
  /** Some of it is in no statement. */
  left: boolean;
}

/**
 * The months of each doctor of the clinic with something collected or given back, in order; `left`:
 * only what is in no statement yet, so what was approved over the years is not read again.
 */
export async function monthsOf(
  tx: Tx,
  { left = false }: { left?: boolean } = {},
): Promise<Map<string, ActiveMonth[]>> {
  const which = left
    ? sql`not exists (select 1 from ${doctorStatementLine} f where f.allocation_id = pa.id)`
    : sql`true`;
  const { rows } = await tx.execute<Raw>(sql`
    with a as (${allocations(which)})
    select a.doctor_member_id::text as member, to_char(a.day, 'YYYY-MM') as month,
      bool_or(f.allocation_id is null) as left_out
    from a left join (select distinct allocation_id from ${doctorStatementLine}) f
      on f.allocation_id = a.id
    group by 1, 2 order by 2`);
  const out = new Map<string, ActiveMonth[]>();
  for (const r of rows) {
    const member = text(r['member']);
    const mine = out.get(member) ?? [];
    mine.push({ month: text(r['month']), left: r['left_out'] === true });
    out.set(member, mine);
  }
  return out;
}

/** Everything allocated to `lineIds`, in the order it happened. */
export async function historyOf(
  tx: Tx,
  lineIds: readonly string[],
): Promise<Map<string, Allocated[]>> {
  const out = new Map<string, Allocated[]>();
  if (lineIds.length === 0) return out;
  const { rows } = await tx.execute<Raw>(sql`
    select a.id::text as allocation, a.invoice_line_id::text as line, a.receipt_id::text as receipt,
      a.doctor_member_id::text as doctor, a.refunds_receipt_id::text as refunds, a.day::text as day, a.amount_minor::text as own
    from (${allocations(sql`pa.invoice_line_id = any(${idsSql(lineIds)})`)}) a
    order by a.at, a.receipt_id, a.id`);
  for (const r of rows) {
    const line = text(r['line']);
    const mine = out.get(line) ?? [];
    mine.push({
      allocationId: text(r['allocation']),
      receiptId: text(r['receipt']),
      doctor: text(r['doctor']),
      refunds: (r['refunds'] as string | null) ?? null,
      day: text(r['day']),
      own: big(r['own']),
    });
    out.set(line, mine);
  }
  return out;
}

export interface LineFacts {
  invoiceId: string;
  patientId: string;
  serviceId: string;
  /** The service's name when it was priced. */
  service: string;
  currency: Currency;
  /** After every discount, in the invoice's currency. */
  net: bigint;
  labCost: bigint | null;
}

/** The lines `lineIds` with what their doctor's share needs. */
export async function lineFacts(
  tx: Tx,
  lineIds: readonly string[],
): Promise<Map<string, LineFacts>> {
  const wanted = new Set(lineIds);
  const out = new Map<string, LineFacts>();
  if (wanted.size === 0) return out;
  // Every line of their invoices, as the invoice's discount is shared among all; only the columns
  // used here: a list of months behind reads tens of thousands of them.
  const lines = await tx
    .select({
      id: invoiceLine.id,
      invoiceId: invoiceLine.invoiceId,
      serviceId: invoiceLine.serviceId,
      name: invoiceLine.name,
      total: invoiceLine.totalMinor,
      treatment: invoiceLine.treatment,
      labCost: invoiceLine.labCostMinor,
      patientId: invoice.patientId,
      currency: invoice.currency,
      invoiceTotal: invoice.totalMinor,
    })
    .from(invoiceLine)
    .innerJoin(invoice, eq(invoice.id, invoiceLine.invoiceId))
    .where(
      inArray(
        invoiceLine.invoiceId,
        tx
          .select({ id: invoiceLine.invoiceId })
          .from(invoiceLine)
          .where(sql`${invoiceLine.id} = any(${idsSql([...wanted])})`),
      ),
    )
    .orderBy(asc(invoiceLine.position), asc(invoiceLine.id));
  for (const [id, mine] of Map.groupBy(lines, (l) => l.invoiceId)) {
    const [first] = mine;
    if (!first) continue;
    const nets = netOfLines({
      total: first.invoiceTotal,
      lines: mine.map((l) => ({ id: l.id, total: l.total, agreed: l.treatment === 'plan' })),
    });
    for (const l of mine) {
      if (!wanted.has(l.id)) continue;
      out.set(l.id, {
        invoiceId: id,
        patientId: l.patientId,
        serviceId: l.serviceId,
        service: l.name,
        currency: l.currency,
        net: nets.get(l.id) ?? 0n,
        labCost: l.labCost,
      });
    }
  }
  return out;
}

/** The rule each allocation was settled by, where a statement holds it (null: by none). */
export async function settledRules(
  tx: Tx,
  allocationIds: readonly string[],
): Promise<Map<string, string | null>> {
  if (allocationIds.length === 0) return new Map();
  const rows = await tx
    .select({ id: doctorStatementLine.allocationId, ruleId: doctorStatementLine.ruleId })
    .from(doctorStatementLine)
    .where(
      sql`${doctorStatementLine.allocationId} = any(${idsSql(allocationIds)})
        and ${doctorStatementLine.ownMinor} > 0`,
    );
  return new Map(rows.map((r) => [r.id, r.ruleId]));
}

/** A settled collection whose line's lab cost is no longer the one it was settled with. */
export interface LabSource {
  memberId: string;
  month: string;
  allocationId: string;
  receiptId: string;
  lineId: string;
  day: string;
  currency: Currency;
  ruleId: string;
  collected: bigint;
  /** What the statements hold of it so far, corrections included. */
  lab: bigint;
  share: bigint;
}

export async function labSources(tx: Tx, memberIds: readonly string[]): Promise<LabSource[]> {
  if (memberIds.length === 0) return [];
  const { rows } = await tx.execute<Raw>(sql`
    select s.member_id::text as member, f.month, f.allocation_id::text as allocation,
      f.receipt_id::text as receipt, f.invoice_line_id::text as line, f.day_on::text as day,
      f.own_currency as cur, f.rule_id::text as rule, f.collected_minor::text as collected,
      (f.lab_minor + coalesce(c.lab, 0))::text as lab,
      (f.share_minor + coalesce(c.share, 0))::text as share
    from ${doctorStatementLine} f
    join ${doctorStatement} s on s.id = f.statement_id
    join ${commissionRule} k on k.id = f.rule_id and k.lab_mode <> 'off'
    join ${invoiceLine} l on l.id = f.invoice_line_id
    left join (
      select x.allocation_id, x.month, x.rule_id, sum(x.lab_minor) as lab,
        sum(x.share_minor) as share,
        (array_agg(x.lab_cost_minor order by xs.month desc))[1] as cost
      from ${doctorStatementLine} x join ${doctorStatement} xs on xs.id = x.statement_id
      where x.cause = 'lab_cost' group by 1, 2, 3
    ) c on c.allocation_id = f.allocation_id and c.month = f.month and c.rule_id = f.rule_id
    where f.cause is distinct from 'lab_cost' and s.member_id = any(${idsSql(memberIds)})
      and coalesce(l.lab_cost_minor, 0) <> coalesce(c.cost, f.lab_cost_minor, 0)
    order by f.month, f.day_on, f.id`);
  return rows.map((r) => ({
    memberId: text(r['member']),
    month: text(r['month']),
    allocationId: text(r['allocation']),
    receiptId: text(r['receipt']),
    lineId: text(r['line']),
    day: text(r['day']),
    currency: text(r['cur']) as Currency,
    ruleId: text(r['rule']),
    collected: big(r['collected']),
    lab: big(r['lab']),
    share: big(r['share']),
  }));
}

export type StatementRow = typeof doctorStatement.$inferSelect;

export interface FrozenStatement extends StatementRow {
  /** Paid in the base currency, reversals taken off. */
  paid: bigint;
  /** What the cash unit left out or added when payments closed it. */
  fraction: bigint;
  payouts: number;
}

/** Every approved statement (of `memberIds`), oldest month first, with what was paid on it. */
export async function frozenStatements(
  tx: Tx,
  memberIds?: readonly string[],
): Promise<FrozenStatement[]> {
  const rows = await tx
    .select()
    .from(doctorStatement)
    .where(memberIds ? inArray(doctorStatement.memberId, [...memberIds]) : undefined)
    .orderBy(doctorStatement.month, doctorStatement.id);
  const paid = await tx
    .select({
      id: doctorPayout.statementId,
      base: sql<string>`sum(${doctorPayout.baseEquivalentMinor})`,
      fraction: sql<string>`sum(${doctorPayout.fractionMinor})`,
      n: sql<number>`count(*)::int`,
    })
    .from(doctorPayout)
    .groupBy(doctorPayout.statementId);
  const byId = new Map(paid.map((p) => [p.id, p]));
  return rows.map((r) => {
    const p = byId.get(r.id);
    return { ...r, paid: big(p?.base), fraction: big(p?.fraction), payouts: p?.n ?? 0 };
  });
}
