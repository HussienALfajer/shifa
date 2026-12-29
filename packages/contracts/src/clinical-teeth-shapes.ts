// Shared shapes of the dental chart (spec B-01a; slice B-01-02; the B-01 screen contract's "Shared
// shapes"), apart from the routes. The rules are @shifa/dental-chart's, and so are the keys: a
// screen makes that package's mouth of `Mouth` (every record carries its events, `order` across
// them) and asks it what a press would do; the server asks the same and its answer wins. Keys only:
// labels come from i18n on the client, except what a person typed.
import {
  AREAS,
  COMMAND_KINDS,
  DENTITIONS,
  DETAILS,
  DIAGNOSIS_KINDS,
  END_KINDS,
  EVENT_KINDS,
  EXTRACTION_REASONS,
  IMPOSSIBLE,
  ITEMS,
  isTooth,
  MILK_TEETH,
  PERMANENT_TEETH,
  ROLES,
  STATUSES,
  SURFACES,
} from '@shifa/dental-chart';
import { z } from 'zod';
import { VisitState } from './clinical-shapes.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();

/** FDI: permanent 11–48, milk teeth 51–85. */
export const ToothNumber = z.int().refine(isTooth).meta({ id: 'ToothNumber' });
export const TOOTH_COUNT = PERMANENT_TEETH.length + MILK_TEETH.length;
/** The teeth a photo shows, each once. */
export const TaggedTeeth = z
  .array(z.int().refine(isTooth, { params: { reason: 'unknown_tooth' } }))
  .max(TOOTH_COUNT)
  .refine((all) => new Set(all).size === all.length)
  .meta({ id: 'TaggedTeeth' });
export const Dentition = z.enum(DENTITIONS).meta({ id: 'Dentition' });
export const ToothItem = z.enum(ITEMS).meta({ id: 'ToothItem' });
export const ToothStatus = z.enum(STATUSES).meta({ id: 'ToothStatus' });
/** Mesial, occlusal or incisal, distal, buccal, lingual or palatal, cervical (class V). */
export const ToothSurface = z.enum(SURFACES).meta({ id: 'ToothSurface' });
export const MouthArea = z.enum(AREAS).meta({ id: 'MouthArea' });
export const ToothDetail = z.enum(DETAILS).meta({ id: 'ToothDetail' });
export const ExtractionReason = z.enum(EXTRACTION_REASONS).meta({ id: 'ExtractionReason' });
/** A tooth's part in a bridge. */
export const BridgeRole = z.enum(ROLES).meta({ id: 'BridgeRole' });
export const ToothDiagnosisKind = z.enum(DIAGNOSIS_KINDS).meta({ id: 'ToothDiagnosisKind' });
export const ToothCommandKind = z.enum(COMMAND_KINDS).meta({ id: 'ToothCommandKind' });
export const ToothEventKind = z.enum(EVENT_KINDS).meta({ id: 'ToothEventKind' });
export const ToothEndKind = z.enum(END_KINDS).meta({ id: 'ToothEndKind' });
/** Why a record cannot be: the words in the line. */
export const ToothImpossible = z.enum(IMPOSSIBLE).meta({ id: 'ToothImpossible' });

/** What a record says; a change replaces all of it. */
export const ToothValues = z
  .object({
    item: ToothItem,
    status: ToothStatus,
    surfaces: z.array(ToothSurface),
    detail: ToothDetail.nullable(),
    /** Typed, where the list has no word for it. */
    detailText: z.string().nullable(),
    /** Why a tooth is to be extracted: a key, or typed. */
    reason: ExtractionReason.nullable(),
    reasonText: z.string().nullable(),
    /** To another dentist. */
    referred: z.boolean(),
    /** The bridge it is a unit of. */
    groupId: z.uuid().nullable(),
    role: BridgeRole.nullable(),
    /** The day a treatment was done, where it is known. */
    doneOn: CalendarDate.nullable(),
  })
  .meta({ id: 'ToothValues' });
