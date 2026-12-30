// The dental chart in the visit (spec B-01a; slice B-01-02; the B-01 screen contract's «The mouth in
// the visit» rows).
// * Commands run in order in one transaction, each decided alone: `applied` or `refused`, never
//   half of one. Refusals are answers (200), because the others of the same request are written.
// * Tooth numbers, items and words travel in bodies only, never in a URL.
// * Writing needs the clinic's `pack.dental` (403 `feature_unavailable`) and a visit of a verified
//   dentist: their own draft, or `dental.chart.assist` in it.
import {
  FAVOURITES_MAX,
  isFavourite,
  type CommandKind as Kind,
  MILK_TEETH,
} from '@shifa/dental-chart';
import { PLAN_LIMITS } from '@shifa/dental-plans/kinds';
import { z } from 'zod';
import { RealDate } from './billing-dates.ts';
import { AttachmentSummary } from './clinical-attachment-shapes.ts';
import {
  BridgeRole,
  DentalDiagnosisList,
  Dentition,
  ExtractionReason,
  MouthArea,
  MouthWriting,
  mouthMerges,
  mouthRecords,
  mouthState,
  ToothCommandKind,
  ToothDetail,
  ToothDiagnosisKind,
  ToothImpossible,
  ToothItem,
  ToothNumber,
  ToothStatus,
  ToothSurface,
  ToothVersion,
} from './clinical-teeth-shapes.ts';
import { VisitParams } from './clinical-visits.ts';
import { defineContract } from './define.ts';
import {
  AppliedToothCharge,
  ConsentAnswer,
  ConsentStanding,
  ToothCharge,
  ToothChargeOption,
} from './dental-charge-shapes.ts';
import { ToothConsent, WorkWithoutConsent } from './dental-consent-shapes.ts';
import { ConsentKind } from './dental-service-shapes.ts';
import { ErrorEnvelope } from './errors.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();
/** In a living person's time: a year typed short is no date. */
const DoneOn = RealDate.refine((day) => day >= '1900-01-01');

export const TEETH_RULES = {
  /** Commands in one request. */
  commandsMax: 50,
  /** Places in one `add`: a whole mouth of teeth. */
  partsMax: 52,
  /** Earlier commands and ended records one command may name. */
  namedMax: 200,
  noteMax: 300,
  diagnosisMax: 200,
  wrongReasonMax: 200,
  detailMax: 80,
  extractionReasonMax: 80,
} as const;

/** PostgreSQL text holds no NUL character. */
const typed = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((t) => !t.includes('\u0000'));
const distinct = <T>(all: readonly T[], keyOf: (item: T) => unknown = (item) => item) =>
  new Set(all.map(keyOf)).size === all.length;
const ids = z
  .array(z.uuid())
  .max(TEETH_RULES.namedMax)
  .refine((all) => distinct(all));

/** `visitId`: the visit that is open, for what may be done in it. */
export const MouthQuery = z.object({ visitId: z.uuid().optional() }).meta({ id: 'MouthQuery' });

export const Mouth = z
  .object({
    /** The chart read: the kept one, for a merged chart's id. */
    patientId: z.uuid(),
    /** In whole years today: which teeth stand until a dentist says so. */
    ageYears: z.int().min(0),
    ...mouthState,
    /** All of them, the ended ones too, in the order they were added. */
    ...mouthRecords,
    ...mouthMerges,
    /** Of every tooth with an event; the others are at 0. */
    versions: z.array(ToothVersion),
    /** Today in the branch of `visitId`; without one, in the product's default zone. */
    today: CalendarDate,
    timeZone: z.string(),
    /** Null: read only. */
    writing: MouthWriting.nullable(),
    /** For the dentist who records now; null: hidden, and a diagnosis is typed. */
    diagnosisList: DentalDiagnosisList.nullable(),
    /** The chart's attachments that name a tooth and are not hidden, newest first (B-01-06). */
    photos: z.array(AttachmentSummary),
    /** The chart's consents but drafts, newest first (B-02-09). */
    consents: z.array(ToothConsent),
    /** The work that stands and was done without one in order, of the branches the member reads. */
    withoutConsent: z.array(WorkWithoutConsent),
    /** A verified dentist who may print it (B-01-06). */
    mayPrint: z.boolean(),
  })
  .meta({ id: 'Mouth' });
export type Mouth = z.infer<typeof Mouth>;

export const ToothPart = z
  .strictObject({
    recordId: z.uuid(),
    tooth: ToothNumber.nullable().default(null),
    /** An extra tooth beside it. */
    beside: z.boolean().default(false),
    area: MouthArea.nullable().default(null),
    /** Of a bridge's unit, and only there. */
    role: BridgeRole.nullable().default(null),
  })
  .meta({ id: 'ToothPart' });
