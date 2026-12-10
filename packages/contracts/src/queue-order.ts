// The queue's order by hand (spec A-05 criteria 8, 30, 33; slice A-05-03; the screen contract's
// rows «الدور اليوم» Emergency and Order): «طارئ» puts a waiting patient at the top with a reason
// key; a move takes a waiting patient up, down, after the next one («تخطٍّ») or after a chosen
// patient of the same queue, kept until the patient leaves waiting (mark `manual_order`). Both
// take the queue write's envelope (`commandId`, `deviceTime`); a move also the card's `version`
// it was decided on (`expectVersion`): another write since answers 409 `stale` with the fresh
// card (`error.card`), which the screen draws at once.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { QueueCommandRequest, QueueMoveResult } from './queue.ts';
import { EmergencyReason } from './queue-card.ts';

export const QueueEntryParams = z
  .object({ appointmentId: z.uuid() })
  .meta({ id: 'QueueEntryParams' });

export const QueueEmergencyRequest = QueueCommandRequest.extend({
  reason: EmergencyReason,
}).meta({ id: 'QueueEmergencyRequest' });
export type QueueEmergencyRequest = z.infer<typeof QueueEmergencyRequest>;

/** `up` and `down` one place; `skip` after the next waiting patient; `after` a chosen one. */
export const QueueMoveTo = z.enum(['up', 'down', 'skip', 'after']).meta({ id: 'QueueMoveTo' });
export type QueueMoveTo = z.infer<typeof QueueMoveTo>;

/**
 * `appointmentId` with `after` only: a waiting patient of the same queue (400
 * `validation_failed`, reason `move_target`, otherwise).
 */
export const QueueMoveRequest = QueueCommandRequest.extend({
  expectVersion: z.int().min(0),
  to: QueueMoveTo,
  appointmentId: z.uuid().optional(),
}).meta({ id: 'QueueMoveRequest' });
export type QueueMoveRequest = z.infer<typeof QueueMoveRequest>;

export const queueEmergency = defineContract({
  operationId: 'queueEmergency',
  method: 'POST',
  path: '/queue/entries/:appointmentId/emergency',
  summary: 'Put a waiting patient at the top of the queue as an emergency («طارئ»)',
  // 409 `invalid_transition` (not waiting; with `status`), `not_today`, `command_id_taken`;
  // 403 `device_mismatch`, `device_required`.
  request: { params: QueueEntryParams, body: QueueEmergencyRequest },
  responses: { 200: QueueMoveResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueMove = defineContract({
  operationId: 'queueMove',
  method: 'POST',
  path: '/queue/entries/:appointmentId/move',
  summary: 'Move a waiting patient up, down, after the next one or after a chosen patient',
  // 409 `stale` (with the fresh `card`), `invalid_transition` (not waiting; with `status`),
  // `not_today`, `command_id_taken`; 400 `validation_failed` (`move_target`); 403
  // `device_mismatch`, `device_required`.
  request: { params: QueueEntryParams, body: QueueMoveRequest },
  responses: { 200: QueueMoveResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
