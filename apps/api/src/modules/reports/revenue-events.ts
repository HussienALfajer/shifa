// The events of «الإيراد والتحصيل» (spec A-12 criteria 8–10; slice A-12-02), as CTEs for events.ts.
// * `issued`: each invoice's lines at its issue, after discounts, and as minus at its void; the
//   invoice's own discount is shared among its lines. `discounts` goes the same way; `voided` is
//   what was voided, positive. A reduction (B-02-07) takes its lines off on its own day, at the
//   worth they were issued at: the day of the issue never changes.
// * `collected`: what each allocation is worth. A receipt collected X = cash − credit it added +
//   credit it used or refunded − rounding, shared among its allocations by their worth in its
//   currency, exactly (`collected` CTE; A-12-03 pays doctors by its `base`).
// * What a reduction moved between the lines of an invoice is a pair on the receipt it came with,
//   dated by the reduction and worth what that receipt collected: it changes whose it is, and for
//   which service, never the sum. An allocation that names a doctor is theirs, else its line's own.
// * A deposit on an invoice not issued yet is credit added; when the invoice is issued it is
//   credit used and collected, on that day.
// * Every part is converted once at its moment's rate, and `received` is their sum: when the
//   allocations of a receipt do not cover what was applied, the rest is `gap`, the difference the
//   page shows as an error.
// A year is tens of thousands of documents (criterion 7), so each table is read once and joined
// whole, a document's day and rate are worked out once, and pools sort by their id first. The
// tenant is row security's: joins go by id.
import {
  exchangeRate,
  invoice,
  invoiceLine,
  invoiceReduction,
  invoiceReductionLine,
  patientCreditEntry,
  paymentAllocation,
  receipt,
  receiptInvoice,
  receiptLine,
} from '@shifa/db';
import { type SQL, sql } from 'drizzle-orm';
import {
  convertedSql,
  memberSql,
  periodSql,
  receiptsSql,
  reportRateSql,
  withinSql,
} from './events.ts';
import type { ReportScope } from './report-scope.ts';
import { sharedRows } from './shares.ts';

const text = (value: string): SQL => sql.raw(`'${value}'`);
const NONE = sql`null::uuid as category_id, null::text as source`;
const dayOf = (at: SQL): SQL => sql`(${at} at time zone s.tz)::date as day`;

/** A line of `inv_net`: its invoice's columns and its own. */
const LINE = sql`sign, p, id, branch_id, patient_id, currency, total_minor, base_total_minor,
  base_rate, at, day, rate, position, service_id, doctor_member_id`;

/**
 * Invoices at their issue (`sign` 1) and at their void (−1), with each line's net and base; only
 * an invoice with a discount of its own (`cuts`) has one to share.
 */
function invoiceCtes(s: ReportScope): SQL {
  const at = (column: SQL, sign: SQL) => sql`
    select ${sign} as sign, ${periodSql(column)} as p, i.id, i.branch_id, i.patient_id, i.currency,
      i.total_minor, i.base_total_minor, coalesce(i.base_rate, 1) as base_rate, ${column} as at,
      i.discount_kind is not null as cuts, ${dayOf(column)},
      ${reportRateSql(sql`i.issued_at`)} as rate
    from days s join ${invoice} i on i.branch_id = s.branch and i.issued_at is not null
      and ${withinSql(s, column)}
    where ${periodSql(column)} is not null`;
  const lines = (which: SQL) => sql`
    select v.*, l.position, l.service_id, l.doctor_member_id, l.gross_minor as gross,
      l.total_minor as line_total, l.treatment is not distinct from 'plan' as agreed,
      sum(l.total_minor) filter (where l.treatment = 'plan') over (partition by v.id, v.sign) as fixed
    from inv v join ${invoiceLine} l on l.invoice_id = v.id where ${which}`;
  return sql`
    inv as materialized (
      ${at(sql`i.issued_at`, sql`1`)} union all ${at(sql`i.voided_at`, sql`-1`)}
    ),
    inv_cut as (${sharedRows({
      from: sql`(${lines(sql`v.cuts`)})`,
      pool: sql`id, sign`,
      order: sql`position`,
      // The price of a plan's treatment was agreed: the invoice's own discount is on the others.
      weight: sql`case when agreed then 0 else line_total end`,
      total: sql`"cut_all" + coalesce(fixed, 0) - total_minor`,
      as: 'cut',
    })}),
    inv_net as (${sharedRows({
      from: sql`(select ${LINE}, gross - line_total as off, line_total as net
          from (${lines(sql`not v.cuts`)}) whole
        union all
        select ${LINE}, gross - line_total + cut, line_total - cut from inv_cut)`,
      pool: sql`id, sign`,
      order: sql`position`,
      weight: sql`net`,
      total: sql`base_total_minor`,
      as: 'base',
    })})`;
}