export type ToothValues = z.infer<typeof ToothValues>;
export const ToothNoteValues = z.object({ text: z.string() }).meta({ id: 'ToothNoteValues' });
export const ToothDiagnosisValues = z
  .object({
    kind: ToothDiagnosisKind,
    /** Typed, or the item's Arabic name when it was picked. */
    text: z.string(),
    /** The item of the list `dental_diagnoses` and the version it was picked from; null: typed. */
    code: z.string().nullable(),
    listVersion: z.string().nullable(),
  })
  .meta({ id: 'ToothDiagnosisValues' });
/** `milkTeeth`: those that stand where the dentition is not `primary`. */
export const DentitionValues = z
  .object({ dentition: Dentition, milkTeeth: z.array(ToothNumber) })
  .meta({ id: 'DentitionValues' });

/**
 * An `ended` event. `surfaces`: those it took of a record on surfaces, all that were left or some;
 * null: it took the whole record.
 */
export const ToothEventEnd = z
  .object({
    how: ToothEndKind,
    /** Typed with `wrong`. */
    reason: z.string().nullable(),
    surfaces: z.array(ToothSurface).nullable(),
    byRecordId: z.uuid().nullable(),
  })
  .meta({ id: 'ToothEventEnd' });

const event = {
  id: z.uuid(),
  /** Its place among all the events of the mouth, in the order they were written. */
  order: z.int().min(0),
  commandId: z.uuid(),
  command: ToothCommandKind,
  visitId: z.uuid(),
  /** 1, 2, … on its record. */
  version: z.int().min(1),
  kind: ToothEventKind,
  /** The day it counts from in the mouth. */
  day: CalendarDate,
  at: Stamp,
  /** Null once they are no longer a member. */
  byName: z.string().nullable(),
  /** With `ended`. */
  end: ToothEventEnd.nullable(),
  /** With `undone`: the event it takes back. */
  undoes: z.uuid().nullable(),
};
/** `values`: what it says with `added`, `changed` and `marked_done`; null otherwise. */
export const ToothRecordEvent = z
  .object({ ...event, values: ToothValues.nullable() })
  .meta({ id: 'ToothRecordEvent' });
export const ToothNoteEvent = z
  .object({ ...event, values: ToothNoteValues.nullable() })
  .meta({ id: 'ToothNoteEvent' });
export const ToothDiagnosisEvent = z
  .object({ ...event, values: ToothDiagnosisValues.nullable() })
  .meta({ id: 'ToothDiagnosisEvent' });
export const DentitionEvent = z
  .object({ ...event, values: DentitionValues.nullable() })
  .meta({ id: 'DentitionEvent' });

export const MouthSettlementEvent = z.object(event).meta({ id: 'MouthSettlementEvent' });

export const ToothRecordEnded = z
  .object({
    how: ToothEndKind,
    on: CalendarDate,
    byName: z.string().nullable(),
    reason: z.string().nullable(),
    /** What took its place or carried it out. */
    byRecordId: z.uuid().nullable(),
  })
  .meta({ id: 'ToothRecordEnded' });

export const ToothRecordAction = z
  .enum(['change', 'remove', 'mark_done', 'mark_wrong'])
  .meta({ id: 'ToothRecordAction' });

const record = {
  /** Made by the client. */
  id: z.uuid(),
  /** How many events it has. */
  version: z.int().min(1),
  /** The day it counts from. */
  since: CalendarDate,
  recordedAt: Stamp,
  /** Null once they are no longer a member. */
  recordedByName: z.string().nullable(),
  visitId: z.uuid(),
  visitState: VisitState,
  /** Its appointment was cancelled or the patient did not come: the record stays, marked. */
  visitCancelled: z.boolean(),
  ended: ToothRecordEnded.nullable(),
  /** What the member may do with it in the visit they have open. */
  allowed: z.array(ToothRecordAction),
};
/** On a tooth, an extra tooth beside it, or an area; `surfaces`: those that are left. */
export const ToothRecord = ToothValues.extend({
  ...record,
  tooth: ToothNumber.nullable(),
  beside: z.boolean(),
  area: MouthArea.nullable(),
  /** The oldest first. */
  events: z.array(ToothRecordEvent),
}).meta({ id: 'ToothRecord' });
export type ToothRecord = z.infer<typeof ToothRecord>;
export const ToothNote = ToothNoteValues.extend({
  ...record,
  tooth: ToothNumber,
  events: z.array(ToothNoteEvent),
}).meta({ id: 'ToothNote' });
export type ToothNote = z.infer<typeof ToothNote>;
export const ToothDiagnosis = ToothDiagnosisValues.extend({
  ...record,
  tooth: ToothNumber,
  events: z.array(ToothDiagnosisEvent),
}).meta({ id: 'ToothDiagnosis' });
export type ToothDiagnosis = z.infer<typeof ToothDiagnosis>;
/** What a dentist said of which teeth stand; the last one that stands counts. */
export const MouthDentition = DentitionValues.extend({
  ...record,
  events: z.array(DentitionEvent),
}).meta({ id: 'MouthDentition' });
export type MouthDentition = z.infer<typeof MouthDentition>;