export type ToothPart = z.infer<typeof ToothPart>;

const said = {
  status: ToothStatus.optional(),
  surfaces: z
    .array(ToothSurface)
    .max(6)
    .refine((all) => distinct(all))
    .optional(),
  detail: ToothDetail.nullable().optional(),
  detailText: typed(TEETH_RULES.detailMax).nullable().optional(),
  reason: ExtractionReason.nullable().optional(),
  reasonText: typed(TEETH_RULES.extractionReasonMax).nullable().optional(),
  referred: z.boolean().optional(),
  doneOn: DoneOn.nullable().optional(),
};
const own = {
  recordId: z.uuid().optional(),
  item: ToothItem.optional(),
  parts: z
    .array(ToothPart)
    .min(1)
    .max(TEETH_RULES.partsMax)
    .refine(
      (all) =>
        distinct(all, (p) => p.recordId) &&
        distinct(all, (p) => `${String(p.tooth)} ${String(p.beside)} ${String(p.area)}`),
    )
    .optional(),
  groupId: z.uuid().nullable().optional(),
  wrongReason: typed(TEETH_RULES.wrongReasonMax).optional(),
  tooth: ToothNumber.optional(),
  text: typed(TEETH_RULES.noteMax).optional(),
  diagnosisKind: ToothDiagnosisKind.optional(),
  /** An item of `diagnosisList` and that list's version, in place of its kind and words. */
  diagnosisCode: z
    .string()
    .regex(/^[a-z]+:[a-z]+(-[a-z]+)*$/)
    .max(60)
    .optional(),
  listVersion: z
    .string()
    .regex(/^[0-9a-z.]{1,20}$/)
    .optional(),
  // No default: a command sent before a release answers as the first time after it.
  keep: ids.optional(),
  dentition: Dentition.optional(),
  milkTeeth: z
    .array(ToothNumber)
    .max(MILK_TEETH.length)
    .refine((all) => distinct(all) && all.every((n) => MILK_TEETH.includes(n)))
    .optional(),
};
type Field = keyof typeof said | keyof typeof own;
const SAID = Object.keys(said) as Field[];
const FIELDS = [...SAID, ...(Object.keys(own) as Field[])];

/** The fields each kind must have, and those it may. */
const FIELDS_OF: Readonly<Record<Kind, readonly [must: readonly Field[], may: readonly Field[]]>> =
  {
    add: [
      ['item', 'parts'],
      [...SAID, 'groupId'],
    ],
    change: [['recordId'], SAID],
    remove: [['recordId'], []],
    mark_done: [['recordId'], ['doneOn']],
    mark_wrong: [['recordId', 'wrongReason'], []],
    note: [['recordId', 'tooth', 'text'], []],
    diagnosis: [
      ['recordId', 'tooth'],
      ['diagnosisKind', 'text', 'diagnosisCode', 'listVersion'],
    ],
    dentition: [['recordId', 'dentition', 'milkTeeth'], []],
    undo: [['recordId'], []],
    set_aside: [['recordId'], []],
    settle: [['recordId', 'keep'], ['tooth']],
  };

/**
 * One command can carry out several treatments: each one of a plan is named once, and at most one
 * other says what the rest of the work is. What none of them covers is charged as without `ask`.
 */
const charges = z
  .array(ToothCharge)
  .min(1)
  .max(PLAN_LIMITS.items)
  .refine((all) => {
    const planned = all.flatMap((c) => c.planItemId ?? []);
    return new Set(planned).size === planned.length && all.length - planned.length <= 1;
  });
/**
 * One thing a person did. `add`: `item`, `parts` (a record id for each place; a bridge's units share
 * `groupId`) and what is said of it; without a status, a finding, or a treatment found in the
 * mouth. `change`: only what changes. `mark_done`: `doneOn`, today without it. `note` and
 * `diagnosis`: a new record, or one of this visit written over. `undo`: takes back the last command
 * on the record in this visit. `set_aside`: `remove`, of the version not chosen when two people
 * wrote on one tooth. `settle`: what stays (`keep`) of what `Mouth.settle` asks about a tooth, or
 * without `tooth` about the whole mouth; the rest ends as `replaced`.
 *
 * Work done here («تم اليوم»: `mark_done`, `add`, `change`) is charged with it (B-02-07). `ask`: the
 * screen can show a question, so what has none answer is refused as `needs_charge` or
 * `needs_consent_answer`, kept nowhere, and the same `commandId` comes back with `charges` or
 * `consentAnswer`. Without `ask`, as every offline command, the work is always recorded.
 */
