// The mouth as a patient gets it, in the app and on a printed `dental_chart` (spec B-01b criteria 6,
// 12, 13; slice B-01-06). A copy of one day in ready Arabic sentences: nothing recorded later, and no
// later wording, changes one that was sent. It never holds a note, a diagnosis, a wrong record,
// another author or a price.
import { FOUND_KINDS, HAS_KINDS, LISTENERS, PLAN_KINDS } from '@shifa/dental-chart';
import { z } from 'zod';
import { ToothNumber, ToothSurface } from './clinical-teeth-shapes.ts';
import { CalendarDate } from './patient-input.ts';

/** Whom it speaks to: the patient, or the parent of a child whose sex is recorded. */
export const MouthListener = z.enum(LISTENERS).meta({ id: 'MouthListener' });
export const MouthGap = z.enum(['missing', 'extracted']).meta({ id: 'MouthGap' });
export const MouthBridge = z.enum(['existing', 'planned']).meta({ id: 'MouthBridge' });

/** What a drawing lays on the tooth. */
export const ToothMarks = z
  .object({
    fill: z.array(ToothSurface),
    caries: z.array(ToothSurface),
    planFill: z.array(ToothSurface),
    crown: z.boolean(),
    crownPlan: z.boolean(),
    canal: z.boolean(),
    canalPlan: z.boolean(),
    implant: z.boolean(),
    implantPlan: z.boolean(),
    /** It hangs in a bridge. */
    pontic: z.boolean(),
    bridge: MouthBridge.nullable(),
    /** No tooth stands here, and why. */
    gone: MouthGap.nullable(),
    /** To be extracted. */
    out: z.boolean(),
  })
  .meta({ id: 'ToothMarks' });

export const FoundKind = z.enum(FOUND_KINDS).meta({ id: 'FoundKind' });
export const HasKind = z.enum(HAS_KINDS).meta({ id: 'HasKind' });
export const PlanKind = z.enum(PLAN_KINDS).meta({ id: 'PlanKind' });
/** The mark of the legend beside each of the three lists. */
export const MouthCopyKinds = z
  .object({ found: FoundKind, has: HasKind, plan: PlanKind })
  .meta({ id: 'MouthCopyKinds' });

export const MouthCopyTooth = z
  .object({
    tooth: ToothNumber,
    /** An extra tooth beside it: it has its words and no drawing. */
    beside: z.boolean(),
    /** «ضرس تحت، يمينك». */
    place: z.string(),
    marks: ToothMarks,
    kinds: MouthCopyKinds,
    /** Something was found that has no shape of its own on the drawing. */
    dot: FoundKind.nullable(),
    found: z.array(z.string()),
    has: z.array(z.string()),
    plan: z.array(z.string()),
    /** All of it in sentences; empty where nothing is recorded. */
    words: z.string(),
  })
  .meta({ id: 'MouthCopyTooth' });
/** What is for the whole mouth or an arch: scaling, a denture. */
export const MouthCopyWide = z
  .object({ text: z.string(), kind: z.enum(['has', 'plan']).meta({ id: 'MouthCopyWideKind' }) })
  .meta({ id: 'MouthCopyWide' });

export const MouthCopy = z
  .object({
    /** The day of the mouth it shows. */
    takenOn: CalendarDate,
    doctorName: z.string(),
    clinicName: z.string(),
    to: MouthListener,
    /** Every tooth that stands, from the patient's right to left, the upper ones first. */
    teeth: z.array(MouthCopyTooth),
    whole: z.array(MouthCopyWide),
  })
  .meta({ id: 'MouthCopy' });
export type MouthCopy = z.infer<typeof MouthCopy>;
