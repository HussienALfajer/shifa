// The events of «المواعيد والحضور», «المرضى الجدد» and «المتابعات» (spec A-12 criteria 23–26, 57;
// slice A-12-02), as CTEs for events.ts: counts only, no clinical field. A doctor held to their own
// (`spans.own`) sees their appointments, the charts they treat and the follow-ups of their visits.
import type { ReportBreakdown } from '@shifa/contracts';
import { appointment, patient, patientTreatingDoctor, type Tx, visitFollowUp } from '@shifa/db';
import { type SQL, sql } from 'drizzle-orm';
import { unbookedFollowUps } from '../clinical/index.ts';
import { frame, memberSql } from './events.ts';
import type { ReportScope } from './report-scope.ts';

const SEEN = sql`('in_room', 'done')`;
const NO_MONEY = sql`null::text as cur, null::numeric as own, null::numeric as val`;
const NO_IDS = sql`null::uuid as service_id, null::uuid as category_id`;

/**
 * `booked` (walk-ins apart), of which `seen`, `cancelled` and `noShow`; `walkIns` are the patients
 * seen without an appointment, outside the rate. `note` is the reason of a cancelled one.
 */
export function appointmentEvents(s: ReportScope): SQL {
  return sql`events as (
    select s.p, k.kind, a.starts_at as at, (a.starts_at at time zone s.tz)::date as day,
      a.branch_id, a.member_id as doctor_id, ${NO_IDS}, a.source, 'appointment' as doc,
      a.id as doc_id, a.patient_id, coalesce(a.cancel_reason, a.status) as note, ${NO_MONEY},
      (a.starts_at at time zone s.tz)::date - (a.created_at at time zone s.tz)::date as lead
    from spans s
    join ${appointment} a on a.branch_id = s.branch and a.starts_at >= s.lo and a.starts_at < s.hi
      and (s.own is null or a.member_id = s.own) and ${memberSql(s, sql`a.member_id`)}
      -- A request the clinic never accepted, or a move asked for, is no appointment (A-11a-04)
      and a.approval is distinct from 'waiting'
    cross join lateral (
      select 'booked' as kind where a.source <> 'walk_in'
      union all select 'seen' where a.source <> 'walk_in' and a.status in ${SEEN}
      union all select 'cancelled' where a.source <> 'walk_in' and a.status = 'cancelled'
      union all select 'noShow' where a.source <> 'walk_in' and a.status = 'no_show'
      union all select 'walkIns' where a.source = 'walk_in' and a.status in ${SEEN}
    ) k
  )`;
}

/**
 * `registered`: charts opened in the period (a merged one counts under the chart it went into).
 * `firstVisits` and `returning`: patients seen in the period, once each, by whether the clinic had
 * seen them before.
 */
export function patientEvents(s: ReportScope): SQL {
  const whole = s.branches.length === s.ofBranches;
  const first = s.branches[0]?.id ?? null;
  const treated = sql`(s.own is null and ${s.memberIds.length === 0 ? sql`true` : sql`false`} or exists (
      select 1 from ${patientTreatingDoctor} t where t.tenant_id = c.tenant_id and t.patient_id = c.id
        and (s.own is null or t.member_id = s.own) and ${memberSql(s, sql`t.member_id`)}))`;
  // A chart opened in no branch counts once, with the clinic's first, when all are covered.
  const here = whole
    ? sql`coalesce(c.registered_branch_id, ${first}::uuid) = s.branch`
    : sql`c.registered_branch_id = s.branch`;
  const none = sql`${NO_IDS}, null::text as source, 'patient' as doc`;
  return sql`events as (
    select s.p, 'registered' as kind, c.created_at as at,
      (c.created_at at time zone s.tz)::date as day, s.branch as branch_id, null::uuid as doctor_id,
      ${none}, c.id as doc_id, c.id as patient_id, null::text as note, ${NO_MONEY}
    from spans s join ${patient} c on ${here} and c.created_at >= s.lo and c.created_at < s.hi
      and c.merged_into_id is null and ${treated}
    union all
    select f.p, case when exists (
        select 1 from ${appointment} b where b.tenant_id = f.tenant_id
          and b.patient_id = f.patient_id and b.starts_at < f.starts_at and b.status in ${SEEN}
      ) then 'returning' else 'firstVisits' end, f.starts_at, (f.starts_at at time zone f.tz)::date,
      f.branch_id, null::uuid, ${none}, f.patient_id, f.patient_id, null::text, ${NO_MONEY}
    from (
      select distinct on (s.p, a.patient_id) s.p, s.tz, a.tenant_id, a.patient_id, a.starts_at,
        a.branch_id
      from spans s
      join ${appointment} a on a.branch_id = s.branch and a.starts_at >= s.lo and a.starts_at < s.hi
        and a.status in ${SEEN} and (s.own is null or a.member_id = s.own)
        and ${memberSql(s, sql`a.member_id`)}
      order by s.p, a.patient_id, a.starts_at, a.id
    ) f
  )`;
}

