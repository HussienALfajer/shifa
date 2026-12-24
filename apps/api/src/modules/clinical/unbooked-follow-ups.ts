// The follow-ups a doctor set and nobody booked (spec A-12 criterion 25; spec A-09 criteria 9, 39):
// one read for the report «المتابعات» and for A-09's «متابعات لم تُحجز», as SQL each caller filters
// by branch, doctor and date. No clinical text: the visit, its patient, doctor, branch and date.
// * What a doctor meant is the newest of the interval picked in the visit and a plan bundle's
//   (follow-up-plans.ts); one they removed is left out.
// * It counts as booked once the visit had a follow-up booked, whatever became of it, or once the
//   patient has a later appointment with that doctor that is not cancelled.
import { appointment, visit, visitFollowUp } from '@shifa/db';
import { type SQL, sql } from 'drizzle-orm';
import { plannedFollowUps } from './follow-up-plans.ts';

/**
 * A subquery in brackets with `visit_id`, `patient_id`, `member_id`, `branch_id`, `due_on` (date);
 * run in the clinic's transaction.
 */
export function unbookedFollowUps(): SQL {
  return sql`(
    select planned.visit_id, v.patient_id, v.doctor_member_id as member_id, v.branch_id,
      planned.due_on
    from ${plannedFollowUps()} planned
    join ${visit} v on v.tenant_id = planned.tenant_id and v.id = planned.visit_id
      and v.discarded_at is null
    where planned.due_on is not null and not exists (
      select 1 from ${visitFollowUp} f
      where f.tenant_id = planned.tenant_id and f.visit_id = planned.visit_id
    ) and not exists (
      select 1 from ${appointment} a
      where a.tenant_id = planned.tenant_id and a.patient_id = v.patient_id
        and a.member_id = v.doctor_member_id and a.status <> 'cancelled'
        and a.starts_at > planned.set_at
    )
  )`;
}
