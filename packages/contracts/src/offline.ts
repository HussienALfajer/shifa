// Offline reception's pull (spec A-05 criterion 21; slice A-05-08; the screen contract's rows
// "Keep today on the device" and "Changes since"): a reception device keeps its branch's today in
// its store as a snapshot plus the changes since a commit-ordered cursor. The snapshot holds each
// doctor's card (as `GET /queue/today`), today's appointments of every status, their charts (name,
// file number, phone, sex, age, no-show count), the doctors, rooms, types, settings and the next
// ticket number of each of today's occurrences, with the session's device. A change names its
// entity (a doctor's card and counters, an appointment, a chart), its id, `upsert` (as a fresh
// snapshot shows it) or `delete` (left the branch's today, or the member's reach), in commit
// order. Time alone (a card turning `live`, expected times) is no change: the device works those
// out, and every snapshot holds them anew. The cursor is opaque: a cursor of another day, branch or
// clinic, one older than the changes kept, or one the server never gave answers 410
// `cursor_too_old` (take a fresh snapshot). Doctors, rooms, types and settings change through a
// fresh snapshot only (the device takes one at each start and on 410). Keys only, no Arabic text.
// A-06-08 adds the snapshot's `billing` block and the billing entities (offline-billing.ts).
import { z } from 'zod';
import { AppointmentSource, AppointmentStatus, WaitingApproval } from './appointment-status.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { OptInInvite } from './messaging-shapes.ts';
import {
  billingChangeVariants,
  OFFLINE_BILLING_DATA,
  OFFLINE_BILLING_ENTITIES,
  OfflineBilling,
  type OfflineBillingChange,
} from './offline-billing.ts';
import { Sex } from './patient-card.ts';
import { QueueCard, QueueDoctor } from './queue-card.ts';
import { QueueBranchSettings, QueueWalkInRule } from './queue-settings.ts';
import { PlayList } from './voice-packs.ts';
import { ScreenVoice } from './voice-sound.ts';

const Stamp = z.iso.datetime();
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export const OFFLINE_RULES = {
  /** Changes are kept this long; an older cursor answers 410 `cursor_too_old`. */
  keepHours: 36,
  /** A changes answer reads at most this many changed rows; `more` asks for the next at once. */
  changesMax: 2000,
} as const;

/** The opaque cursor: `<date>.<branch>.<counter>` as the server wrote it. */
export const OfflineCursor = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9._-]+$/)
  .meta({ id: 'OfflineCursor' });

/** One of today's appointments as the device keeps it (every status, cancelled included). */
export const OfflineAppointment = z
  .object({
    id: z.uuid(),
    patientId: z.uuid(),
    memberId: z.uuid(),
    typeId: z.uuid(),
    roomId: z.uuid().nullable(),
    /** The occurrence's queue id (the card), null for a cancelled appointment. */
    queueId: z.uuid().nullable(),
    startsAt: Stamp,
    endsAt: Stamp,
    status: AppointmentStatus,
    source: AppointmentSource,
    /** The queue number of a queue booking, or the ticket number taken at arrival. */
    ticketNumber: z.int().min(1).nullable(),
    updatedAt: Stamp,
    /** A-11a-04: waits for the clinic, so it cannot be checked in; null: it stands. */
    approval: WaitingApproval.nullable(),
  })
  .meta({ id: 'OfflineAppointment' });
export type OfflineAppointment = z.infer<typeof OfflineAppointment>;

/** A chart of today's patients: what reception searches, prints and shows offline. */
export const OfflinePatient = z
  .object({
    id: z.uuid(),
    /** Given, father, family. */
    displayName: z.string(),
    fileNumber: z.int().min(1),
    /** E.164. */
    contactPhone: z.string(),
    sex: Sex,
    ageYears: z.int().min(0),
    noShowCount: z.int().min(0),
    /** What a ticket or receipt printed offline carries (A-09-02), as on the server's papers. */
    optIn: OptInInvite.nullable(),
  })
  .meta({ id: 'OfflinePatient' });