/**
 * What a receipt's cash and its invoices do not share, in base: its rounding, and a refund's
 * exchange difference. The page's reconciliation holds them in one line.
 */
const BESIDE = sql`coalesce(r.rounding_base_minor, 0) + coalesce(r.exchange_base_minor, 0)`;

/**
 * The receipts of the period, the deposits of drafts issued in it, and what each collected.
 * `held`: taken for (or given back from) an invoice not issued at that time.
 */
export function collectedCtes(s: ReportScope): SQL {
  const doctor = sql`coalesce(pa.doctor_member_id, l.doctor_member_id) as doctor_member_id`;
  const signed = (column: SQL) =>
    sql`sum(case when l.direction = 'in' then ${column} else -${column} end)`;
  const credit = (sources: SQL) =>
    sql`coalesce(sum(e.amount_minor) filter (where e.source in (${sources})), 0)`;
  return sql`
    taken as materialized (
      select ${periodSql(sql`r.at`)} as p, ${dayOf(sql`r.at`)}, r.id, r.kind, r.branch_id,
        r.patient_id, r.at, r.created_at, r.currency, ${BESIDE} as rounding,
        ${reportRateSql(sql`r.at`)} as rate
      from days s join ${receiptsSql(s)} r on r.branch_id = s.branch
      where ${periodSql(sql`r.at`)} is not null
    ),
    opened as materialized (
      select ${periodSql(sql`i.issued_at`)} as p, ${dayOf(sql`i.issued_at`)}, i.id as invoice_id,
        i.issued_at, i.branch_id, ${reportRateSql(sql`i.issued_at`)} as rate, ri.applied_minor, r.id,
        r.kind, r.patient_id, r.created_at, r.currency,
        ${BESIDE} as rounding
      from ${receipt} r
      join ${receiptInvoice} ri on ri.receipt_id = r.id
      join ${invoice} i on i.id = ri.invoice_id and r.created_at <= i.issued_at
        and ${withinSql(s, sql`i.issued_at`)}
      join days s on s.branch = i.branch_id
      where r.kind in ('deposit', 'refund') and ${periodSql(sql`i.issued_at`)} is not null
    ),
    shifted as materialized (
      select ${periodSql(sql`k.created_at`)} as p, ${dayOf(sql`k.created_at`)}, k.created_at as at,
        ${reportRateSql(sql`k.created_at`)} as rate, k.id as reduction_id, i.branch_id, i.patient_id,
        i.currency as cur, pa.id as allocation_id, pa.receipt_id, pa.invoice_id, pa.invoice_line_id,
        pa.amount_minor as own, ${doctor}, l.service_id
      from ${invoiceReduction} k
      join ${invoice} i on i.id = k.invoice_id and ${withinSql(s, sql`k.created_at`)}
      join days s on s.branch = i.branch_id
      join ${paymentAllocation} pa on pa.reduction_id = k.id
      join ${invoiceLine} l on l.id = pa.invoice_line_id
      where ${periodSql(sql`k.created_at`)} is not null
    ),
    needed as materialized (
      select * from taken
      union all
      -- Taken in no period (\`p\` null): only what it held counts, at its invoice's rate.
      select distinct null, null::date, o.id, o.kind, o.branch_id, o.patient_id, o.created_at,
        o.created_at, o.currency, o.rounding, null::numeric
      from opened o where not exists (select 1 from taken t where t.id = o.id)
      union all
      -- What came with it moved between lines in the period.
      select null, null::date, r.id, r.kind, r.branch_id, r.patient_id, r.created_at, r.created_at,
        r.currency, ${BESIDE}, null::numeric
      from ${receipt} r where r.id in (select receipt_id from shifted)
        and not exists (select 1 from taken t where t.id = r.id)
        and not exists (select 1 from opened o where o.id = r.id)
    ),
    cash as materialized (
      select c.*, round(c.base * c.rate) as part from (
        select l.receipt_id, l.currency as cur, max(n.rate) as rate,
          ${signed(sql`l.amount_minor`)}::bigint as own,
          -- Change in the receipt's own currency came off what was owed as it is, with no conversion:
          -- worth the receive rate its tenders and its invoice go by, not the give rate written with
          -- it. Tender and change convert as one, so an invoice paid whole collects what it issued.
          coalesce(case when bool_and(l.override_rate is null)
              then round(${signed(sql`l.amount_minor`)} / max(x.receive)) end,
            ${signed(sql`coalesce(round(l.amount_minor / x.receive)::bigint, l.base_equivalent_minor)`)}
          )::bigint as base
        from needed n join ${receiptLine} l on l.receipt_id = n.id and not l.credit
        left join ${exchangeRate} x on x.id = l.rate_id and l.direction = 'out'
          and n.kind <> 'refund' and l.currency = n.currency
        group by l.receipt_id, l.currency
      ) c
    ),
    facts as materialized (
      select r.*, m.receipt_id is not null as cash, m.cash_val, m.last_cur,
        coalesce(c.added, 0) as added, coalesce(c.used, 0) as used, coalesce(c.refunded, 0) as refunded,
        coalesce(m.base, 0) - coalesce(c.added, 0) + coalesce(c.used, 0) + coalesce(c.refunded, 0)
          - r.rounding as x,
        coalesce(a.applied, 0) as applied, coalesce(a.invoices, 0) as invoices,
        -- By the invoice, never by missing allocations: those are a gap. Both on the server's clock,
        -- where a deposit is always written before the issue and a refund of a line after it.
        r.kind in ('deposit', 'refund') and exists (select 1 from ${receiptInvoice} ri
          join ${invoice} i on i.id = ri.invoice_id
          where ri.receipt_id = r.id and (i.issued_at is null or i.issued_at > r.created_at
            or (i.issued_at = r.created_at and r.kind = 'deposit'))) as held
      from needed r
      left join (select receipt_id, sum(base) as base, sum(part) as cash_val, max(cur) as last_cur
        from cash group by receipt_id) m
        on m.receipt_id = r.id
      left join (
        select e.receipt_id, ${credit(sql`'receipt_residue', 'deposit', 'refund_to_credit'`)} as added,
          -${credit(sql`'applied'`)} as used, -${credit(sql`'refunded'`)} as refunded
        from ${patientCreditEntry} e where e.receipt_id in (select id from needed)
        group by e.receipt_id
      ) c on c.receipt_id = r.id
      left join (
        select ri.receipt_id, sum(ri.applied_minor * coalesce(ri.rate, 1)) as applied,
          count(*) as invoices
        from needed n join ${receiptInvoice} ri on ri.receipt_id = n.id group by ri.receipt_id
      ) a on a.receipt_id = r.id    ),
    settled as (
      select o.p, o.day, o.invoice_id, o.issued_at as at, o.branch_id, o.rate, sum(f.x) as held_base,
        sum(case when f.kind = 'refund' then -o.applied_minor else o.applied_minor end) as held_own,
        (array_agg(o.id order by o.created_at desc, o.id desc) filter (where f.kind = 'deposit'))[1]
          as doc_id, min(f.patient_id::text)::uuid as patient_id, count(*) as receipts
      from opened o join facts f on f.id = o.id and f.held
      group by o.p, o.day, o.invoice_id, o.issued_at, o.branch_id, o.rate
    ),
    settled_all as materialized (
      select d.*,
        coalesce((select sum(e.amount_minor) from ${patientCreditEntry} e
          where e.invoice_id = d.invoice_id and e.source = 'deposit_excess'), 0) as excess,
        coalesce((select sum(pa.amount_minor) from ${paymentAllocation} pa
          join facts f on f.id = pa.receipt_id and f.held and f.kind = 'deposit'
          where pa.invoice_id = d.invoice_id and pa.reduction_id is null), 0) as given
      from settled d
    ),
    parts as (
      select f.p, f.day, f.rate, f.id as pool, f.id as doc_id, f.at, f.branch_id, f.patient_id,
        pa.id as allocation_id, pa.invoice_id, pa.invoice_line_id, pa.amount_minor as own,
        ${doctor}, l.service_id, i.currency as cur,
        abs(pa.amount_minor) * coalesce(ri.rate, 1) as weight, f.x as worth, f.applied as whole
      from facts f
      join ${paymentAllocation} pa on pa.receipt_id = f.id and pa.reduction_id is null
      join ${invoiceLine} l on l.id = pa.invoice_line_id
      join ${invoice} i on i.id = pa.invoice_id
      -- "coalesce": PostgreSQL would take the two for independent, expect no rows and look a year up
      -- one by one.
      join ${receiptInvoice} ri on ri.receipt_id = pa.receipt_id
        and coalesce(ri.invoice_id = pa.invoice_id, false)
      where f.p is not null and not f.held
      union all
      select d.p, d.day, d.rate, d.invoice_id, f.id, d.at, d.branch_id, f.patient_id,
        pa.id, pa.invoice_id, pa.invoice_line_id, pa.amount_minor, ${doctor}, l.service_id,
        i.currency, pa.amount_minor * f.x / nullif(ri.applied_minor, 0),
        case when d.given = d.held_own then d.held_base
          else round(d.held_base * d.given / nullif(d.held_own, 0)) end, null
      from settled_all d
      join ${paymentAllocation} pa on pa.invoice_id = d.invoice_id and pa.reduction_id is null
      join ${invoiceLine} l on l.id = pa.invoice_line_id
      join ${invoice} i on i.id = pa.invoice_id
      join facts f on f.id = pa.receipt_id and f.held and f.kind = 'deposit'
      join ${receiptInvoice} ri on ri.receipt_id = pa.receipt_id and ri.invoice_id = pa.invoice_id
    ),
    collected as (${sharedRows({
      from: sql`parts`,
      pool: sql`pool`,
      order: sql`allocation_id`,
      weight: sql`weight`,
      // Allocations that do not cover what was applied collect their part only: the gap shows.
      total: sql`case when whole is null or whole = "base_all" then worth
        else round(worth * "base_all" / nullif(whole, 0)) end`,
      as: 'base',
    })}),
    priced as materialized (
      select p, day, pool, doc_id, at, branch_id, patient_id, allocation_id, invoice_id,
        invoice_line_id, doctor_member_id, service_id, cur, own, base, round(base * rate) as val,
        false as is_pair
      from collected
      union all
      -- Both rows of a pair have the same amount, so they are worth the same and add up to nothing.
      select m.p, m.day, m.reduction_id, m.receipt_id, m.at, m.branch_id, m.patient_id,
        m.allocation_id, m.invoice_id, m.invoice_line_id, m.doctor_member_id, m.service_id, m.cur,
        m.own, w.base, round(w.base * m.rate), true
      from shifted m
      join facts f on f.id = m.receipt_id
      join ${receiptInvoice} ri on ri.receipt_id = m.receipt_id and ri.invoice_id = m.invoice_id
      cross join lateral (select
        round(f.x * m.own * coalesce(ri.rate, 1) / nullif(f.applied, 0)) as base) w
    ),
    got as materialized (
      select pool, sum(base) as base, sum(val) as val from priced group by pool
    )`;
}

