// Shared shapes of prescriptions and issued documents (spec A-08 criteria 5–16, 21, 41; slice
// A-08-03; the A-08 screen contract's "Shared shapes"), apart from the routes so a visit, the drug
// search and the error envelope can carry them. Keys only; what a person typed or a list names is
// data. The check compares a drug with the recorded allergies and nothing else: no field here says
// or suggests that interactions or dose limits were looked at (criterion 16).
import { z } from 'zod';
import { Dose, Drug, DrugSource } from './clinical-drug-shapes.ts';
import { AllergySeverity } from './clinical-history-shapes.ts';
import { ClinicalAction, VisitDoctor } from './clinical-shapes.ts';

const Stamp = z.iso.datetime();

export const PRESCRIPTION_RULES = {
  linesMax: 15,
  adviceMax: 500,
  noteMax: 200,
  freeNameMax: 120,
  freeInstructionMax: 300,
  quantityMax: 9_999,
  /** An acknowledgement's reason. */
  reasonMax: 200,
  /** A cancelling's note. */
  cancelNoteMax: 200,
  templatesMax: 100,
  templateNameMax: 80,
  /** Per member. */
  issuesPerMinute: 30,
  /** Drugs offered as recent. */
  recentMax: 10,
} as const;

/** `2026-000123`: data, always isolated left to right on screen and paper. */
export const DocumentNumber = z
  .string()
  .regex(/^[2][0-9]{3}-[0-9]{6}$/)
  .meta({ id: 'DocumentNumber' });

export const FreeText = z
  .object({ name: z.string(), instruction: z.string() })
  .meta({ id: 'RxFreeText' });

/**
 * `computed`: from the dose and its duration (`@shifa/clinical-templates/instruction`), and null
 * while it cannot be counted; a number the doctor typed is never null.
 */
export const RxQuantity = z
  .object({ value: z.int().min(1).nullable(), computed: z.boolean() })
  .meta({ id: 'RxQuantity' });

/** What a line says, in a draft, a template and an issued document alike. */
const lineContent = {
  /** One of `drug` and `freeText`. */
  drug: Drug.nullable(),
  freeText: FreeText.nullable(),
  /** Null for free text only. */
  dose: Dose.nullable(),
  /** Null: none asked for. */
  quantity: RxQuantity.nullable(),
  note: z.string().nullable(),
  /** The Arabic line of the dose, or what was typed; empty while every field is open. */
  instruction: z.string(),
};
export const RxLineContent = z.object(lineContent).meta({ id: 'RxLineContent' });
export type RxLineContent = z.infer<typeof RxLineContent>;

/**
 * `clear`: compared with every recorded allergy and none found, never «safe». `related`: a group
 * that may share («قد يتشارك»). `unchecked`: «لم تُفحص تلقائيًا», with its cause.
 */
export const SafetyState = z
  .enum(['clear', 'match', 'related', 'unchecked'])
  .meta({ id: 'SafetyState' });
export type SafetyState = z.infer<typeof SafetyState>;

/**
 * `allergy_not_recorded`: the chart says nothing of allergies, so there was nothing to compare with.
 * `no_group`: the drug, or a substance in its name, is of no known group.
 * `list_hidden`: the drug or the allergen list is hidden, so names alone were compared.
 * `unknown_agent`: one of the recorded allergies is of no agent the lists know.
 */
export const UncheckedCause = z
  .enum(['free_text', 'no_group', 'allergy_not_recorded', 'list_hidden', 'unknown_agent'])
  .meta({ id: 'UncheckedCause' });
export type UncheckedCause = z.infer<typeof UncheckedCause>;

/** A recorded allergy a drug meets. */
export const SafetyAllergy = z
  .object({
    historyItemId: z.uuid(),
    agent: z.string(),
    reaction: z.string().nullable(),
    severity: AllergySeverity.nullable(),
    /** Moves with each change of the item, so a reason says which wording it answers. */
    revision: z.int().min(0),
  })
  .meta({ id: 'SafetyAllergy' });
export type SafetyAllergy = z.infer<typeof SafetyAllergy>;

/** Why the doctor goes on with a drug that meets an allergy; it answers those shown with it. */
export const Acknowledgement = z
  .object({ reason: z.string(), at: Stamp })
  .meta({ id: 'Acknowledgement' });

