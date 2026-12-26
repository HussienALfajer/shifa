// `GET /billing/commission-rules` and `POST /billing/commission-rules` (spec A-06 criteria 29, 53;
// A-06-01 gaps 59–62; slice A-06-07; contract rows «عمولة الأطباء»): the owner's list of doctors
// with their rules, and a new rule for one doctor. Rules are append-only, one per member and date:
// a percentage 0–100 (400 `pct_range`), the lab cost off, in full or by a percentage given only
// then (400 `lab_pct_range`); from the day the doctor joined and after the last month whose
// statement is approved (400 `before_month_start`; OD-318), under the lock an approval takes too;
// a date already used answers 400 `rule_date_taken`. An unknown member is 404; a member without a
// doctor role 400 `not_a_doctor`. Audited `billing.commission_rule_set` (the member, the rule's
// id, date and lab mode).
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { CommissionDoctor, CommissionRuleRequest, CommissionRules } from '@shifa/contracts';
import { auditEvent, commissionRule } from '@shifa/db';
import { dec } from '@shifa/money';
import { sql } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { todayIn } from '../scheduling/index.ts';
import {
  COMMISSION_ZONE,
  doctorRows,
  doctorsView,
  earliestRuleDay,
  memberExists,
  rulesOf,
} from './commission-store.ts';
import { invalid } from './invoices-writes.ts';

const within = (pct: string) => dec(pct).lessThanOrEqualTo(100);

function checkPercents(body: CommissionRuleRequest): void {
  if (!within(body.pct)) throw invalid('body.pct', 'pct_range');
  const wants = body.lab === 'percent';
  if (
    wants !== (body.labPct !== undefined) ||
    (body.labPct !== undefined && !within(body.labPct))
  ) {
    throw invalid('body.labPct', 'lab_pct_range');
  }
}

@Injectable()
export class BillingCommissionService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  list(scope: RequestScope): Promise<CommissionRules> {
    return this.tenants.run(scope, async (tx) => ({
      doctors: await doctorsView(tx, await doctorRows(tx), todayIn(COMMISSION_ZONE, this.clock)),
    }));
  }

  set(
    scope: RequestScope,
    body: CommissionRuleRequest,
    requestId: string,
  ): Promise<CommissionDoctor> {
    return this.tenants.run(scope, async (tx) => {
      checkPercents(body);
      const [doctor] = await doctorRows(tx, [body.memberId]);
      if (!doctor) {
        if (!(await memberExists(tx, body.memberId))) throw new NotFoundException();
        throw invalid('body.memberId', 'not_a_doctor');
      }
      // One writer per doctor at a time: the date checks below read the rules this one adds to.
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext(${scope.tenantId}), hashtext(${`commission:${body.memberId}`}))`,
      );
      const today = todayIn(COMMISSION_ZONE, this.clock);
      const rules = await rulesOf(tx, [body.memberId]);
      // An approved month keeps the rules it was approved with; the ones after it may be corrected.
      if (body.effectiveFrom < (await earliestRuleDay(tx, doctor))) {
        throw invalid('body.effectiveFrom', 'before_month_start');
      }
      if (rules.some((r) => r.effectiveFrom === body.effectiveFrom)) {
        throw invalid('body.effectiveFrom', 'rule_date_taken');
      }
      const [added] = await tx
        .insert(commissionRule)
        .values({
          tenantId: scope.tenantId,
          memberId: body.memberId,
          pct: body.pct,
          effectiveFrom: body.effectiveFrom,
          labMode: body.lab,
          labPct: body.labPct ?? null,
          createdBy: scope.userId,
          createdAt: this.clock.now(),
        })
        .returning({ id: commissionRule.id });
      await tx.insert(auditEvent).values({
        tenantId: scope.tenantId,
        actorId: scope.userId,
        targetId: body.memberId,
        event: 'billing.commission_rule_set',
        requestId,
        data: { ruleId: added?.id ?? null, effectiveFrom: body.effectiveFrom, lab: body.lab },
      });
      const [view] = await doctorsView(tx, [doctor], today);
      if (!view) throw new NotFoundException();
      return view;
    });
  }
}