const receiptEvent = (kind: string, amount: SQL, only: SQL): SQL => sql`
  select p, ${text(kind)} as kind, at, day, branch_id, null::uuid as doctor_id,
    null::uuid as service_id, 'receipt' as doc, doc_id, patient_id, null::text as cur,
    null::numeric as own, ${amount} as val from rounded where ${only}`;

/** What a receipt's conversions may lose, in minor units of the invoice's or the base currency. */
const LOST = 5;

/**
 * `residue`: what a receipt collected and its lines do not hold. It is rounding when so little was
 * tendered that nothing was applied, or when a deposit was split into its invoice's part and an
 * excess, each converted alone; more than conversions lose is a gap, never rounding.
 */
const RECEIVED = sql`,
  apart as (
    select f.p, f.day, f.at, f.branch_id, f.patient_id, f.id as doc_id, f.id as pool, true as main,
      f.rate, f.added + case when f.held and f.kind = 'deposit' then f.x else 0 end as added, f.used,
      f.refunded - case when f.held and f.kind = 'refund' then f.x else 0 end as refunded,
      f.rounding, case when f.held then 0 else f.x - coalesce(c.base, 0) end as residue,
      case when not f.held and f.invoices > 0 and f.applied = 0 then ${LOST} * (
        select max(greatest(1, 1 / coalesce(i.base_rate, 1))) from ${receiptInvoice} ri
        join ${invoice} i on i.id = ri.invoice_id where ri.receipt_id = f.id) else 0 end as lost,
      f.cash, f.cash_val, f.last_cur, coalesce(c.val, 0) as v_collected
    from facts f left join got c on c.pool = f.id where f.p is not null
    union all
    select d.p, d.day, d.at, d.branch_id, d.patient_id, d.doc_id, d.invoice_id, false, d.rate,
      d.excess, d.held_base, 0, 0, d.held_base - coalesce(c.base, 0) - d.excess,
      ${LOST} * d.receipts * greatest(1, 1 / coalesce(i.base_rate, 1)), false, null, null,
      coalesce(c.val, 0)
    from settled_all d join ${invoice} i on i.id = d.invoice_id
    left join got c on c.pool = d.invoice_id
  ),
  moved as (
    select p, day, at, branch_id, patient_id, doc_id, pool, main, rate, added, used, refunded,
      rounding + case when abs(residue) <= lost then residue else 0 end as rounding,
      case when abs(residue) <= lost then 0 else residue end as gap, cash, cash_val, last_cur,
      v_collected
    from apart
  ),
  converted as (
    select m.*, round(m.added * m.rate) as v_added, round(m.used * m.rate) as v_used,
      round(m.refunded * m.rate) as v_refunded, round(m.gap * m.rate) as v_gap
    from moved m
  ),
  -- No cash moved: the parts add up to nothing in the reporting currency too.
  rounded as materialized (
    select v.*, case when v.cash then round(v.rounding * v.rate)
      else v.v_used + v.v_refunded - v.v_collected - v.v_added - v.v_gap end as v_rounding
    from converted v
  ),
  -- A receipt in several currencies: each at its own worth, the last takes what is left, so the
  -- lines add up to the receipt.
  received as (
    select u.p, u.at, u.day, u.branch_id, u.patient_id, u.doc_id, k.cur, k.own,
      case when k.cur <> u.last_cur then k.part
        else u.v_collected + u.v_added - u.v_used - u.v_refunded + u.v_rounding + u.v_gap
          - (u.cash_val - k.part) end as val
    -- Twice the same join (a receipt's own pool is itself): by one alone PostgreSQL expects millions
    -- of rows, and sorts the year to sum it.
    from rounded u join cash k on k.receipt_id = u.doc_id and k.receipt_id = u.pool
    where u.main and u.cash
  )`;

