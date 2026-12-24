// A doctor's commission rule on the wire (slice A-06-07), apart from its routes so the error envelope
// can carry a statement (A-12-03) without an import cycle.
import { z } from 'zod';
import { CalendarDate } from './patient-input.ts';

/** The lab cost deducted before the percentage: not at all, in full, or a share of it. */
export const LabMode = z.enum(['off', 'full', 'percent']).meta({ id: 'LabMode' });
export type LabMode = z.infer<typeof LabMode>;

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
