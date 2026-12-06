// «مراجع بدون موعد» (spec A-05 criteria 5, 6, 38; SCH-16; slice A-05-03; the screen contract's
// rows "Doctors in a shift now" and "Add"): the branch's doctors with a shift occurrence today,
// each available only while that shift is live (`before_shift` with its start, or `ended`), with
// the place a walk-in would take by the doctor's rule (`placeAfter`: the waiting it would follow,
// display names), how many wait before it (`ahead`), the next number and whether it is past a
// queue shift's capacity (warned, never blocked). A walk-in is added in one transaction with a
// new chart when `newPatient` is sent (A-03's registration, its client id kept across retries):
// it waits at once, with the next number of the occurrence's counter, and holds no calendar time
// (OD-174). `commandId` is the idempotency key, as for every queue write.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { CreatePatientRequest } from './patients.ts';
import { QueueCommandRequest } from './queue.ts';
import { QueueCard, QueueEntry, QueueRoom } from './queue-card.ts';
import { QueueWalkInRule } from './queue-settings.ts';
import { Ticket } from './queue-tickets.ts';
import { ShiftMode } from './shift-mode.ts';

const Stamp = z.iso.datetime();

/** Why a doctor cannot take a walk-in now. */
export const QueueWalkInUnavailable = z
  .enum(['before_shift', 'ended'])
  .meta({ id: 'QueueWalkInUnavailable' });

export const QueueWalkInRuleView = z
  .object({ rule: QueueWalkInRule, n: z.int().min(1).max(10) })
  .meta({ id: 'QueueWalkInRuleView' });

/**
 * A doctor of the branch with a shift today: its occurrence (`queueId`, mode, room from A-05-04);
 * `available` while it is live, else `reason` (`before_shift` with `startsAt`, or `ended`).
 * `expectedAt`: when a walk-in added now would be expected (A-05-04); `delayMinutes` the doctor's
 * delay in minutes (null without one, 0 once «بدأ»).
 */
export const QueueWalkInDoctor = z
  .object({
    memberId: z.uuid(),
    name: z.string(),
    queueId: z.uuid(),
    room: QueueRoom.nullable(),
    mode: ShiftMode,
    available: z.boolean(),
    reason: QueueWalkInUnavailable.nullable(),
    startsAt: Stamp.nullable(),
    ahead: z.int().min(0),
    expectedAt: Stamp.nullable(),
    delayMinutes: z.int().min(0).nullable(),
    placeAfter: z.array(z.string()),
    rule: QueueWalkInRuleView,
    nextNumber: z.int().min(1),
    overCapacity: z.boolean(),
  })
  .meta({ id: 'QueueWalkInDoctor' });
export type QueueWalkInDoctor = z.infer<typeof QueueWalkInDoctor>;

export const QueueWalkInOptions = z
  .object({ doctors: z.array(QueueWalkInDoctor) })
  .meta({ id: 'QueueWalkInOptions' });
export type QueueWalkInOptions = z.infer<typeof QueueWalkInOptions>;

export const QueueWalkInOptionsQuery = z
  .object({ branchId: z.uuid() })
  .meta({ id: 'QueueWalkInOptionsQuery' });

/**
 * A walk-in for a doctor in a shift now: `patientId` of a chart, or `newPatient` (A-03's
 * registration, `patients.create`), one of them (400 `validation_failed` otherwise).
 */
export const AddWalkInRequest = QueueCommandRequest.extend({
  branchId: z.uuid(),
  doctorMemberId: z.uuid(),
  typeId: z.uuid(),
  patientId: z.uuid().optional(),
  newPatient: CreatePatientRequest.optional(),
}).meta({ id: 'AddWalkInRequest' });
export type AddWalkInRequest = z.infer<typeof AddWalkInRequest>;

export const WalkInPatientRef = z
  .object({ id: z.uuid(), fileNumber: z.int().min(1) })
  .meta({ id: 'WalkInPatientRef' });

/** The walk-in waiting, its chart, its card redrawn and its ticket to print (A-05-07). */
export const AddWalkInResult = z
  .object({ entry: QueueEntry, patient: WalkInPatientRef, card: QueueCard, ticket: Ticket })
  .meta({ id: 'AddWalkInResult' });
export type AddWalkInResult = z.infer<typeof AddWalkInResult>;

export const queueWalkInOptions = defineContract({
  operationId: 'queueWalkInOptions',
  method: 'GET',
  path: '/queue/walk-in-options',
  summary: 'The branch’s doctors with a shift today, and where a walk-in would go now',
  request: { query: QueueWalkInOptionsQuery },
  responses: { 200: QueueWalkInOptions, 404: ErrorEnvelope },
});

export const queueWalkIn = defineContract({
  operationId: 'queueWalkIn',
  method: 'POST',
  path: '/queue/walk-ins',
  summary: 'Add a walk-in (with a new chart, in one transaction) to a doctor’s shift now',
  // 409 `no_shift_now`, `command_id_taken`, `patient_id_taken`; 400 `validation_failed`; 403
  // `device_mismatch`, `device_required`, `forbidden` (a new chart without `patients.create`).
  request: { body: AddWalkInRequest },
  responses: { 201: AddWalkInResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