const Tooth0 = z.union([z.literal(0), ToothNumber]);
/** A dentist's answer to what two merged charts disagree on; `tooth` null: of the whole mouth. */
export const MouthSettlement = z
  .object({ ...record, tooth: ToothNumber.nullable(), events: z.array(MouthSettlementEvent) })
  .meta({ id: 'MouthSettlement' });
export type MouthSettlement = z.infer<typeof MouthSettlement>;
/**
 * Another chart that was merged into this one: the visits of each that had written on the teeth,
 * and the last event of either before it. For @shifa/dental-chart's `mouthOf`.
 */
export const MouthMerge = z
  .object({ kept: z.array(z.uuid()), other: z.array(z.uuid()), lastEventId: z.uuid() })
  .meta({ id: 'MouthMerge' });
export type MouthMerge = z.infer<typeof MouthMerge>;
/**
 * A tooth on which merged charts disagree (`0`: the kind of teeth, or a denture): the records in
 * question, by the chart they came from, the kept one's first.
 */
export const ToothQuestion = z
  .object({ tooth: Tooth0, charts: z.array(z.array(z.uuid())) })
  .meta({ id: 'ToothQuestion' });
export type ToothQuestion = z.infer<typeof ToothQuestion>;

export const DentalDiagnosisItem = z
  .object({
    /** `<kind>:<slug>`. */
    code: z.string(),
    kind: ToothDiagnosisKind,
    nameAr: z.string(),
    nameEn: z.string(),
  })
  .meta({ id: 'DentalDiagnosisItem' });
/** The live version of the platform's list `dental_diagnoses`. */
export const DentalDiagnosisList = z
  .object({ version: z.string(), items: z.array(DentalDiagnosisItem) })
  .meta({ id: 'DentalDiagnosisList' });
export type DentalDiagnosisList = z.infer<typeof DentalDiagnosisList>;

/** A tooth's version moves with every event on it; tooth `0`: the areas and the dentition. */
export const ToothVersion = z
  .object({ tooth: Tooth0, version: z.int().min(0) })
  .meta({ id: 'ToothVersion' });
export type ToothVersion = z.infer<typeof ToothVersion>;

export const DentitionBy = z.enum(['age', 'dentist']).meta({ id: 'DentitionBy' });
export const ToothWriter = z.enum(['dentist', 'assistant']).meta({ id: 'ToothWriter' });
/** The visit the member may record in, its day, and as whom (the assistant for its dentist). */
export const MouthWriting = z
  .object({ visitId: z.uuid(), day: CalendarDate, by: ToothWriter })
  .meta({ id: 'MouthWriting' });
export type MouthWriting = z.infer<typeof MouthWriting>;

/** What every answer about a mouth holds. */
export const mouthState = {
  dentition: Dentition,
  milkTeeth: z.array(ToothNumber),
  /** Said by a dentist, or by the age. */
  dentitionBy: DentitionBy,
};
export const mouthRecords = {
  records: z.array(ToothRecord),
  notes: z.array(ToothNote),
  diagnoses: z.array(ToothDiagnosis),
  dentitions: z.array(MouthDentition),
  settlements: z.array(MouthSettlement),
};
/** What the merges of charts left. */
export const mouthMerges = {
  /** The oldest first. */
  merges: z.array(MouthMerge),
  /** Every tooth a dentist is asked about, also in a write's answer, in the order of their numbers. */
  settle: z.array(ToothQuestion),
};
