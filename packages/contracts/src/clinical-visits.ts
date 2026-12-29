// The visit and its note (spec A-07 criteria 1–5, 7, 28–32, 62; slice A-07-02; the screen contract's
// «الزيارة» rows). Ids only in paths and queries; clinical text only in bodies the member may read.
// * A visit opens by itself when its appointment goes into the room (the queue's moves), or here:
//   the fallback for an appointment in the room, and «زيارة بدون موعد».
// * Every answer carrying a visit writes one `clinical.visit_viewed` audit row.
// * The note is saved section by section, each with its own version: a stale section answers 409
//   `stale_visit` with what the server holds, the others are saved.
import { z } from 'zod';
import { AttachmentSummary } from './clinical-attachment-shapes.ts';
import { AppliedBundle } from './clinical-bundle-shapes.ts';
import { Diagnosis } from './clinical-diagnosis-shapes.ts';
import { AlertChip, VisitChartSummary } from './clinical-history-shapes.ts';
import { VisitPrescription } from './clinical-prescription-shapes.ts';
import {
  Addendum,
  ClinicalAction,
  MouthAccess,
  NotedToothRecord,
  PatientHead,
  VisitAppointment,
  VisitDoctor,
  VisitFollowUp,
  VisitNoteSection,
  VisitPlannedFollowUp,
  VisitSection,
  VisitService,
  VisitSigned,
  VisitState,
  VisitTemplate,
  VisitType,
} from './clinical-shapes.ts';
import { VitalsSet } from './clinical-vital-shapes.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

const Stamp = z.iso.datetime();

export const CLINICAL_RULES = {
  /** Sections one save may carry (every template has fewer). */
  sectionsMax: 20,
  /** A hard cap on a section's text in a request; the template's own limit is the rule. */
  textMax: 20_000,
  /** Tooth records one section may name. */
  dentalRecordsMax: 500,
} as const;

export const DentalInNote = NotedToothRecord.extend({ linkId: z.string() }).meta({
  id: 'DentalInNote',
});
export type DentalInNote = z.infer<typeof DentalInNote>;

/**
 * One visit (criterion 1). `reasonForVisit` is reception's note on the appointment, a hint and
 * never note text (criterion 32). `empty`: nothing written or recorded yet. `sections` in the
 * order of the version in `template`. `version` moves with every write (the realtime signal's).
 */
export const Visit = z
  .object({
    id: z.uuid(),
    patient: PatientHead,
    doctor: VisitDoctor,
    /** The member asking is that doctor. */
    own: z.boolean(),
    branchId: z.uuid(),
    timeZone: z.string(),
    appointment: VisitAppointment.nullable(),
    visitType: VisitType,
    reasonForVisit: z.string().nullable(),
    state: VisitState,
    empty: z.boolean(),
    template: VisitTemplate,
    sections: z.array(VisitNoteSection),
    /** The visit's sets, newest first (A-07-03). */
    vitals: z.array(VitalsSet),
    /** In the order they were added (A-07-04). */
    diagnoses: z.array(Diagnosis),
    /**
     * The lines of the visit's invoices that are not voided, oldest first (A-07-06); of a signed
     * visit, as they were then (A-07-07).
     */
    services: z.array(VisitService),
    /** Changes with what `services` hold, not with their prices; sent back when signing (A-07-07). */
    servicesVersion: z.string(),
    /** «وصفة»: drafts and what was issued, oldest first (A-08-03). */
    prescriptions: z.array(VisitPrescription),
    /** Null until one is booked from the visit (A-07-06). */
    followUp: VisitFollowUp.nullable(),
    /** The interval picked in the visit or proposed by a bundle, whether booked or not (A-09-03). */
    plannedFollowUp: VisitPlannedFollowUp.nullable(),
    /** Plan bundles applied and not undone, oldest first (A-08-05); undone only while a draft. */
    bundles: z.array(AppliedBundle),
    /** Not hidden, newest first (A-07-09). */
    attachments: z.array(AttachmentSummary),
    /** Null while a draft (A-07-07). */
    signed: VisitSigned.nullable(),
    /** Oldest first; only on a signed visit (A-07-07). */
    addenda: z.array(Addendum),
    /** The chart's alert chips, critical first (A-07-05). */
    alerts: z.array(AlertChip),
    /** «من الملف» (criterion 35). */
    summary: VisitChartSummary,
    version: z.int().min(1),
    createdAt: Stamp,
    updatedAt: Stamp,
    allowed: z.array(ClinicalAction),
    supportSession: z.boolean(),
    /** «الأسنان» beside the note (B-01-05); null: this clinic has no dental chart. */
    teeth: MouthAccess.nullable(),
    /**
     * The tooth records whose words are in the note, by their sections (B-01-06): what is offered
     * next is what is not among them, and a line whose record changed since is pointed at.
     */
    dentalInNote: z.array(DentalInNote),
  })
  .meta({ id: 'Visit' });
export type Visit = z.infer<typeof Visit>;