export const ToothCommand = z
  .strictObject({
    commandId: z.uuid(),
    deviceTime: Stamp.refine((at) => at >= '1900'),
    kind: ToothCommandKind,
    /** Of the teeth it touches, as they were when it was made. */
    baseVersions: z
      .array(ToothVersion)
      .max(TEETH_RULES.partsMax + 1)
      .refine((all) => distinct(all, (v) => v.tooth)),
    /** Commands of this device on the same teeth, made before it: their result is its base. */
    after: ids.default([]),
    /** The records the person saw would end. */
    ends: ids.default([]),
    ...said,
    ...own,
    ask: z.boolean().optional(),
    charges: charges.optional(),
    consentAnswer: ConsentAnswer.optional(),
  })
  .superRefine((c, ctx) => {
    const [must, may] = FIELDS_OF[c.kind];
    for (const field of FIELDS) {
      const given = c[field] !== undefined;
      if (given ? !must.includes(field) && !may.includes(field) : must.includes(field)) {
        ctx.addIssue({ code: 'custom', path: [field] });
      }
    }
    if (c.kind === 'diagnosis' && (c.text ?? '').length > TEETH_RULES.diagnosisMax) {
      ctx.addIssue({ code: 'custom', path: ['text'] });
    }
    // Only work is charged.
    const works = ['mark_done', 'add', 'change'].includes(c.kind);
    for (const field of ['ask', 'charges', 'consentAnswer'] as const) {
      if (!works && c[field] !== undefined) ctx.addIssue({ code: 'custom', path: [field] });
    }
    // Typed, or picked from the list.
    const picked = c.diagnosisCode !== undefined;
    for (const [field, belongs] of [
      ['diagnosisKind', !picked],
      ['text', !picked],
      ['listVersion', picked],
    ] as const) {
      if (c.kind === 'diagnosis' && (c[field] !== undefined) !== belongs) {
        ctx.addIssue({ code: 'custom', path: [field] });
      }
    }
    const isBridge = c.item === 'bridge';
    const isGroup = typeof c.groupId === 'string';
    if (c.kind === 'add' && isBridge !== isGroup) {
      ctx.addIssue({ code: 'custom', path: ['groupId'] });
    }
  })
  .meta({ id: 'ToothCommand' });
export type ToothCommand = z.infer<typeof ToothCommand>;

export const WriteTeethRequest = z
  .strictObject({
    commands: z
      .array(ToothCommand)
      .min(1)
      .max(TEETH_RULES.commandsMax)
      .refine((all) => distinct(all, (c) => c.commandId)),
  })
  .meta({ id: 'WriteTeethRequest' });
export type WriteTeethRequest = z.infer<typeof WriteTeethRequest>;

/**
 * `stale_tooth`: written on since; `teeth` and their records in `mouth`. `would_end`: `recordIds`
 * the command did not name. `impossible`: with its `reason`. `earlier_refused`: one it was made
 * `after` was, on a tooth of both. `earlier_missing`: one it was made `after` was never answered; the
 * same command is sent again after it. `visit_signed`: not saved, the visit was signed first.
 * `forbidden`: the dentist's alone. `unknown_diagnosis`: a list version no clinic was ever given, or
 * a code it does not hold. Only with `ask`: `needs_charge`, what the work can be charged as (`treatments`), and
 * `needs_consent_answer` (`consent`).
 */
export const ToothRefusalCode = z
  .enum([
    'stale_tooth',
    'would_end',
    'impossible',
    'missing_reason',
    'future_date',
    'already_ended',
    'earlier_refused',
    'earlier_missing',
    'visit_signed',
    'forbidden',
    'command_id_taken',
    'unknown_diagnosis',
    'needs_charge',
    'needs_consent_answer',
  ])
  .meta({ id: 'ToothRefusalCode' });
export type ToothRefusalCode = z.infer<typeof ToothRefusalCode>;

export const AppliedToothCommand = z
  .object({
    commandId: z.uuid(),
    teeth: z.array(z.union([z.literal(0), ToothNumber])),
    /**
     * Of work done here, or taken back from an invoice: one for each treatment, and one more for units
     * above an agreement's; empty: neither.
     */
    charges: z.array(AppliedToothCharge),
    /** Of work whose consent was not in order, as it is kept (B-02-09). */
    consent: ConsentStanding.nullable(),
  })
  .meta({ id: 'AppliedToothCommand' });
