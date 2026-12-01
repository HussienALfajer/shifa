// «إعدادات الدور» (spec A-05 criteria 5, 29, 44; slice A-05-03; the screen contract's rows
// Settings, Save a doctor's rule or room, Save the branch's ticket and label): per doctor × branch
// the walk-in rule (one walk-in after every N booked patients, N 1–10, default 2, or «حسب الوصول»
// for everyone) and the default room; per branch the ticket's width and what tickets and screens
// name (the doctor and the room, or the room only). A rule saved while the doctor's shift is live
// applies from their next occurrence (`pending`, `appliesFrom`; G16); the room applies at once
// (G17). Saves carry the `updatedAt` they were decided on (`expectedUpdatedAt`; 409 `stale`).
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { ShiftMode } from './shift-mode.ts';

const Stamp = z.iso.datetime();

export const QUEUE_SETTING_RULES = {
  walkInNMin: 1,
  walkInNMax: 10,
  walkInNDefault: 2,
} as const;

/** «بعد كل N» or «حسب الوصول» (criterion 5). */
export const QueueWalkInRule = z.enum(['every_n', 'arrival']).meta({ id: 'QueueWalkInRule' });
export type QueueWalkInRule = z.infer<typeof QueueWalkInRule>;

/** The ticket's paper width in millimetres (criterion 29). */
export const QueueTicketWidth = z.enum(['58', '80']).meta({ id: 'QueueTicketWidth' });
export type QueueTicketWidth = z.infer<typeof QueueTicketWidth>;

/** What tickets and screens name: the doctor and the room, or the room only (criterion 29). */
export const QueueTicketLabel = z
  .enum(['doctor_and_room', 'room'])
  .meta({ id: 'QueueTicketLabel' });
export type QueueTicketLabel = z.infer<typeof QueueTicketLabel>;

const WalkInN = z.int().min(QUEUE_SETTING_RULES.walkInNMin).max(QUEUE_SETTING_RULES.walkInNMax);

/** The doctor's shifts in the branch: their modes and weekdays (0 Sunday … 6 Saturday). */
export const QueueModesSummary = z
  .object({ modes: z.array(ShiftMode), weekdays: z.array(z.int().min(0).max(6)) })
  .meta({ id: 'QueueModesSummary' });

/** A rule saved for the doctor's next occurrence, not yet applied. */
export const QueuePendingRule = z
  .object({ walkInRule: QueueWalkInRule, n: WalkInN, appliesFrom: Stamp })
  .meta({ id: 'QueuePendingRule' });

export const QueueDoctorSetting = z
  .object({
    memberId: z.uuid(),
    name: z.string(),
    modesSummary: QueueModesSummary,
    walkInRule: QueueWalkInRule,
    n: WalkInN,
    defaultRoomId: z.uuid().nullable(),
    pending: QueuePendingRule.nullable(),
  })
  .meta({ id: 'QueueDoctorSetting' });
export type QueueDoctorSetting = z.infer<typeof QueueDoctorSetting>;

export const QueueSettingsRoom = z
  .object({ id: z.uuid(), name: z.string() })
  .meta({ id: 'QueueSettingsRoom' });

export const QueueBranchSettings = z
  .object({ ticketWidth: QueueTicketWidth, ticketLabel: QueueTicketLabel })
  .meta({ id: 'QueueBranchSettings' });
export type QueueBranchSettings = z.infer<typeof QueueBranchSettings>;

/** `updatedAt`: the branch's last save of any of these (null before the first). */
export const QueueSettings = z
  .object({
    doctors: z.array(QueueDoctorSetting),
    rooms: z.array(QueueSettingsRoom),
    branch: QueueBranchSettings,
    updatedAt: Stamp.nullable(),
  })
  .meta({ id: 'QueueSettings' });
export type QueueSettings = z.infer<typeof QueueSettings>;

export const QueueSettingsQuery = z
  .object({ branchId: z.uuid() })
  .meta({ id: 'QueueSettingsQuery' });

export const QueueDoctorSettingParams = z
  .object({ memberId: z.uuid() })
  .meta({ id: 'QueueDoctorSettingParams' });

export const QueueBranchSettingParams = z
  .object({ branchId: z.uuid() })
  .meta({ id: 'QueueBranchSettingParams' });

export const UpdateQueueDoctorSettingRequest = z
  .strictObject({
    walkInRule: QueueWalkInRule,
    n: WalkInN,
    /** An active room of the branch (404 otherwise), or null for none. */
    defaultRoomId: z.uuid().nullable(),
    expectedUpdatedAt: Stamp.nullable(),
  })
  .meta({ id: 'UpdateQueueDoctorSettingRequest' });
export type UpdateQueueDoctorSettingRequest = z.infer<typeof UpdateQueueDoctorSettingRequest>;

/** The doctor's row, when its rule applies («يسري من دوره التالي») and the new `updatedAt`. */
export const QueueDoctorSettingResult = z
  .object({ doctor: QueueDoctorSetting, appliesFrom: Stamp, updatedAt: Stamp })
  .meta({ id: 'QueueDoctorSettingResult' });
export type QueueDoctorSettingResult = z.infer<typeof QueueDoctorSettingResult>;

export const UpdateQueueBranchSettingsRequest = z
  .strictObject({
    ticketWidth: QueueTicketWidth,
    ticketLabel: QueueTicketLabel,
    expectedUpdatedAt: Stamp.nullable(),
  })
  .meta({ id: 'UpdateQueueBranchSettingsRequest' });
export type UpdateQueueBranchSettingsRequest = z.infer<typeof UpdateQueueBranchSettingsRequest>;

export const QueueBranchSettingsResult = z
  .object({ branch: QueueBranchSettings, updatedAt: Stamp })
  .meta({ id: 'QueueBranchSettingsResult' });
export type QueueBranchSettingsResult = z.infer<typeof QueueBranchSettingsResult>;

// Routes: `queue.setup.manage` (the owner) in the branch; a support session reads. A branch the
// clinic does not hold, or a member who is not a doctor of the branch, answers 404.

export const queueSettings = defineContract({
  operationId: 'queueSettings',
  method: 'GET',
  path: '/queue/settings',
  summary: 'The branch’s queue settings: each doctor’s walk-in rule and room, tickets',
  request: { query: QueueSettingsQuery },
  responses: { 200: QueueSettings, 404: ErrorEnvelope },
});

export const queueDoctorSettingUpdate = defineContract({
  operationId: 'queueDoctorSettingUpdate',
  method: 'PATCH',
  path: '/queue/settings/doctors/:memberId',
  summary: 'Save a doctor’s walk-in rule (from their next occurrence) and default room',
  // 409 `stale`; 400 `validation_failed` (`n`); 404 (a room not active in the branch).
  request: {
    params: QueueDoctorSettingParams,
    query: QueueSettingsQuery,
    body: UpdateQueueDoctorSettingRequest,
  },
  responses: { 200: QueueDoctorSettingResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueBranchSettingsUpdate = defineContract({
  operationId: 'queueBranchSettingsUpdate',
  method: 'PATCH',
  path: '/queue/settings/branch/:branchId',
  summary: 'Save the branch’s ticket width and what tickets and screens name',
  // 409 `stale`, `setting_locked`.
  request: { params: QueueBranchSettingParams, body: UpdateQueueBranchSettingsRequest },
  responses: { 200: QueueBranchSettingsResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
