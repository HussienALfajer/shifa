// The follow-up a doctor means (spec A-09 criteria 9, 39; slice A-09-03): what they picked in the
// visit, or what a plan bundle proposed, kept whether or not anything is booked. The newest of the
// two counts; undoing a bundle brings back what stood before it. Saving never moves the visit's
// version, so it works after signing as booking does, and the last save wins.
import { Inject, Injectable } from '@nestjs/common';
import type {
  FollowUpInterval,
  PlanFollowUpRequest,
  PlanFollowUpResult,
  VisitPlannedFollowUp,
} from '@shifa/contracts';
import { planBundleApplication, type Tx, visitFollowUpPlan } from '@shifa/db';
import { type SQL, sql } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { appointmentBranch, wallClockOf } from '../scheduling/index.ts';
import { dayAfter } from './follow-ups.ts';
import { assertOwn, type ClinicalWho, readable } from './visit-access.ts';
import { auditVisit, heldCommand, keepCommand, lockVisit, type VisitRow } from './visit-store.ts';

/**
 * A subquery in brackets, a row per visit whose follow-up was ever picked or proposed: `tenant_id`,
 * `visit_id`, `after` and `due_on` (both null once removed) and `set_at`. `visitId` narrows it.
 */
export function plannedFollowUps(visitId?: string): SQL {
  const only = (column: SQL) => (visitId === undefined ? sql`true` : sql`${column} = ${visitId}`);
  return sql`(
    select distinct on (p.visit_id) p.tenant_id, p.visit_id, p.after, p.due_on, p.set_at
    from (
      select b.tenant_id, b.visit_id, b.follow_up as after, b.follow_up_on as due_on,
        b.applied_at as set_at, b.id
      from ${planBundleApplication} b
      where b.undone_at is null and b.follow_up_on is not null and ${only(sql`b.visit_id`)}
      union all
      select f.tenant_id, f.visit_id, f.interval, f.due_on, f.set_at, f.id
      from ${visitFollowUpPlan} f
      where ${only(sql`f.visit_id`)}
    ) p
    order by p.visit_id, p.set_at desc, p.id desc
  )`;
}

/** The follow-up meant in the visit now, or null. */
export async function plannedFollowUpOf(
  tx: Tx,
  visitId: string,
): Promise<VisitPlannedFollowUp | null> {
  const { rows } = await tx.execute<{ after: FollowUpInterval | null; due_on: string | null }>(
    sql`select plan.after, plan.due_on::text as due_on from ${plannedFollowUps(visitId)} plan`,
  );
  const [plan] = rows;
  return plan?.after && plan.due_on ? { interval: plan.after, date: plan.due_on } : null;
}

@Injectable()
export class FollowUpPlans {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
  ) {}

  plan(
    who: ClinicalWho,
    visitId: string,
    { commandId, interval, date }: PlanFollowUpRequest,
    requestId: string,
  ): Promise<PlanFollowUpResult> {
    const { tenantId, userId } = who.scope;
    const hash = this.hashes.of([visitId, interval, interval === 'other' ? date : null]);
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      const visit = await readable(tx, who, await lockVisit(tx, visitId));
      assertOwn(who, visit);
      if (command) {
        const same =
          command.kind === 'follow_up_plan' &&
          command.userId === userId &&
          command.result.body === hash;
        if (!same) throw new ApiError(409, 'command_id_taken');
        return { plannedFollowUp: await plannedFollowUpOf(tx, visitId) };
      }
      const dueOn = interval === null ? null : await this.#dueOn(tx, visit.row, interval, date);
      const at = this.clock.now();
      await tx
        .insert(visitFollowUpPlan)
        .values({ tenantId, visitId, interval, dueOn, setBy: userId, setAt: at });
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'follow_up_plan',
        targetId: visitId,
        result: { body: hash },
        userId,
      });
      const actor = { tenantId, userId, requestId, at };
      const { patientId } = visit.row;
      await auditVisit(tx, actor, 'clinical.follow_up_planned', visitId, { patientId, interval });
      return { plannedFollowUp: await plannedFollowUpOf(tx, visitId) };
    });
  }

  /** A usual interval's day counted from the visit's; `other` names its own, after the visit's. */
  async #dueOn(
    tx: Tx,
    row: VisitRow,
    interval: FollowUpInterval,
    date: string | undefined,
  ): Promise<string> {
    const branch = await appointmentBranch(tx, row.branchId);
    if (!branch) throw new Error('a visit without its branch');
    const day = wallClockOf(row.createdAt, branch.timeZone).date;
    if (interval !== 'other') return dayAfter(day, interval);
    if (date === undefined || date <= day) {
      throw new RequestValidationError([{ path: 'body.date', code: 'custom', reason: 'past' }]);
    }
    return date;
  }
}
