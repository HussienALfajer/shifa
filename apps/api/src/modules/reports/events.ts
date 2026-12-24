// The one way a report counts (spec A-12 criteria 2–5; slice A-12-02). A report is a list of
// events, each dated, of one kind (a figure's key), with its amount in its own currency and in the
// reporting currency; a source (revenue-events.ts, …) gives them as SQL. Figures, groups, series
// and the rows behind any of them are sums of the same events, so they always agree:
// * the period and the one before it are read in one statement, each in its branch's own instants;
// * an amount is converted once, where the event is made: base value × the receive rate in force
//   in that branch at that moment, rounded to a minor unit; a sum never converts;
// * an event with no rate has no reporting amount: it stays out of every total (`missed`).
// Rows come oldest first, by a cursor of their moment and id.
import { OFFLINE_COMMAND_RULES, type ReportGroupBy } from '@shifa/contracts';
import { billingCommand, receipt, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { type SQL, sql } from 'drizzle-orm';
import { instantsOf } from './periods.ts';
import type { ReportScope } from './report-scope.ts';

/** Sums of the events of one kind, currency, group and day (or month). */
export interface Sum {
  now: boolean;
  kind: string;
  currency: Currency | null;
  group: string | null;
  /** The first day of its bucket; null for the period before. */
  bucket: string | null;
  own: bigint;
  value: bigint;
  count: number;
  /** What had no rate: its amount in its own currency, and how many. */
  missed: bigint;
  missedCount: number;
}

/** One document's events under a figure. */
export interface EventRow {
  /** `invoice`, `receipt`, `expense`, `appointment`, `patient`. */
  doc: string;
  id: string;
  at: Date;
  /** The moment in microseconds, for the cursor. */
  us: string;
  currency: Currency | null;
  own: bigint | null;
  value: bigint | null;
  branchId: string;
  patientId: string | null;
  doctorId: string | null;
  categoryId: string | null;
  note: string | null;
}

export interface EventPage {
  rows: EventRow[];
  count: number;
  total: bigint;
  more: boolean;
}

const iso = (d: Date): string => d.toISOString();

const spansOf = (s: ReportScope) =>
  s.branches.flatMap((b) =>
    (['now', 'before'] as const).map((p) => {
      const { lo, hi } = instantsOf(s.period[p], b.timeZone);
      return { p, branch: b.id, tz: b.timeZone, own: b.own, lo: iso(lo), hi: iso(hi) };
    }),
  );

/**
 * `column` is between the first and the last instant of the two periods over all branches. It adds
 * nothing to a join with `spans` but the row count: PostgreSQL cannot guess it from the join, and
 * would look a year's documents up one by one. `lateMs`: also what came so long after the end.
 */
export function withinSql(s: ReportScope, column: SQL, lateMs = 0): SQL {
  const spans = spansOf(s);
  const lo = spans.reduce((min, x) => (x.lo < min ? x.lo : min), spans[0]?.lo ?? '');
  const last = spans.reduce((max, x) => (x.hi > max ? x.hi : max), spans[0]?.hi ?? '');
  const hi = lateMs === 0 ? last : iso(new Date(Date.parse(last) + lateMs));
  return sql`${column} >= ${lo}::timestamptz and ${column} < ${hi}::timestamptz`;
}

/** How long after its moment an offline receipt may arrive: its command's oldest age, and a day. */
const OFFLINE_LATE_MS = (OFFLINE_COMMAND_RULES.maxAgeHours + 24) * 3_600_000;

/**
 * The receipts of the two periods, as `(…)` for a join, each at its moment `at`: one taken offline
 * belongs to the moment the desk took it, by its command, and not to its upload (spec A-12, edge
 * cases); a device's clock ahead of the server's counts as the server's.
 */
export const receiptsSql = (s: ReportScope): SQL => sql`(
  select r.*, case when r.offline then least(r.created_at, (select c.device_time
      from ${billingCommand} c where c.id = r.command_id)) else r.created_at end as at
  from ${receipt} r where ${withinSql(s, sql`r.created_at`, OFFLINE_LATE_MS)})`;

/**
 * `spans` (a branch's zone, reader's limit and instants of each period), `days` (the same, one row
 * a branch, with the receive rates of the reporting currency) and `rates` (the receive rates of
 * every currency) as CTEs.
 */
export function frame(s: ReportScope): SQL {
  const spans = spansOf(s);
  const rates = s.branches.flatMap((b) =>
    Object.entries(s.rates.get(b.id) ?? {}).map(([cur, r]) => ({
      branch: b.id,
      cur,
      at: r.at.map(iso),
      rate: r.rate,
    })),
  );
  return sql`
    spans (p, branch, tz, own, lo, hi) as (values ${sql.join(
      spans.map(
        (x) => sql`(${x.p}::text, ${x.branch}::uuid, ${x.tz}::text, ${x.own}::uuid,
          ${x.lo}::timestamptz, ${x.hi}::timestamptz)`,
      ),
      sql`, `,
    )}),
    days (branch, tz, lo, hi, lo_before, hi_before, rate_at, rate) as (values ${sql.join(
      spans
        .filter((x) => x.p === 'now')
        .map((x) => {
          const before = spans.find((b) => b.p === 'before' && b.branch === x.branch) ?? x;
          const series = s.rates.get(x.branch)?.[s.currency] ?? { at: [], rate: [] };
          return sql`(${x.branch}::uuid, ${x.tz}::text, ${x.lo}::timestamptz, ${x.hi}::timestamptz,
            ${before.lo}::timestamptz, ${before.hi}::timestamptz,
            ${`{${series.at.map(iso).join(',')}}`}::timestamptz[],
            ${`{${series.rate.map((r) => r ?? 'NULL').join(',')}}`}::numeric[])`;
        }),
      sql`, `,
    )}),
    rates as materialized (
      select * from jsonb_to_recordset(${JSON.stringify(rates)}::jsonb)
        as x(branch uuid, cur text, at timestamptz[], rate numeric[])
    )`;
}

/** Which period (of the row `s` of `days`) `column` falls in; the two never overlap. */
export const periodSql = (column: SQL): SQL =>
  sql`case when ${column} >= s.lo and ${column} < s.hi then 'now'
    when ${column} >= s.lo_before and ${column} < s.hi_before then 'before' end`;

/** The receive rate of the reporting currency at `at`, from the row `s` of `days`. */
export const reportRateSql = (at: SQL): SQL => sql`s.rate[width_bucket(${at}, s.rate_at)]`;

/** The receive rate of `currency` in `branch` at `at` (null: none): units per base unit. */
export const rateSql = (branch: SQL, currency: SQL, at: SQL): SQL =>
  sql`(select k.rate[width_bucket(${at}, k.at)] from rates k
        where k.branch = ${branch} and k.cur = ${currency})`;

/**
 * An amount in the reporting currency: its base value at `rate`, or itself when it is already in
 * that currency and no base value or rate is known.
 */
export const convertedSql = (s: ReportScope, base: SQL, rate: SQL, own: SQL, currency: SQL): SQL =>
  sql`coalesce(round(${base} * ${rate}), case when ${currency} = ${s.currency} then ${own} end)`;

/** `null` or the ids, for `(… or x = any(…))`. */
export const idsSql = (ids: readonly string[]): SQL =>
  ids.length === 0 ? sql`null::uuid[]` : sql`${`{${ids.join(',')}}`}::uuid[]`;

/** `column` is one of the doctors asked for (any when none is). */
export const memberSql = (s: ReportScope, column: SQL): SQL =>
  s.memberIds.length === 0 ? sql`true` : sql`${column} = any(${idsSql(s.memberIds)})`;

const GROUP_SQL: Readonly<Record<ReportGroupBy | 'currency', SQL>> = {
  doctor: sql`doctor_id::text`,
  branch: sql`branch_id::text`,
  service: sql`service_id::text`,
  category: sql`category_id::text`,
  source: sql`source`,
  day: sql`to_char(day, 'YYYY-MM-DD')`,
  month: sql`to_char(day, 'YYYY-MM')`,
  currency: sql`cur`,
};

export type Grouping = ReportGroupBy | 'currency' | null;

const groupSql = (by: Grouping): SQL => (by === null ? sql`null::text` : GROUP_SQL[by]);

/** The column `groupSql` needs beside `day` and `cur`; most groups are of one. */
const GROUP_COLUMN: Readonly<Partial<Record<ReportGroupBy | 'currency', SQL>>> = {
  doctor: sql`, doctor_id`,
  branch: sql`, branch_id`,
  service: sql`, service_id`,
  category: sql`, category_id`,
  source: sql`, source`,
};

type Raw = Record<string, unknown>;
/** A whole amount PostgreSQL wrote as text (`12` or `12.00`). */
const big = (v: unknown): bigint => BigInt((typeof v === 'string' ? v : '0').split('.')[0] ?? '0');

/**
 * The sums of `source`: its CTEs, the last one `events` with the columns `p, kind, at, day,
 * branch_id, doctor_id, service_id, category_id, source, doc, doc_id, patient_id, note, cur, own,
 * val`. They are summed by day first, on the columns as they are: a year's rows are many, its days
 * few.
 */
export async function sumsOf(tx: Tx, s: ReportScope, source: SQL, by: Grouping): Promise<Sum[]> {
  const bucket = s.period.bucket === 'day' ? sql`day` : sql`date_trunc('month', day)::date`;
  const column = (by && GROUP_COLUMN[by]) ?? sql``;
  const { rows } = await tx.execute<Raw>(sql`
    with ${frame(s)}, ${source}, daily as materialized (
      select p, kind, cur, day${column}, sum(own) as own, sum(val) as val, count(*) as n,
        sum(own) filter (where val is null) as missed, count(*) filter (where val is null) as missed_n
      from events group by p, kind, cur, day${column}
    ), keyed as (
      select p, kind, cur, ${groupSql(by)} as grp,
        case when p = 'now' then ${bucket}::text end as bucket, own, val, n, missed, missed_n
      from daily
    )
    select p, kind, cur, grp, bucket, coalesce(sum(own), 0)::text as own,
      coalesce(sum(val), 0)::text as val, sum(n)::int as n,
      coalesce(sum(missed), 0)::text as missed, sum(missed_n)::int as missed_n
    from keyed group by p, kind, cur, grp, bucket`);
  return rows.map((r) => ({
    now: r['p'] === 'now',
    kind: String(r['kind']),
    currency: (r['cur'] as Currency | null) ?? null,
    group: (r['grp'] as string | null) ?? null,
    bucket: (r['bucket'] as string | null) ?? null,
    own: big(r['own']),
    value: big(r['val']),
    count: Number(r['n']),
    missed: big(r['missed']),
    missedCount: Number(r['missed_n']),
  }));
}

export interface PageInput {
  kind: string;
  by: Grouping;
  /** The group's key; undefined: every group. */
  group?: string | undefined;
  after: { us: string; id: string; currency: string } | null;
  limit: number;
}

/** A page of the documents behind `kind` (of one group), with their count and sum. */
export async function pageOf(
  tx: Tx,
  s: ReportScope,
  source: SQL,
  { kind, by, group, after, limit }: PageInput,
): Promise<EventPage> {
  const only = group === undefined ? sql`true` : sql`${groupSql(by)} = ${group}`;
  const next = after
    ? sql`(us, doc_id::text, coalesce(cur, '')) > (${after.us}::bigint, ${after.id}, ${after.currency})`
    : sql`true`;
  const { rows } = await tx.execute<Raw>(sql`
    with ${frame(s)}, ${source}, docs as materialized (
      select doc, doc_id, cur, (extract(epoch from at) * 1000000)::bigint as us, min(at) as at,
        sum(own) as own, sum(val) as val, min(branch_id::text) as branch_id,
        min(patient_id::text) as patient_id, min(doctor_id::text) as doctor_id,
        min(category_id::text) as category_id, min(note) as note
      from events where p = 'now' and kind = ${kind} and ${only}
      group by doc, doc_id, cur, us
    )
    select d.*, t.n, t.total from (select count(*)::int as n, coalesce(sum(val), 0)::text as total
      from docs) t
    left join lateral (
      select doc, doc_id::text as doc_id, cur, us::text as us, own::text as own, val::text as val,
        branch_id, patient_id, doctor_id, category_id, note
      from docs where ${next} order by docs.us, docs.doc_id::text, coalesce(cur, '') limit ${limit + 1}
    ) d on true`);
  const first = rows[0];
  const found = rows.filter((r) => r['doc_id'] !== null);
  const text = (v: unknown) => (v as string | null) ?? null;
  return {
    count: Number(first?.['n'] ?? 0),
    total: big(first?.['total']),
    more: found.length > limit,
    rows: found.slice(0, limit).map((r) => ({
      doc: String(r['doc']),
      id: String(r['doc_id']),
      at: new Date(Number(BigInt(String(r['us'])) / 1000n)),
      us: String(r['us']),
      currency: text(r['cur']) as Currency | null,
      own: r['own'] === null ? null : big(r['own']),
      value: r['val'] === null ? null : big(r['val']),
      branchId: String(r['branch_id']),
      patientId: text(r['patient_id']),
      doctorId: text(r['doctor_id']),
      categoryId: text(r['category_id']),
      note: text(r['note']),
    })),
  };
}
