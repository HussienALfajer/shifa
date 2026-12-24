// The follow-ups a doctor set and nobody booked (spec A-12 criterion 25; spec A-09 criteria 9, 39):
// one read for the report «المتابعات» and for A-09's «متابعات لم تُحجز», as SQL each caller filters
// by branch, doctor and date. No clinical text: the visit, its patient, doctor, branch and date.
// * Today only an applied plan bundle keeps the date a doctor meant; the interval picked in the
//   visit is lost when nothing is booked. A-09-03 stores it and adds it to `planned` below.
// * It counts as booked once the visit had a follow-up booked, whatever became of it, or once the
//   patient has a later appointment with that doctor that is not cancelled.
import { appointment, planBundleApplication, visit, visitFollowUp } from '@shifa/db';
import { type SQL, sql } from 'drizzle-orm';

/**
 * A subquery in brackets with `visit_id`, `patient_id`, `member_id`, `branch_id`, `due_on` (date);
 * run in the clinic's transaction.
 */
export function unbookedFollowUps(): SQL {
  return sql`(
    select planned.visit_id, planned.patient_id, planned.member_id, planned.branch_id, planned.due_on
    from (
      select distinct on (b.visit_id) b.visit_id, v.tenant_id, v.patient_id,
        v.doctor_member_id as member_id, v.branch_id, b.follow_up_on as due_on, b.applied_at as set_at
      from ${planBundleApplication} b
      join ${visit} v on v.tenant_id = b.tenant_id and v.id = b.visit_id and v.discarded_at is null
      where b.undone_at is null and b.follow_up_on is not null
      order by b.visit_id, b.applied_at desc, b.id desc
    ) planned
    where not exists (
      select 1 from ${visitFollowUp} f
      where f.tenant_id = planned.tenant_id and f.visit_id = planned.visit_id
    ) and not exists (
      select 1 from ${appointment} a
      where a.tenant_id = planned.tenant_id and a.patient_id = planned.patient_id
        and a.member_id = planned.member_id and a.status <> 'cancelled'
        and a.starts_at > planned.set_at
    )
  )`;
}
