// «عمولة الأطباء» (spec A-06 criteria 29, 53; A-06-01 gaps 59–62; slice A-06-07; screen contract
// rows `list`, `noRule`, `none`, `labFull`, `labPart`, `future`, `back`, `pctBad`): each doctor's
// commission rule per clinic. A rule is a percentage of collections from a date, with the lab cost
// deducted off, in full or by a percentage. No preset: a doctor with no rule earns zero until one
// exists, shown with what was collected on their lines since they joined. A rule starts on the
// first day of the current month in the clinic's zone or later; a doctor's first rule may start
// on the day they joined. Rules are never edited: a new one from a later date replaces it. The
// statement itself is A-12's. `billing.setup.manage` (support: read).
import { z } from 'zod';
import { RealDate } from './billing-dates.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { Money } from './money-shapes.ts';
import { CalendarDate } from './patient-input.ts';

/** The lab cost deducted before the percentage: not at all, in full, or a share of it. */
export const LabMode = z.enum(['off', 'full', 'percent']).meta({ id: 'LabMode' });
export type LabMode = z.infer<typeof LabMode>;

/** A percentage 0–100 with up to two decimals. */
const Pct = z.string().regex(/^\d{1,3}(\.\d{1,2})?$/);

export const CommissionRule = z
  .object({
    pct: z.string(),
    effectiveFrom: CalendarDate,
    lab: LabMode,
    /** With `lab: percent` only. */
    labPct: z.string().nullable(),
    byName: z.string().nullable(),
    at: z.iso.datetime(),
  })
  .meta({ id: 'CommissionRule' });
export type CommissionRule = z.infer<typeof CommissionRule>;

export const CommissionDoctor = z
  .object({
    memberId: z.uuid(),
    name: z.string(),
    specialty: z.string().nullable(),
    branchNames: z.array(z.string()),
    /** `YYYY-MM-DD` in the clinic's zone. */
    joinedAt: CalendarDate,
    /** The rule in force today, or null (none yet, or only a future one). */
    current: CommissionRule.nullable(),
    /** Newest first, future ones included. */
    history: z.array(CommissionRule),
    /** With no rule in force: what was collected on the doctor's lines since joining, per currency. */
    collectedSinceJoin: z.array(Money),
  })
  .meta({ id: 'CommissionDoctor' });

export type CommissionDoctor = z.infer<typeof CommissionDoctor>;

export const CommissionRules = z
  .object({ doctors: z.array(CommissionDoctor) })
  .meta({ id: 'CommissionRules' });
export type CommissionRules = z.infer<typeof CommissionRules>;

export const CommissionRuleRequest = z
  .strictObject({
    memberId: z.uuid(),
    pct: Pct,
    effectiveFrom: RealDate,
    lab: LabMode,
    labPct: Pct.optional(),
  })
  .meta({ id: 'CommissionRuleRequest' });
export type CommissionRuleRequest = z.infer<typeof CommissionRuleRequest>;

export const billingCommissionRules = defineContract({
  operationId: 'billingCommissionRules',
  method: 'GET',
  path: '/billing/commission-rules',
  summary: 'Each doctor’s commission rule and its history',
  responses: { 200: CommissionRules },
});

export const billingCommissionRuleCreate = defineContract({
  operationId: 'billingCommissionRuleCreate',
  method: 'POST',
  path: '/billing/commission-rules',
  summary: 'Set a doctor’s commission rule from a date',
  // 400 `pct_range`, `lab_pct_range`, `before_month_start`, `not_a_doctor`, `rule_date_taken`.
  request: { body: CommissionRuleRequest },
  responses: { 201: CommissionDoctor, 404: ErrorEnvelope },
});