export const LineSafety = z
  .object({
    state: SafetyState,
    /** Only with `unchecked`. */
    cause: UncheckedCause.nullable(),
    /** Those met; empty with `clear` and `unchecked`. */
    allergies: z.array(SafetyAllergy),
    /** Null until given, and again once the drug meets another allergy. */
    acknowledgement: Acknowledgement.nullable(),
  })
  .meta({ id: 'LineSafety' });
export type LineSafety = z.infer<typeof LineSafety>;

/** Of a drug found by the search: the check's word alone, the allergies are on the draft. */
export const FoundSafety = z
  .object({ state: SafetyState, cause: UncheckedCause.nullable() })
  .meta({ id: 'FoundSafety' });

export const PrescriptionLine = z
  .object({
    id: z.uuid(),
    ...lineContent,
    safety: LineSafety,
    /** The same medicine is on another line; it warns and stops nothing. */
    duplicate: z.boolean(),
    /** From 1, the doctor's order. */
    position: z.int().min(1),
  })
  .meta({ id: 'PrescriptionLine' });
export type PrescriptionLine = z.infer<typeof PrescriptionLine>;

export const UncheckedLine = z
  .object({ lineId: z.uuid(), cause: UncheckedCause })
  .meta({ id: 'UncheckedLine' });
/** `not_recorded` is a state of its own, never "no allergy" (criterion 13). */
export const AllergyRecordState = z
  .enum(['recorded', 'none_known', 'not_recorded'])
  .meta({ id: 'AllergyRecordState' });
export type AllergyRecordState = z.infer<typeof AllergyRecordState>;

/** «الفحص التلقائي»: what was compared, what was not. */
export const SafetySummary = z
  .object({
    /** Line ids. */
    compared: z.array(z.uuid()),
    unchecked: z.array(UncheckedLine),
    /** Recorded agents no list knows, as they were typed. */
    agentsUnknown: z.array(z.string()),
    allergyState: AllergyRecordState,
    /** A list is hidden: groups were not compared. */
    namesOnly: z.boolean(),
  })
  .meta({ id: 'SafetySummary' });
export type SafetySummary = z.infer<typeof SafetySummary>;

export const ReplacedDocument = z
  .object({ documentId: z.uuid(), number: DocumentNumber })
  .meta({ id: 'ReplacedDocument' });

/** A draft. */
export const Prescription = z
  .object({
    id: z.uuid(),
    visitId: z.uuid(),
    version: z.int().min(1),
    lines: z.array(PrescriptionLine),
    advice: z.string().nullable(),
    safety: SafetySummary,
    /** The cancelled document it is written instead of. */
    replaces: ReplacedDocument.nullable(),
    updatedAt: Stamp,
    allowed: z.array(ClinicalAction),
  })
  .meta({ id: 'Prescription' });
export type Prescription = z.infer<typeof Prescription>;

export const DocumentKind = z
  // `dental_chart`: the mouth on paper (B-01-06); `dental_offer`: a priced offer (B-02-02). Neither is
  // ever shown in the patient's app. `dental_consent`: a consent to treatment (B-02-09), never in
  // reception's lists.
  .enum([
    'prescription',
    'sick_leave',
    'medical_report',
    'referral',
    'dental_chart',
    'dental_offer',
    'dental_consent',
  ])
  .meta({ id: 'DocumentKind' });
export type DocumentKind = z.infer<typeof DocumentKind>;
export const DocumentState = z.enum(['issued', 'cancelled']).meta({ id: 'DocumentState' });
export const DocumentCancelReason = z
  .enum(['wrong_content', 'wrong_dates', 'wrong_patient', 'other'])
  .meta({ id: 'DocumentCancelReason' });
export type DocumentCancelReason = z.infer<typeof DocumentCancelReason>;

export const DocumentCancelled = z
  .object({ at: Stamp, reasonKey: DocumentCancelReason, note: z.string().nullable() })
  .meta({ id: 'DocumentCancelled' });
export const DocumentRef = z
  .object({ id: z.uuid(), number: DocumentNumber })
  .meta({ id: 'DocumentRef' });
/** Of the PDF kept with the document; `pending` until the PDF service made it. */
export const StoredCopyState = z.enum(['pending', 'ready']).meta({ id: 'StoredCopyState' });
export const DocumentPrinted = z
  .object({ firstAt: Stamp, count: z.int().min(1) })
  .meta({ id: 'DocumentPrinted' });

