// Shared clinical shapes (spec A-07; slice A-07-02 first; the A-07 screen contract's "Shared
// shapes"), apart from the routes so the queue card and the error envelope can carry them without
// importing a module that imports errors.ts. Keys only, never Arabic text: labels come from i18n
// on the client, except what a person typed (a note's text, a name, reception's reason).
import { z } from 'zod';
import { AppointmentStatus } from './appointment-status.ts';
import { Money, OverdueAmount } from './money-shapes.ts';
import { Sex } from './patient-card.ts';
import { CalendarDate } from './patient-input.ts';

const Stamp = z.iso.datetime();

/** «مسودة», «موقّعة» (criterion 1). */
export const VisitState = z.enum(['draft', 'signed']).meta({ id: 'VisitState' });
export type VisitState = z.infer<typeof VisitState>;

/**
 * What a member may do now (criterion 29): from the state, their permissions, whose visit it is
 * and the session. A screen offers an action only when its key is present. Keys of later A-07
 * slices are listed and not sent yet.
 */
export const ClinicalAction = z
  .enum([
    'edit_note',
    'copy_previous',
    'add_vitals',
    'add_diagnosis',
    'edit_diagnosis',
    'add_service',
    'remove_service',
    'book_follow_up',
    'sign',
    'add_addendum',
    'attach',
    'delete_empty',
    'edit_history',
    'end_history',
    'confirm_self_reported',
    'mark_reviewed',
    'resolve_problem',
    'hide_attachment',
    'restore_attachment',
    'edit_attachment',
    'view_hidden',
    // prescriptions and documents (A-08-03): the first on a visit, the rest on a draft or a document
    'write_prescription',
    'edit_prescription',
    'issue_prescription',
    'discard_prescription',
    'save_template',
    'print_document',
    'cancel_document',
    'replace_document',
    'copy_lines',
    // reports and plan bundles (A-08-05)
    'edit_report',
    'issue_report',
    'discard_report',
    'edit_bundle',
    'share_bundle',
  ])
  .meta({ id: 'ClinicalAction' });
export type ClinicalAction = z.infer<typeof ClinicalAction>;

/** Under 1, 1–17, 18 and over (criterion 9). */
export const AgeBand = z.enum(['infant', 'child', 'adult']).meta({ id: 'AgeBand' });
export type AgeBand = z.infer<typeof AgeBand>;

/** Whole years, and whole months under two years (null from two on); `estimated` shows «~». */
export const ClinicalAge = z
  .object({
    years: z.int().min(0),
    months: z.int().min(0).max(23).nullable(),
    estimated: z.boolean(),
  })
  .meta({ id: 'ClinicalAge' });
export type ClinicalAge = z.infer<typeof ClinicalAge>;

export const MergedInto = z
  .object({ id: z.uuid(), fileNumber: z.int().min(1) })
  .meta({ id: 'MergedInto' });

/**
 * What a visit or a chart has of the dental chart, told without reading it (that read is audited).
 * `record`: the member records in this visit now; `read`: read only; `off`: the clinic holds
 * `pack.dental` no more, and what was recorded stays to be read.
 */
export const MouthAccess = z.enum(['record', 'read', 'off']).meta({ id: 'MouthAccess' });
export type MouthAccess = z.infer<typeof MouthAccess>;

/** The chart in the header of every clinical screen; `mergedInto` on a merged chart (gap 17). */
export const PatientHead = z
  .object({
    id: z.uuid(),
    displayName: z.string(),
    fileNumber: z.int().min(1),
    sex: Sex,
    age: ClinicalAge,
    ageBand: AgeBand,
    mergedInto: MergedInto.nullable(),
    /** Installments past their day, by currency; only in the chart and the visit, and with `billing.view`. */
    overdue: z.array(OverdueAmount).optional(),
  })
  .meta({ id: 'PatientHead' });
export type PatientHead = z.infer<typeof PatientHead>;

/** The template version a note is written under: `url|version` (criterion 5). */
export const VisitTemplate = z
  .object({ url: z.string(), version: z.int().min(1) })
  .meta({ id: 'VisitTemplate' });

/** The signed visit a section was copied from (criterion 34). */
export const SectionCopiedFrom = z
  .object({ visitId: z.uuid(), doctorName: z.string(), signedAt: Stamp })
  .meta({ id: 'SectionCopiedFrom' });
export type SectionCopiedFrom = z.infer<typeof SectionCopiedFrom>;

/** One section of the note: its text (empty until written) and its own version (0 until then). */
export const VisitSection = z
  .object({
    linkId: z.string(),
    text: z.string(),
    version: z.int().min(0),
    /** «نفس الزيارة السابقة», until the section's first edit; null otherwise (A-07-06). */
    copiedFrom: SectionCopiedFrom.nullable(),
  })
  .meta({ id: 'VisitSection' });
export type VisitSection = z.infer<typeof VisitSection>;

/** A section of a visit's answer: with how many of its addenda name it («عليه ملحق»; A-07-07). */
export const VisitNoteSection = VisitSection.extend({ addendaCount: z.int().min(0) }).meta({
  id: 'VisitNoteSection',
});
export type VisitNoteSection = z.infer<typeof VisitNoteSection>;

