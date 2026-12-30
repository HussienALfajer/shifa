// A consent to treatment as a member reads it (spec B-02c criteria 1, 5, 7–13; slice B-02-09; the B-02
// screen contract's `Consent`). What it names and says is frozen when it is started; how long it covers
// is computed when it is read. Nothing here is ever part of reception's answers (`DeskPlan`).
import { z } from 'zod';
import { DocumentNumber } from './clinical-prescription-shapes.ts';
import { MouthArea, ToothNumber } from './clinical-teeth-shapes.ts';
import { ConsentStanding } from './dental-charge-shapes.ts';
import { ConsentKind } from './dental-service-shapes.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();

export const CONSENT_RULES = {
  titleMax: 120,
  partMax: 2_000,
  statementMax: 1_000,
  lineMax: 500,
  reasonMax: 500,
  nameMax: 120,
  /** Treatments one signature covers. */
  itemsMax: 30,
  /** Signatures and texts of one member. */
  writesPerMinute: 30,
} as const;

/** What a person types; PostgreSQL text holds no NUL character. */
export const plainText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((t) => !t.includes('\u0000'));

/** What a text says between its title and the statement to sign, in the order the patient reads it. */
export const ConsentParts = z
  .object({
    what: z.string(),
    benefits: z.string(),
    /** One risk on each line. */
    risks: z.string(),
    alternatives: z.string(),
    /** What happens without it. */
    without: z.string(),
  })
  .meta({ id: 'ConsentParts' });
export type ConsentParts = z.infer<typeof ConsentParts>;
/** `clinic`: written there, and not reviewed by Shifa. */
export const ConsentTextSource = z.enum(['clinic', 'shifa']).meta({ id: 'ConsentTextSource' });
const words = { title: z.string(), parts: ConsentParts, statement: z.string() };
export const ConsentWords = z
  .object({
    source: ConsentTextSource,
    /** `3` of the clinic's own, `2026.1` of Shifa's. */
    version: z.string(),
    ...words,
  })
  .meta({ id: 'ConsentWords' });
export type ConsentWords = z.infer<typeof ConsentWords>;

/** A treatment as it was named when the consent was started. */
export const ConsentTreatment = z
  .object({ name: z.string(), teeth: z.array(ToothNumber), area: MouthArea.nullable() })
  .meta({ id: 'ConsentTreatment' });
export type ConsentTreatment = z.infer<typeof ConsentTreatment>;

/** Whom the signer is to the patient. Under 18 only the first three sign. */
export const SignerRelation = z
  .enum(['father', 'mother', 'guardian', 'spouse', 'child', 'sibling', 'relative'])
  .meta({ id: 'SignerRelation' });
export type SignerRelation = z.infer<typeof SignerRelation>;
/** Why an adult does not sign for themselves. */
export const WhyNotPatient = z
  .enum(['cannot_write', 'cannot_see', 'too_ill', 'cannot_decide'])
  .meta({ id: 'WhyNotPatient' });
export type WhyNotPatient = z.infer<typeof WhyNotPatient>;
export const ConsentSigner = z
  .object({
    name: z.string(),
    /** Null: the patient. */
    relation: SignerRelation.nullable(),
    whyNotPatient: WhyNotPatient.nullable(),
  })
  .meta({ id: 'ConsentSigner' });
export type ConsentSigner = z.infer<typeof ConsentSigner>;

export const ConsentState = z
  .enum(['draft', 'with_patient', 'signed', 'on_paper', 'refused', 'withdrawn', 'cancelled'])
  .meta({ id: 'ConsentState' });
export type ConsentState = z.infer<typeof ConsentState>;
export const ConsentAction = z
  .enum(['hand_over', 'print', 'attach_paper', 'refuse', 'withdraw', 'cancel'])
  .meta({ id: 'ConsentAction' });
export type ConsentAction = z.infer<typeof ConsentAction>;

