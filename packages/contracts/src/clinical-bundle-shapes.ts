// Shared shapes of plan bundles, «باقات الخطة» (spec A-08 criteria 17, 18, 45, 46; slice A-08-05), apart
// from the routes so a visit can name the bundles applied to it.
import { z } from 'zod';
import { FollowUpInterval } from './clinical-shapes.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();

/** «متابعة بعد أسبوع»: one of the usual intervals. */
export const BundleFollowUp = FollowUpInterval.exclude(['other']).meta({ id: 'BundleFollowUp' });
export type BundleFollowUp = z.infer<typeof BundleFollowUp>;

/** The follow-up a bundle proposes, counted from the visit's day; nothing is booked. */
export const PlannedFollowUp = z
  .object({ interval: BundleFollowUp, date: CalendarDate })
  .meta({ id: 'PlannedFollowUp' });
export type PlannedFollowUp = z.infer<typeof PlannedFollowUp>;

/** A bundle applied to the visit and not undone. */
export const AppliedBundle = z
  .object({
    /** Sent to undo it. */
    applicationId: z.uuid(),
    /** The bundle's name then. */
    name: z.string(),
    appliedAt: Stamp,
    /** Null when the bundle had none, or it was not ticked. The last one of a visit counts. */
    followUp: PlannedFollowUp.nullable(),
  })
  .meta({ id: 'AppliedBundle' });
export type AppliedBundle = z.infer<typeof AppliedBundle>;