/** A record of the dental chart whose words are in the note, as it was when they were added. */
export const NotedToothRecord = z
  .object({ recordId: z.uuid(), version: z.int().min(1) })
  .meta({ id: 'NotedToothRecord' });
export type NotedToothRecord = z.infer<typeof NotedToothRecord>;

/** What the server holds for a section saved from an older version (criterion 31). */
export const VisitSectionSaved = z
  .object({
    text: z.string(),
    version: z.int().min(0),
    /** Null, both, for a section never written. */
    savedAt: Stamp.nullable(),
    byName: z.string().nullable(),
    /** The tooth records its text names (B-01-06). */
    dentalRecords: z.array(NotedToothRecord),
  })
  .meta({ id: 'VisitSectionSaved' });

export const VisitConflict = z
  .object({ linkId: z.string(), server: VisitSectionSaved })
  .meta({ id: 'VisitConflict' });
export type VisitConflict = z.infer<typeof VisitConflict>;

/** The visit's doctor; `active` false once they left the clinic (gap 13). */
export const VisitDoctor = z
  .object({ memberId: z.uuid(), name: z.string(), active: z.boolean() })
  .meta({ id: 'VisitDoctor' });

export const VisitType = z.object({ id: z.uuid(), name: z.string() }).meta({ id: 'VisitType' });

/** The appointment behind a visit; a cancelled one or a no-show marks it (criterion 4). */
export const VisitAppointment = z
  .object({
    id: z.uuid(),
    startsAt: Stamp,
    queueNumber: z.int().min(1).nullable(),
    inRoomSince: Stamp.nullable(),
    state: AppointmentStatus,
  })
  .meta({ id: 'VisitAppointment' });
export type VisitAppointment = z.infer<typeof VisitAppointment>;

/**
 * A line of the visit's invoices, reception's too (criterion 17); of a signed visit, as they were
 * when it was signed. `price` of one, in the service's currency; absent for a member who may not see prices. `removable`: a doctor added it and its
 * invoice is a draft.
 */
export const VisitService = z
  .object({
    invoiceLineId: z.uuid(),
    invoiceId: z.uuid(),
    serviceId: z.uuid(),
    name: z.string(),
    quantity: z.int().min(1),
    price: Money.optional(),
    /** The doctor who added it in the visit; null for reception's. */
    addedByName: z.string().nullable(),
    removable: z.boolean(),
  })
  .meta({ id: 'VisitService' });
export type VisitService = z.infer<typeof VisitService>;

/** «تصحيح», «إدخال متأخر», «نتيجة», «أخرى» (criterion 20). */
export const AddendumReason = z
  .enum(['correction', 'late_entry', 'result', 'other'])
  .meta({ id: 'AddendumReason' });
export type AddendumReason = z.infer<typeof AddendumReason>;

export const AddendumAuthor = z
  .object({ memberId: z.uuid(), name: z.string() })
  .meta({ id: 'AddendumAuthor' });

/** What a doctor added to a signed visit (criteria 20, 38). It never changes. */
export const Addendum = z
  .object({
    id: z.uuid(),
    reason: AddendumReason,
    /** The reason in words, only with `other`. */
    otherReason: z.string().nullable(),
    /** The section it is about, which then shows «عليه ملحق». */
    linkId: z.string().nullable(),
    text: z.string(),
    author: AddendumAuthor,
    at: Stamp,
  })
  .meta({ id: 'Addendum' });
export type Addendum = z.infer<typeof Addendum>;

/** Who signed the visit and when. */
export const VisitSigned = z.object({ at: Stamp, byName: z.string() }).meta({ id: 'VisitSigned' });

/** How long after the visit its follow-up is: one or two weeks, one or three months. */
export const FollowUpInterval = z
  .enum(['1w', '2w', '1m', '3m', 'other'])
  .meta({ id: 'FollowUpInterval' });
export type FollowUpInterval = z.infer<typeof FollowUpInterval>;

export const FollowUpAppointment = z
  .object({ id: z.uuid(), startsAt: Stamp, state: AppointmentStatus })
  .meta({ id: 'FollowUpAppointment' });

/** The appointment booked last from the visit (criterion 18), on `date` in its branch now. */
export const VisitFollowUp = z
  .object({
    interval: FollowUpInterval,
    date: CalendarDate,
    appointment: FollowUpAppointment,
  })
  .meta({ id: 'VisitFollowUp' });
export type VisitFollowUp = z.infer<typeof VisitFollowUp>;

/** The follow-up the doctor meant, booked or not (A-09-03): picked last here or by a bundle. */
export const VisitPlannedFollowUp = z
  .object({ interval: FollowUpInterval, date: CalendarDate })
  .meta({ id: 'VisitPlannedFollowUp' });
export type VisitPlannedFollowUp = z.infer<typeof VisitPlannedFollowUp>;

/** The visit on a queue card; `hasVitals`: at least one set taken (A-07-03). */
export const QueueEntryVisit = z
  .object({ id: z.uuid(), state: VisitState, hasVitals: z.boolean() })
  .meta({ id: 'QueueEntryVisit' });
export type QueueEntryVisit = z.infer<typeof QueueEntryVisit>;