export type OfflinePatient = z.infer<typeof OfflinePatient>;

/** `phraseKey`: what the reception's window says of it (A-10-03). */
export const OfflineRoom = z
  .object({ id: z.uuid(), name: z.string(), phraseKey: z.string().nullable() })
  .meta({ id: 'OfflineRoom' });

export const OfflineType = z
  .object({ id: z.uuid(), name: z.string(), durationMinutes: z.int().min(1) })
  .meta({ id: 'OfflineType' });

/** A doctor's walk-in rule in force now and default room (A-05-03). */
export const OfflineDoctorSetting = z
  .object({
    memberId: z.uuid(),
    walkInRule: QueueWalkInRule,
    n: z.int().min(1),
    defaultRoomId: z.uuid().nullable(),
  })
  .meta({ id: 'OfflineDoctorSetting' });
export type OfflineDoctorSetting = z.infer<typeof OfflineDoctorSetting>;

export const OfflineSettings = z
  .object({ branch: QueueBranchSettings, doctors: z.array(OfflineDoctorSetting) })
  .meta({ id: 'OfflineSettings' });

/** The number an occurrence's next ticket takes (a device mints «مؤقت» numbers after it). */
export const OfflineCounter = z
  .object({ queueId: z.uuid(), memberId: z.uuid(), nextTicketNumber: z.int().min(1) })
  .meta({ id: 'OfflineCounter' });
export type OfflineCounter = z.infer<typeof OfflineCounter>;

export const OfflineSnapshot = z
  .object({
    cursor: OfflineCursor,
    timeZone: z.string(),
    date: z.string().regex(DATE),
    now: Stamp,
    /** The device bound to the session (`POST /devices`), null before one is registered. */
    deviceId: z.uuid().nullable(),
    /**
     * The card of every shift of today of each doctor reached, a doctor's in order (`GET
     * /queue/today` answers one a doctor): the device shows the shift of its own clock.
     */
    cards: z.array(QueueCard),
    appointments: z.array(OfflineAppointment),
    patients: z.array(OfflinePatient),
    doctors: z.array(QueueDoctor),
    rooms: z.array(OfflineRoom),
    types: z.array(OfflineType),
    settings: OfflineSettings,
    counters: z.array(OfflineCounter),
    /** Offline cash (A-06-08): null without `billing.charge` in the branch or billing set up. */
    billing: OfflineBilling.nullable(),
    /**
     * The voice of the reception's window and the clips it keeps (A-10-03): null while the branch
     * does not call by voice. Without internet the window speaks whatever `speaks` says.
     */
    voice: ScreenVoice.nullable(),
    playList: PlayList.nullable(),
  })
  .meta({ id: 'OfflineSnapshot' });
export type OfflineSnapshot = z.infer<typeof OfflineSnapshot>;

export const OfflineSnapshotQuery = z
  .object({ branchId: z.uuid() })
  .meta({ id: 'OfflineSnapshotQuery' });

export const OfflineChangeOp = z.enum(['upsert', 'delete']).meta({ id: 'OfflineChangeOp' });
export type OfflineChangeOp = z.infer<typeof OfflineChangeOp>;

/** A doctor's part of the snapshot: the cards and the counters of their shifts of today. */
export const OfflineDoctorDay = z
  .object({ cards: z.array(QueueCard), counters: z.array(OfflineCounter) })
  .meta({ id: 'OfflineDoctorDay' });
export type OfflineDoctorDay = z.infer<typeof OfflineDoctorDay>;

/*
 * One changed entity: `upsert` with `data` as a fresh snapshot shows it, or `delete` (`data`
 * null). `doctor` (id: the member) replaces the doctor's cards and counters; `appointment` and
 * `patient` (id: theirs) replace or remove the row.
 */
export const OfflineDoctorChange = z
  .object({
    entity: z.literal('doctor'),
    id: z.uuid(),
    op: OfflineChangeOp,
    data: OfflineDoctorDay.nullable(),
  })
  .meta({ id: 'OfflineDoctorChange' });
