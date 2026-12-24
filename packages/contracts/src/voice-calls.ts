// «سجل النداءات» (spec A-10 criteria 24, 42; slice A-10-03; the screen contract's rows): the
// branch's calls of today in its own zone, with what each screen did. Numbers and places, never a
// patient's name.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { CallConfirmState, CallResult } from './voice-sound.ts';

const Stamp = z.iso.datetime();
const count = z.int().min(0);

export const CALL_LOG_RULES = { page: 50 } as const;

export const CallLogKind = z.enum(['call', 'recall']).meta({ id: 'CallLogKind' });

export const CallLogItem = z
  .object({
    callId: z.uuid(),
    at: Stamp,
    ticketNumber: z.int().min(1),
    /** Where the patient was called to: the room's name, else the doctor's. */
    destination: z.string(),
    doctorName: z.string(),
    /** Who pressed; null for who is no longer a member. */
    calledBy: z.string().nullable(),
    kind: CallLogKind,
    undone: z.boolean(),
    /** `unconfirmed`: a screen ought to have said it and none did («لم يُسمع»). */
    state: CallConfirmState,
    results: z.array(CallResult),
  })
  .meta({ id: 'CallLogItem' });
export type CallLogItem = z.infer<typeof CallLogItem>;

/** Totals of the day, whatever `unheard` says; the calls taken back are in none of them. */
export const CallLogSummary = z
  .object({ calls: count, heard: count, unheard: count, recalls: count })
  .meta({ id: 'CallLogSummary' });
export type CallLogSummary = z.infer<typeof CallLogSummary>;

export const CallLog = z
  .object({
    timeZone: z.string(),
    /** Newest first. */
    items: z.array(CallLogItem),
    summary: CallLogSummary,
    /** False: the branch does not call by voice, and the results are not shown. */
    voiceEnabled: z.boolean(),
    nextCursor: z.string().nullable(),
  })
  .meta({ id: 'CallLog' });
export type CallLog = z.infer<typeof CallLog>;

export const CallLogQuery = z
  .object({
    branchId: z.uuid(),
    memberId: z.uuid().optional(),
    unheard: z.stringbool().optional(),
    cursor: z
      .string()
      .regex(/^\d{1,15}_[0-9a-f-]{36}$/)
      .optional(),
  })
  .meta({ id: 'CallLogQuery' });
export type CallLogQuery = z.infer<typeof CallLogQuery>;

export const queueCallLog = defineContract({
  operationId: 'queueCallLog',
  method: 'GET',
  path: '/queue/calls',
  summary: 'The branch’s calls of today and what each screen did with them',
  // `queue.view`; a doctor without the board's right gets their own calls, whatever `memberId` says.
  request: { query: CallLogQuery },
  responses: { 200: CallLog, 404: ErrorEnvelope },
});