export const Consent = z
  .object({
    id: z.uuid(),
    version: z.int().min(1),
    patientId: z.uuid(),
    kind: ConsentKind,
    state: ConsentState,
    /** Once signed, on a screen or on paper; and of a refusal that was signed. */
    number: DocumentNumber.nullable(),
    items: z.array(ConsentTreatment),
    /** Null: on a paper of the clinic's own, whose text is not here. */
    text: ConsentWords.nullable(),
    /** The dentist's own line for this patient. */
    line: z.string().nullable(),
    startedAt: Stamp,
    signedBy: ConsentSigner.nullable(),
    /** When it was signed on a screen; null of a paper, whose day is `signedOn`. */
    signedAt: Stamp.nullable(),
    /** The day it was signed, on a screen or on paper; it stays when the consent is taken back. */
    signedOn: CalendarDate.nullable(),
    /** The day it was signed, refused, withdrawn or cancelled; null while it is none of them. */
    on: CalendarDate.nullable(),
    /** The last day it covers, itself included; null: no limit, or it covers nothing. */
    validUntil: CalendarDate.nullable(),
    dentistName: z.string(),
    /** Who was with the patient when it was signed. */
    presentName: z.string().nullable(),
    documentId: z.uuid().nullable(),
    /**
     * The attachment that shows the signed paper. Null with `on_paper`: its photo was hidden since, and
     * the consent covers nothing until another is signed.
     */
    photoId: z.uuid().nullable(),
    /** Of a refusal, a withdrawal or a cancelling. */
    reason: z.string().nullable(),
    allowed: z.array(ConsentAction),
  })
  .meta({ id: 'Consent' });
export type Consent = z.infer<typeof Consent>;

/** How a treatment that needs a consent stands: `signed`, or the word the question says. */
export const ConsentWord = z
  .enum(['signed', ...ConsentStanding.options])
  .meta({ id: 'ConsentWord' });
export type ConsentWord = z.infer<typeof ConsentWord>;
/** Of a treatment of a plan; what was kept when it was done stays. */
export const PlanItemConsent = z
  .object({
    word: ConsentWord,
    /** The day it was signed, refused or withdrawn; null with `none`. */
    on: CalendarDate.nullable(),
  })
  .meta({ id: 'PlanItemConsent' });
export type PlanItemConsent = z.infer<typeof PlanItemConsent>;

/** A consent in the timeline and in a tooth's history. */
export const ConsentBrief = z
  .object({
    id: z.uuid(),
    kind: ConsentKind,
    state: ConsentState,
    on: CalendarDate.nullable(),
  })
  .meta({ id: 'ConsentBrief' });
export type ConsentBrief = z.infer<typeof ConsentBrief>;
export const ToothConsent = z
  .object({
    ...ConsentBrief.shape,
    number: DocumentNumber.nullable(),
    /** The teeth it names. */
    teeth: z.array(ToothNumber),
    recordIds: z.array(z.uuid()),
  })
  .meta({ id: 'ToothConsent' });
export type ToothConsent = z.infer<typeof ToothConsent>;

/** What was kept with work that was done without a consent in order (criterion 12): who, and when. */
export const WorkWithoutConsent = z
  .object({
    /** The work on the chart. */
    recordIds: z.array(z.uuid()),
    word: ConsentStanding,
    /** Of the consent the word speaks of; null with `none`. */
    on: CalendarDate.nullable(),
    /** They were told and went on; false: it was recorded where nobody could be asked. */
    wentOn: z.boolean(),
    byName: z.string().nullable(),
    at: Stamp,
  })
  .meta({ id: 'WorkWithoutConsent' });
export type WorkWithoutConsent = z.infer<typeof WorkWithoutConsent>;

/** What an issued consent prints, beside the clinic, the dentist and the patient of every document. */
export const ConsentPaper = z
  .object({
    kind: ConsentKind,
    text: ConsentWords.nullable(),
    items: z.array(ConsentTreatment),
    line: z.string().nullable(),
    /** `blank`: printed to be signed by hand. */
    how: z.enum(['blank', 'screen', 'paper', 'refused']).meta({ id: 'ConsentPaperHow' }),
    signedBy: ConsentSigner.nullable(),
    /** On a screen; in UTC. */
    signedAt: Stamp.nullable(),
    signedOn: CalendarDate.nullable(),
    presentName: z.string().nullable(),
    /** What the patient said when they refused. */
    reason: z.string().nullable(),
  })
  .meta({ id: 'ConsentPaper' });
export type ConsentPaper = z.infer<typeof ConsentPaper>;
