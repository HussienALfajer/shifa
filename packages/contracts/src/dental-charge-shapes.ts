// What «تم اليوم» charges (spec B-02b criteria 1, 5–7; slice B-02-07; the screen contract's «Done»
// row), a part of a tooth command and of its answer.
// * Only a command with `ask` is ever asked anything back; without it the work is always recorded.
// * Money is absent for a member who does not hold `billing.view` in the visit's branch.
import { PLAN_LIMITS } from '@shifa/dental-plans/kinds';
import { z } from 'zod';
import { ToothNumber } from './clinical-teeth-shapes.ts';
import { Money } from './money-shapes.ts';

/**
 * What a part of the work is charged as: a treatment of a plan, one of the price list, or nothing
 * («دون حساب»). `count`: how many of its unit were done; absent: as many as the records make.
 */
export const ToothCharge = z
  .strictObject({
    planItemId: z.uuid().optional(),
    serviceId: z.uuid().optional(),
    free: z.literal(true).optional(),
    count: z.int().min(1).max(PLAN_LIMITS.count).optional(),
  })
  .refine((c) => [c.planItemId, c.serviceId, c.free].filter((v) => v !== undefined).length === 1)
  .meta({ id: 'ToothCharge' });
export type ToothCharge = z.infer<typeof ToothCharge>;
/**
 * One command can carry out several treatments: each one of a plan is named once, and at most one
 * other says what the rest of the work is. What none of them covers is charged as without `ask`.
 */
export const ToothCharges = z
  .array(ToothCharge)
  .min(1)
  .max(PLAN_LIMITS.items)
  .refine((all) => {
    const planned = all.flatMap((c) => c.planItemId ?? []);
    return new Set(planned).size === planned.length && all.length - planned.length <= 1;
  });
/** The patient's consent as it stands; `went_on`: the dentist was told and went on. */
export const ConsentStanding = z
  .enum(['none', 'refused', 'withdrawn', 'old'])
  .meta({ id: 'ConsentStanding' });
export const ConsentAnswer = z.enum(['went_on']).meta({ id: 'ConsentAnswer' });

/**
 * `added`: a line on the visit's draft. `in_agreement`: paid by installments, charged before. `free`:
 * «دون حساب». `waits_for_price` and `waits_for_review`: in «حسابات تحتاج مراجعة». `line_removed`: the
 * work was taken back and its line with it.
 */
export const ToothChargeHow = z
  .enum(['added', 'in_agreement', 'free', 'waits_for_price', 'waits_for_review', 'line_removed'])
  .meta({ id: 'ToothChargeHow' });
export type ToothChargeHow = z.infer<typeof ToothChargeHow>;
export const AppliedToothCharge = z
  .object({
    how: ToothChargeHow,
    /** Null: of no plan. */
    planItemId: z.uuid().nullable(),
    /** Null: on no invoice. */
    invoiceId: z.uuid().nullable(),
    lineId: z.uuid().nullable(),
    /** What the line costs now; null: no line. */
    amount: Money.nullable().optional(),
  })
  .meta({ id: 'AppliedToothCharge' });
export type AppliedToothCharge = z.infer<typeof AppliedToothCharge>;

/** A treatment the work may be charged as: of a plan, or of the price list. */
export const ToothChargeOption = z
  .object({
    planItemId: z.uuid().nullable(),
    planName: z.string().nullable(),
    serviceId: z.uuid(),
    name: z.string(),
    /** The teeth of the work it would be the charge of. */
    teeth: z.array(ToothNumber),
    /** How many of its unit the work makes. */
    count: z.int().min(1),
    /** How many the plan has; null: of no plan. */
    planned: z.int().min(1).nullable(),
    /** The patient said yes to it; null: of no plan. */
    accepted: z.boolean().nullable(),
    /** Its price is on an invoice already: nothing but extra units is charged. */
    inAgreement: z.boolean(),
    unitPrice: Money.optional(),
    /** Of `count` units, after its discount. */
    amount: Money.optional(),
  })
  .meta({ id: 'ToothChargeOption' });
export type ToothChargeOption = z.infer<typeof ToothChargeOption>;