export const VisitParams = z.object({ id: z.uuid() }).meta({ id: 'VisitParams' });
export const VisitByAppointmentParams = z
  .object({ appointmentId: z.uuid() })
  .meta({ id: 'VisitByAppointmentParams' });

/** `visitTypeId` is required without an appointment, whose own type counts otherwise. */
export const OpenVisitRequest = z
  .strictObject({
    commandId: z.uuid(),
    patientId: z.uuid(),
    appointmentId: z.uuid().optional(),
    visitTypeId: z.uuid().optional(),
    branchId: z.uuid(),
  })
  .refine((b) => b.appointmentId !== undefined || b.visitTypeId !== undefined, {
    path: ['visitTypeId'],
    params: { reason: 'visit_type_required' },
  })
  .meta({ id: 'OpenVisitRequest' });
export type OpenVisitRequest = z.infer<typeof OpenVisitRequest>;

/** A section's new text and the version it was typed over. */
export const NoteSectionInput = z
  .strictObject({
    linkId: z.string().min(1).max(64),
    // PostgreSQL text holds no NUL character.
    text: z
      .string()
      .max(CLINICAL_RULES.textMax)
      .refine((t) => !t.includes('\u0000')),
    baseVersion: z.int().min(0),
    /**
     * The signed visit whose section `text` is, word for word («نفس الزيارة السابقة»). Any other
     * change of the text clears the mark; null clears it too («تراجع عن النسخ»).
     */
    copiedFrom: z.uuid().nullable().optional(),
    /**
     * All the tooth records whose words `text` has (B-01-06). Absent: as they were while the text
     * only goes on from the one before, else none.
     */
    dentalRecords: z
      .array(NotedToothRecord)
      .max(CLINICAL_RULES.dentalRecordsMax)
      .refine(
        (all) => new Set(all.map((r) => `${r.recordId} ${String(r.version)}`)).size === all.length,
      )
      .optional(),
  })
  .meta({ id: 'NoteSectionInput' });

/** Only the changed sections, each once. */
export const SaveNoteRequest = z
  .strictObject({
    commandId: z.uuid(),
    deviceTime: Stamp,
    sections: z
      .array(NoteSectionInput)
      .min(1)
      .max(CLINICAL_RULES.sectionsMax)
      .refine((list) => new Set(list.map((s) => s.linkId)).size === list.length),
  })
  .meta({ id: 'SaveNoteRequest' });
export type SaveNoteRequest = z.infer<typeof SaveNoteRequest>;

/**
 * The sections sent, as the server holds them now, and the visit's version after the save: the
 * writer's own `clinical.visit` signal names it, and needs no new read.
 */
export const SaveNoteResult = z
  .object({ sections: z.array(VisitSection), version: z.int().min(1), updatedAt: Stamp })
  .meta({ id: 'SaveNoteResult' });
export type SaveNoteResult = z.infer<typeof SaveNoteResult>;

export const clinicalVisitOpen = defineContract({
  operationId: 'clinicalVisitOpen',
  method: 'POST',
  path: '/clinical/visits',
  summary:
    'Open a visit for an appointment in the room, or one without an appointment, as its doctor',
  // An appointment's existing visit is answered, never a second. 400 `validation_failed`
  // (`appointment_not_in_room`, `visit_type_required`); 403 `forbidden`, `branch_not_held`; 404 a
  // chart, appointment, branch or type the member does not reach; 409 `command_id_taken`.
  request: { body: OpenVisitRequest },
  responses: { 200: Visit, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const clinicalVisitGet = defineContract({
  operationId: 'clinicalVisitGet',
  method: 'GET',
  path: '/clinical/visits/:id',
  summary: 'One visit with its note (writes one `clinical.visit_viewed` audit row)',
  // 404 `not_found`: none, a chart outside «مرضاي فقط», or a branch the member does not hold.
  request: { params: VisitParams },
  responses: { 200: Visit, 404: ErrorEnvelope },
});

export const clinicalVisitByAppointment = defineContract({
  operationId: 'clinicalVisitByAppointment',
  method: 'GET',
  path: '/clinical/visits/by-appointment/:appointmentId',
  summary: 'The visit of an appointment (writes one `clinical.visit_viewed` audit row)',
  // 404 `not_found`: no visit yet, or as for a visit by id.
  request: { params: VisitByAppointmentParams },
  responses: { 200: Visit, 404: ErrorEnvelope },
});

export const clinicalNoteSave = defineContract({
  operationId: 'clinicalNoteSave',
  method: 'PUT',
  path: '/clinical/visits/:id/note',
  summary: 'Save the changed sections of a draft note, each over the version it was typed on',
  // 409 `stale_visit` with `conflicts` (the stale sections as the server holds them) and
  // `savedSections` (the others, saved); 409 `visit_signed`, `command_id_taken`; 400
  // `validation_failed` (`unknown_link_id`, `section_too_long`, `not_copied`: not the text of
  // that section of an earlier signed visit of the chart); 403 `forbidden` (another doctor's
  // visit); 404 as for a read.
  request: { params: VisitParams, body: SaveNoteRequest },
  responses: { 200: SaveNoteResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