export const OfflineAppointmentChange = z
  .object({
    entity: z.literal('appointment'),
    id: z.uuid(),
    op: OfflineChangeOp,
    data: OfflineAppointment.nullable(),
  })
  .meta({ id: 'OfflineAppointmentChange' });
export const OfflinePatientChange = z
  .object({
    entity: z.literal('patient'),
    id: z.uuid(),
    op: OfflineChangeOp,
    data: OfflinePatient.nullable(),
  })
  .meta({ id: 'OfflinePatientChange' });
export const OfflineChangeEntity = z
  .enum(['doctor', 'appointment', 'patient', ...OFFLINE_BILLING_ENTITIES])
  .meta({ id: 'OfflineChangeEntity' });
export type OfflineChangeEntity = z.infer<typeof OfflineChangeEntity>;

const changeVariants = {
  doctor: OfflineDoctorChange,
  appointment: OfflineAppointmentChange,
  patient: OfflinePatientChange,
  ...billingChangeVariants,
} as const;

/** The typed union a change parses to (narrow on `entity`). */
export type OfflineChange =
  | z.infer<typeof OfflineDoctorChange>
  | z.infer<typeof OfflineAppointmentChange>
  | z.infer<typeof OfflinePatientChange>
  | OfflineBillingChange;

/*
 * On the wire one object, `data` per `entity` (checked by the refinement): the Dart client's
 * generator models no `oneOf`, so the document shows `data` as any of them. Parsing yields
 * the typed union above.
 */
export const OfflineChange = z
  .object({
    entity: OfflineChangeEntity,
    id: z.uuid(),
    op: OfflineChangeOp,
    data: z
      .union([OfflineDoctorDay, OfflineAppointment, OfflinePatient, ...OFFLINE_BILLING_DATA])
      .nullable(),
  })
  .superRefine((change, ctx) => {
    const variant = changeVariants[change.entity].safeParse(change);
    if (!variant.success) ctx.addIssue({ code: 'custom', path: ['data'], message: 'data' });
    else if ((change.op === 'delete') !== (change.data === null))
      ctx.addIssue({ code: 'custom', path: ['data'], message: 'op' });
  })
  .meta({ id: 'OfflineChange' }) as unknown as z.ZodType<OfflineChange>;

/** The changes after `since`, in commit order; the next request sends `cursor`. */
export const OfflineChanges = z
  .object({
    cursor: OfflineCursor,
    now: Stamp,
    changes: z.array(OfflineChange),
    /** More changes wait: ask again with `cursor` at once. */
    more: z.boolean(),
  })
  .meta({ id: 'OfflineChanges' });
export type OfflineChanges = z.infer<typeof OfflineChanges>;

export const OfflineChangesQuery = z
  .object({ branchId: z.uuid(), since: OfflineCursor })
  .meta({ id: 'OfflineChangesQuery' });

// Routes: `queue.offline` in the branch (the owner, receptionist and assistant; never a doctor, the
// accountant or a support session): 403 `forbidden` (or `branch_not_held` when held in another
// branch). A branch the clinic does not hold answers 404.

export const offlineSnapshot = defineContract({
  operationId: 'offlineSnapshot',
  method: 'GET',
  path: '/offline/snapshot',
  summary: 'The branch’s today for a reception device, with the cursor of its changes',
  request: { query: OfflineSnapshotQuery },
  responses: { 200: OfflineSnapshot, 403: ErrorEnvelope, 404: ErrorEnvelope },
});

export const offlineChanges = defineContract({
  operationId: 'offlineChanges',
  method: 'GET',
  path: '/offline/changes',
  summary: 'The branch’s changes of today since a cursor, in commit order',
  request: { query: OfflineChangesQuery },
  responses: { 200: OfflineChanges, 403: ErrorEnvelope, 404: ErrorEnvelope, 410: ErrorEnvelope },
});
