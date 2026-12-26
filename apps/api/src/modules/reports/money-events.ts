// The events of «المصاريف» and «التقريب وفرق الصرف» (spec A-12 criteria 13, 14; slice A-12-02), as
// CTEs for events.ts. An expense holds no stored base value: its own currency's receive rate at its
// moment gives it, in one step with the reporting currency's, rounded once.
import {
  branch,
  cashMovement,
  cashSession,
  doctorPayout,
  doctorStatement,
  exchangeRate,
  membership,
  receiptLine,
} from '@shifa/db';
import { type SQL, sql } from 'drizzle-orm';
import { idsSql, rateSql, receiptsSql } from './events.ts';
import type { ReportScope } from './report-scope.ts';

/** `own` of `currency` in the reporting currency at `at`; null when either has no rate then. */
export const worthSql = (
  s: ReportScope,
  { branch, currency, own, at }: { branch: SQL; currency: SQL; own: SQL; at: SQL },
): SQL => sql`case when ${currency} = ${s.currency} then ${own}
  else round(${own} * ${rateSql(branch, sql`${s.currency}`, at)} / ${rateSql(branch, currency, at)}) end`;

/** Money the drawers paid out for expenses, positive; the cashiers chosen are the members. */
export function expenseEvents(s: ReportScope): SQL {
  const own = sql`(-m.amount_minor)::numeric`;
  const mine =
    s.memberIds.length === 0 ? sql`true` : sql`d.member_id = any(${idsSql(s.memberIds)})`;
  return sql`events as (
    select s.p, 'expenses' as kind, m.created_at as at, (m.created_at at time zone s.tz)::date as day,
      d.branch_id, d.member_id as doctor_id, null::uuid as service_id,
      m.expense_category_id as category_id, null::text as source, 'expense' as doc, m.id as doc_id,
      null::uuid as patient_id, m.note, m.currency as cur, ${own} as own,
      ${worthSql(s, { branch: sql`d.branch_id`, currency: sql`m.currency`, own, at: sql`m.created_at` })} as val
    from spans s
    join ${cashMovement} m on m.kind = 'expense' and m.created_at >= s.lo and m.created_at < s.hi
    join ${cashSession} d on d.tenant_id = m.tenant_id and d.id = m.session_id
      and d.branch_id = s.branch
    where ${mine}
  )`;
}

/**
 * `rounding`: what a receipt's cash unit kept (+) or gave (−). `rateGain`: change given in another
 * currency was worked out at the give rate; at the receive rate of the same row it was worth less.
 * Change in the receipt's own currency came off what was owed with no conversion: no gain. It also
 * has what a refund kept (+) or cost (−) because the rates moved since the money was paid.
 * `rounding` also has what the cash unit left out (+) or added (−) when a payment closed a doctor's
 * statement (A-12-03): in its drawer's branch, or in the clinic's first when paid outside one.
 */
export function roundingEvents(s: ReportScope): SQL {
  const rep = sql`${s.currency}`;
  const mine =
    s.memberIds.length === 0 ? sql`true` : sql`r.cashier_member_id = any(${idsSql(s.memberIds)})`;
  const facts = (kind: string, source: SQL, amounts: SQL) => sql`
    select s.p, ${sql.raw(`'${kind}'`)} as kind, r.at, (r.at at time zone s.tz)::date as day,
      r.branch_id, r.cashier_member_id as doctor_id, null::uuid as service_id,
      null::uuid as category_id, null::text as source, 'receipt' as doc, r.id as doc_id,
      r.patient_id, null::text as note, ${amounts}
    from spans s join ${receiptsSql(s)} r on r.branch_id = s.branch and r.at >= s.lo
      and r.at < s.hi and ${mine} ${source}`;
  const rate = rateSql(sql`r.branch_id`, rep, sql`r.at`);
  return sql`events as (
    ${facts(
      'rounding',
      sql`where r.rounding_base_minor is not null`,
      sql`r.currency as cur, r.rounding_minor::numeric as own, round(r.rounding_base_minor * ${rate}) as val`,
    )}
    union all
    ${facts(
      'rateGain',
      sql`join ${receiptLine} l on l.tenant_id = r.tenant_id and l.receipt_id = r.id
        and l.direction = 'out' and l.rate_kind = 'give' and l.override_rate is null
      join ${exchangeRate} x on x.tenant_id = l.tenant_id and x.id = l.rate_id
      where r.kind <> 'refund' and l.currency <> r.currency and x.receive <> l.rate`,
      sql`l.currency, null::numeric, round((l.amount_minor / l.rate - l.amount_minor / x.receive) * ${rate})`,
    )}
    union all
    ${facts(
      'rateGain',
      sql`where r.exchange_base_minor is not null`,
      sql`r.currency, null::numeric, round(r.exchange_base_minor * ${rate})`,
    )}
    union all
    select s.p, 'rounding', o.created_at, (o.created_at at time zone s.tz)::date, s.branch,
      payer.id, null, null, null, 'payout', o.id, null, null, t.currency,
      o.fraction_minor::numeric,
      ${worthSql(s, {
        branch: sql`s.branch`,
        currency: sql`t.currency`,
        own: sql`o.fraction_minor::numeric`,
        at: sql`o.created_at`,
      })}
    from spans s
    join ${doctorPayout} o on o.fraction_minor <> 0 and o.created_at >= s.lo and o.created_at < s.hi
    join ${doctorStatement} t on t.id = o.statement_id
    left join ${cashSession} d on d.id = o.session_id
    left join ${membership} payer on payer.user_id = o.created_by
    where s.branch = coalesce(d.branch_id, (select b.id from ${branch} b
        order by b.created_at, b.id limit 1))
      and ${s.memberIds.length === 0 ? sql`true` : sql`payer.id = any(${idsSql(s.memberIds)})`}
  )`;
}
