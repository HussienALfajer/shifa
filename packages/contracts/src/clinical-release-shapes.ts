// What the patient sees of one paper, file or summary, as every answer shows it to the clinic (spec
// A-11b criteria 21 to 24; slice A-11b-03). The routes: clinical-releases.ts.
import { z } from 'zod';
import { AttachmentSummary } from './clinical-attachment-shapes.ts';
import { DocumentHead } from './clinical-prescription-shapes.ts';

const Stamp = z.iso.datetime();

/** `hidden`: not shown, ever; `waiting_account`: shown once the chart is linked to an account. */
export const ReleaseState = z
  .enum(['hidden', 'waiting_account', 'shown', 'withdrawn'])
  .meta({ id: 'ReleaseState' });
export type ReleaseState = z.infer<typeof ReleaseState>;
/** `by_itself`: at the issue, or taken back by a cancelling. */
export const ReleaseHow = z.enum(['by_itself', 'by_doctor']).meta({ id: 'ReleaseHow' });
export type ReleaseHow = z.infer<typeof ReleaseHow>;
/** `edit`: a summary that was sent; `show` of a summary sends it. */
export const ReleaseAction = z.enum(['show', 'hide', 'edit']).meta({ id: 'ReleaseAction' });
export type ReleaseAction = z.infer<typeof ReleaseAction>;
/** Whether the chart is linked to an account of the app. */
export const PatientAppAccount = z.enum(['none', 'linked']).meta({ id: 'PatientAppAccount' });
export type PatientAppAccount = z.infer<typeof PatientAppAccount>;

export const Release = z
  .object({
    state: ReleaseState,
    /** The three are null before anything was decided (`version` 0). */
    how: ReleaseHow.nullable(),
    at: Stamp.nullable(),
    /** Who decided it; also null when they are no longer a member. */
    byName: z.string().nullable(),
    /** When the patient opened this version, and an earlier one. */
    openedAt: Stamp.nullable(),
    earlierOpenedAt: Stamp.nullable(),
    version: z.int().min(0),
    allowed: z.array(ReleaseAction),
  })
  .meta({ id: 'Release' });
export type Release = z.infer<typeof Release>;

/** What an issue answers: the document's head and what the patient sees of it. */
export const IssuedDocument = DocumentHead.extend({ release: Release }).meta({
  id: 'IssuedDocument',
});
export type IssuedDocument = z.infer<typeof IssuedDocument>;
export const ReleasedAttachment = AttachmentSummary.extend({ release: Release }).meta({
  id: 'ReleasedAttachment',
});
export type ReleasedAttachment = z.infer<typeof ReleasedAttachment>;

/** «يظهر في تطبيق المريض» before the press of the issue. */
export const releaseOffer = {
  /** Whether it appears by itself: the owner's kinds, once the clinic's app began. */
  appDefault: z.boolean(),
  account: PatientAppAccount,
};