/** All of the report's events; the reconciliation's parts are left out with doctors chosen. */
export function revenueEvents(s: ReportScope): SQL {
  const invoiceEvent = (kind: string, own: SQL, base: SQL, only: SQL) => sql`
    select p, ${text(kind)} as kind, at, day, branch_id, doctor_member_id, service_id, 'invoice', id,
      patient_id, currency, ${own}, ${convertedSql(s, base, sql`rate`, own, sql`currency`)}
    from inv_net where ${only} and ${memberSql(s, sql`doctor_member_id`)}`;
  const own = sql`-t.amount_minor`;
  const base = sql`-t.base_minor`;
  const reduced = sql`
    select ${periodSql(sql`k.created_at`)} as p, 'issued' as kind, k.created_at as at,
      ${dayOf(sql`k.created_at`)}, i.branch_id, l.doctor_member_id, l.service_id, 'invoice', i.id,
      i.patient_id, i.currency, ${own},
      ${convertedSql(s, base, reportRateSql(sql`i.issued_at`), own, sql`i.currency`)}
    from ${invoiceReduction} k
    join ${invoice} i on i.id = k.invoice_id and ${withinSql(s, sql`k.created_at`)}
    join days s on s.branch = i.branch_id
    join ${invoiceReductionLine} t on t.reduction_id = k.id
    join ${invoiceLine} l on l.id = t.invoice_line_id
    where ${periodSql(sql`k.created_at`)} is not null and ${memberSql(s, sql`l.doctor_member_id`)}`;
  const cutBase = sql`(case when base_total_minor is not null then off / base_rate end)`;
  const all = s.memberIds.length === 0;
  const parts = all
    ? sql`
      union all ${receiptEvent('creditAdded', sql`v_added`, sql`added <> 0`)}
      union all ${receiptEvent('creditUsed', sql`v_used`, sql`used <> 0`)}
      union all ${receiptEvent('creditRefunded', sql`v_refunded`, sql`refunded <> 0`)}
      union all ${receiptEvent('rounding', sql`v_rounding`, sql`rounding <> 0 or v_rounding <> 0`)}
      union all ${receiptEvent('gap', sql`v_gap`, sql`gap <> 0`)}
      union all select p, 'received', at, day, branch_id, null, null, 'receipt', doc_id, patient_id,
        cur, own, val from received`
    : sql``;
  return sql`${invoiceCtes(s)}, ${collectedCtes(s)}${all ? RECEIVED : sql``},
    listed (p, kind, at, day, branch_id, doctor_id, service_id, doc, doc_id, patient_id, cur, own, val)
      as (
      ${invoiceEvent('issued', sql`sign * net`, sql`sign * base`, sql`true`)}
      union all ${reduced}
      union all ${invoiceEvent('voided', sql`net`, sql`base`, sql`sign < 0`)}
      union all ${invoiceEvent('discounts', sql`sign * off`, sql`sign * ${cutBase}`, sql`off <> 0`)}
      union all
      select p, 'collected', at, day, branch_id, doctor_member_id, service_id, 'receipt', doc_id,
        patient_id, cur, own, val
      from priced where ${memberSql(s, sql`doctor_member_id`)}
      ${parts}
    ),
    events as (select listed.*, ${NONE}, null::text as note from listed)`;
}