/**
 * Follow-ups by their own date: booked ones by what became of them (`attended`, `coming`, `missed`,
 * `cancelled` and not booked again), and `unbooked` ones from the read shared with A-09.
 */
export function followUpEvents(s: ReportScope): SQL {
  const mine = (column: SQL) =>
    sql`(s.own is null or ${column} = s.own) and ${memberSql(s, column)}`;
  return sql`events as (
    select s.p, case
        when a.status in ${SEEN} then 'attended'
        when a.status = 'cancelled' then 'cancelled'
        when a.status = 'no_show' then 'missed'
        when (a.starts_at at time zone s.tz)::date < (${s.now.toISOString()}::timestamptz at time zone s.tz)::date
          then 'missed'
        else 'coming' end as kind,
      a.starts_at as at, (a.starts_at at time zone s.tz)::date as day, a.branch_id,
      a.member_id as doctor_id, ${NO_IDS}, null::text as source, 'appointment' as doc,
      a.id as doc_id, a.patient_id, null::text as note, ${NO_MONEY}
    from spans s
    join ${appointment} a on a.branch_id = s.branch and a.starts_at >= s.lo and a.starts_at < s.hi
      and ${mine(sql`a.member_id`)}
    join ${visitFollowUp} f on f.tenant_id = a.tenant_id and f.appointment_id = a.id
    where a.status <> 'cancelled' or not exists (
      select 1 from ${appointment} b where b.tenant_id = a.tenant_id
        and b.patient_id = a.patient_id and b.member_id = a.member_id and b.status <> 'cancelled'
        and b.created_at > a.created_at
    )
    union all
    select s.p, 'unbooked', u.due_on::timestamp at time zone s.tz, u.due_on, u.branch_id,
      u.member_id, ${NO_IDS}, null::text, 'visit', u.visit_id, u.patient_id, null::text, ${NO_MONEY}
    from spans s
    join ${unbookedFollowUps()} u on u.branch_id = s.branch
      and u.due_on >= (s.lo at time zone s.tz)::date
      and u.due_on < (s.hi at time zone s.tz)::date
      and ${mine(sql`u.member_id`)}
  )`;
}

const WEEKDAYS = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
const LEADS = ['same_day', 'days_1_3', 'days_4_7', 'days_8_14', 'days_15_more'];

/** «12.5»: `part` of `whole` in percent, one decimal, half up; null of nothing. */
export function percentText(part: bigint, whole: bigint): string | null {
  if (whole === 0n) return null;
  const size = whole < 0n ? -whole : whole;
  const up = part < 0n ? -part : part;
  const tenths = (up * 2000n + size) / (2n * size);
  const units = String(tenths / 10n);
  const text = tenths % 10n === 0n ? units : `${units}.${String(tenths % 10n)}`;
  return part < 0n !== whole < 0n && tenths !== 0n ? `-${text}` : text;
}

/** No-shows among those seen or not come (criterion 23). */
export const noShowRate = (seen: number, noShow: number): string | null =>
  percentText(BigInt(noShow), BigInt(seen + noShow));

/** Attendance by weekday and by how many days ahead the booking was made (criterion 57). */
export async function attendance(
  tx: Tx,
  s: ReportScope,
): Promise<{ byWeekday: ReportBreakdown[]; byLeadTime: ReportBreakdown[] }> {
  const { rows } = await tx.execute<{ kind: string; dow: number; lead: string; n: number }>(sql`
    with ${frame(s)}, ${appointmentEvents(s)}
    select kind, extract(dow from day)::int as dow, case when lead <= 0 then 'same_day'
        when lead <= 3 then 'days_1_3' when lead <= 7 then 'days_4_7'
        when lead <= 14 then 'days_8_14' else 'days_15_more' end as lead, count(*)::int as n
    from events where p = 'now' and kind <> 'walkIns' group by 1, 2, 3`);
  const table = (keys: readonly string[], of: (r: (typeof rows)[number]) => string) =>
    keys.map((key): ReportBreakdown => {
      const n = (kind: string) =>
        rows.reduce((sum, r) => sum + (r.kind === kind && of(r) === key ? r.n : 0), 0);
      const [seen, noShow] = [n('seen'), n('noShow')];
      return {
        key,
        booked: n('booked'),
        seen,
        cancelled: n('cancelled'),
        noShow,
        noShowRate: noShowRate(seen, noShow),
      };
    });
  return {
    // PostgreSQL counts from Sunday; the week here starts on Saturday.
    byWeekday: table(WEEKDAYS, (r) => WEEKDAYS[(r.dow + 1) % 7] ?? ''),
    byLeadTime: table(LEADS, (r) => r.lead),
  };
}
