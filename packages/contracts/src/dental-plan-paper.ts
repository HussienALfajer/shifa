// A priced offer on paper (spec B-02a criterion 14): frozen when it is issued, so no later change of
// the list, the chart or the plan reaches it. It says nothing of a diagnosis.
import { z } from 'zod';
import { MouthArea, ToothNumber } from './clinical-teeth-shapes.ts';
import { PlanChoice, PlanPhase } from './dental-plan-shapes.ts';
import { TreatmentPer } from './dental-services.ts';
import { BillingCurrency, Money } from './money-shapes.ts';
import { CalendarDate } from './patient-input.ts';

export const PaperTreatment = z
  .object({
    /** Its place in `phases[]`. */
    phase: z.int().min(0),
    name: z.string(),
    teeth: z.array(ToothNumber),
    area: MouthArea.nullable(),
    per: TreatmentPer,
    count: z.int().min(1),
    unitPrice: Money,
    /** All that was taken off. */
    discount: Money,
    net: Money,
    choice: PlanChoice.nullable(),
    /** Accepted before this offer, at this price: not asked again. */
    accepted: z.boolean(),
  })
  .meta({ id: 'PaperTreatment' });
export type PaperTreatment = z.infer<typeof PaperTreatment>;
export const PaperTotal = z
  .object({ currency: BillingCurrency, before: Money, net: Money })
  .meta({ id: 'PaperTotal' });
export const PlanPaper = z
  .object({
    /** The last day, itself included. */
    validUntil: CalendarDate,
    phases: z.array(PlanPhase),
    items: z.array(PaperTreatment),
    /** With the recommended one of several choices. */
    totals: z.array(PaperTotal),
  })
  .meta({ id: 'PlanPaper' });
export type PlanPaper = z.infer<typeof PlanPaper>;