export type AppliedToothCommand = z.infer<typeof AppliedToothCommand>;
export const RefusedToothCommand = z
  .object({
    commandId: z.uuid(),
    code: ToothRefusalCode,
    /** With `impossible`; `tooth` where it is about one. */
    reason: ToothImpossible.nullable(),
    tooth: ToothNumber.nullable(),
    /** With `stale_tooth`. */
    teeth: z.array(z.union([z.literal(0), ToothNumber])),
    /** With `would_end`. */
    recordIds: z.array(z.uuid()),
    /** With `needs_charge`: what fits, those of a plan first. Work that nothing priced fits is not asked about. */
    treatments: z.array(ToothChargeOption).optional(),
    /** With `needs_consent_answer`. */
    consent: ConsentStanding.optional(),
    /** The day it was signed, refused or withdrawn; null with `none`. */
    consentOn: CalendarDate.nullable().optional(),
    /** Which consent the work needs, by the price list as it is now. */
    consentKind: ConsentKind.optional(),
  })
  .meta({ id: 'RefusedToothCommand' });
export type RefusedToothCommand = z.infer<typeof RefusedToothCommand>;

/** The mouth after the request, as far as its commands touched or named it. */
export const MouthPart = z
  .object({ ...mouthState, ...mouthRecords, ...mouthMerges, versions: z.array(ToothVersion) })
  .meta({ id: 'MouthPart' });
export type MouthPart = z.infer<typeof MouthPart>;

/**
 * The visit after the request. `writtenOn`: the version it had before; null when nothing was
 * written now. A screen that holds another version reads the visit again before it signs.
 */
export const ToothWriteVisit = z
  .object({
    version: z.int().min(1),
    updatedAt: Stamp,
    writtenOn: z.int().min(1).nullable(),
  })
  .meta({ id: 'ToothWriteVisit' });

/** Every command is in `applied` or in `refused`, each in the order sent. */
export const WriteTeethResult = z
  .object({
    applied: z.array(AppliedToothCommand),
    refused: z.array(RefusedToothCommand),
    mouth: MouthPart,
    visit: ToothWriteVisit,
  })
  .meta({ id: 'WriteTeethResult' });
export type WriteTeethResult = z.infer<typeof WriteTeethResult>;

const bar = (child: boolean) =>
  z
    .array(ToothItem)
    .max(FAVOURITES_MAX)
    .refine((all) => distinct(all) && all.every((item) => isFavourite(item, child)));
/** The favourites bar, by number key; `child`: on milk teeth. */
export const DentalFavourites = z
  .object({ adult: bar(false), child: bar(true) })
  .meta({ id: 'DentalFavourites' });
export type DentalFavourites = z.infer<typeof DentalFavourites>;
export const DentalFavouritesInput = z
  .strictObject({ adult: bar(false), child: bar(true) })
  .meta({ id: 'DentalFavouritesInput' });

export const clinicalMouth = defineContract({
  operationId: 'clinicalMouth',
  method: 'GET',
  path: '/clinical/patients/:id/teeth',
  summary: 'The dental chart, ended records too (writes one `dental.chart_viewed` audit row)',
  // 403 `forbidden`: `clinical.notes.view` switched off; 404: outside «مرضاي فقط» or none.
  request: { params: VisitParams, query: MouthQuery },
  responses: { 200: Mouth, 403: ErrorEnvelope, 404: ErrorEnvelope },
});

export const clinicalTeethWrite = defineContract({
  operationId: 'clinicalTeethWrite',
  method: 'POST',
  path: '/clinical/visits/:id/teeth',
  summary: 'Record on the dental chart in a dentist’s draft visit: each command applied or refused',
  // 403 `forbidden`: neither the visit's dentist nor their assistant, or a visit of no verified
  // dentist; `feature_unavailable`; 404: a visit the member may not read.
  request: { params: VisitParams, body: WriteTeethRequest },
  responses: { 200: WriteTeethResult, 403: ErrorEnvelope, 404: ErrorEnvelope },
});

export const meDentalFavourites = defineContract({
  operationId: 'meDentalFavourites',
  method: 'GET',
  path: '/me/dental-favourites',
  summary: 'The member’s favourites bar in the active clinic; the usual ones until they choose',
  responses: { 200: DentalFavourites },
});

export const meDentalFavouritesPut = defineContract({
  operationId: 'meDentalFavouritesPut',
  method: 'PUT',
  path: '/me/dental-favourites',
  summary: 'Replace the favourites bar',
  request: { body: DentalFavouritesInput },
  responses: { 200: DentalFavourites, 403: ErrorEnvelope },
});