/** An issued document in lists and cards: nothing of its content. */
export const DocumentHead = z
  .object({
    id: z.uuid(),
    kind: DocumentKind,
    number: DocumentNumber,
    state: DocumentState,
    issuedAt: Stamp,
    /** Who issued it; `active` false once they left the clinic: nobody cancels it then. */
    doctor: VisitDoctor,
    cancelled: DocumentCancelled.nullable(),
    replaces: DocumentRef.nullable(),
    replacedBy: DocumentRef.nullable(),
    storedCopy: StoredCopyState,
    /** Null until a print was asked for; its prints after a cancelling are counted too. */
    printed: DocumentPrinted.nullable(),
    allowed: z.array(ClinicalAction),
  })
  .meta({ id: 'DocumentHead' });
export type DocumentHead = z.infer<typeof DocumentHead>;

export const PrescriptionDraft = z
  .object({ id: z.uuid(), lineCount: z.int().min(0), updatedAt: Stamp })
  .meta({ id: 'PrescriptionDraft' });
export type PrescriptionDraft = z.infer<typeof PrescriptionDraft>;

/** The visit's card «وصفة»: a draft, or what was issued. One of the two. */
export const VisitPrescription = z
  .object({
    draft: PrescriptionDraft.nullable(),
    document: DocumentHead.nullable(),
    /** What the issued one names, as printed («Paracetamol 500 mg»); empty for a draft. */
    drugs: z.array(z.string()),
    /** With the draft: one that replaces is still written in a signed visit. The document has its own. */
    allowed: z.array(ClinicalAction),
  })
  .meta({ id: 'VisitPrescription' });
export type VisitPrescription = z.infer<typeof VisitPrescription>;

/** A line that stops the issue: with 409 `allergy_unacknowledged`. */
export const UnacknowledgedLine = z
  .object({ lineId: z.uuid(), state: SafetyState, allergies: z.array(SafetyAllergy) })
  .meta({ id: 'UnacknowledgedLine' });
export type UnacknowledgedLine = z.infer<typeof UnacknowledgedLine>;

// ---- What a line is sent as ----

/** Nor half of a surrogate pair, which PostgreSQL's JSON refuses. */
const noControl = (t: string) => !/\p{Cc}/u.test(t) && t.isWellFormed();
/** One line of text. */
export const rxText = (max: number) => z.string().trim().min(1).max(max).refine(noControl);

/** The platform list's key, or the clinic drug's id. */
export const DrugRef = z
  .strictObject({ source: DrugSource, id: z.string().regex(/^[a-z0-9-]{1,100}$/) })
  .refine(({ source, id }) => source === 'platform' || z.uuid().safeParse(id).success)
  .meta({ id: 'DrugRef' });
export type DrugRef = z.infer<typeof DrugRef>;

export const RxFreeTextInput = z
  .strictObject({
    name: rxText(PRESCRIPTION_RULES.freeNameMax),
    instruction: rxText(PRESCRIPTION_RULES.freeInstructionMax),
  })
  .meta({ id: 'RxFreeTextInput' });

/**
 * `computed`: the server counts it from the dose, and `value` is not read (null then where it cannot
 * be counted); otherwise the number the doctor typed (400 `not_countable` for what is not counted).
 */
export const RxQuantityInput = z
  .strictObject({
    value: z.int().min(1).max(PRESCRIPTION_RULES.quantityMax).nullable(),
    computed: z.boolean(),
  })
  .refine(({ value, computed }) => computed || value !== null)
  .meta({ id: 'RxQuantityInput' });

const lineInput = {
  drug: DrugRef.nullable(),
  freeText: RxFreeTextInput.nullable(),
  dose: Dose.nullable(),
  quantity: RxQuantityInput.nullable(),
  note: rxText(PRESCRIPTION_RULES.noteMax).nullable(),
};
interface LineSaid {
  readonly drug: unknown;
  readonly freeText: unknown;
  readonly dose: unknown;
  readonly quantity: unknown;
}
/** A drug or free text; free text says its own dose. */
const oneOf = ({ drug, freeText, dose, quantity }: LineSaid) =>
  (drug === null) !== (freeText === null) &&
  (freeText === null || (dose === null && quantity === null));

/** `id` is the client's own, kept with the line, so its acknowledgement stays with it. */
export const RxLineInput = z
  .strictObject({ id: z.uuid(), ...lineInput })
  .refine(oneOf)
  .meta({ id: 'RxLineInput' });
export type RxLineInput = z.infer<typeof RxLineInput>;

export const RxTemplateLineInput = z
  .strictObject(lineInput)
  .refine(oneOf)
  .meta({ id: 'RxTemplateLineInput' });
export type RxTemplateLineInput = z.infer<typeof RxTemplateLineInput>;
