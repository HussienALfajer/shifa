// «الحجز عبر الإنترنت» (spec A-11a criteria 14, 45, 46, 56, 64; slice A-11a-02; the screen contract's
// rows of `A11Online`): what a doctor's schedule in a branch offers online. Off until turned on.
// `booking.online.manage`: the owner and a receptionist set every doctor's of their branches, a
// doctor their own (another's id answers 404). A change applies to new bookings only.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { Listing } from './public-shapes.ts';
import { PUBLIC_RULES, publicText } from './public-text.ts';

export const ONLINE_RULES = {
  daysAheadMin: 1,
  daysAheadMax: 60,
  daysAhead: 30,
  noticeHoursMax: 48,
  noticeHours: 2,
  maxPerShiftMax: 200,
  deadlineHoursMax: 72,
  deadlineHours: 4,
  typesMax: 50,
  /** With approval no time nearer than this is offered, whatever the notice says (gap 26). */
  approvalAheadHours: 3,
} as const;

/** `slots`: some shift gives times; `queue`: some shift gives numbers. */
export const OnlineMode = z.enum(['slots', 'queue']).meta({ id: 'OnlineMode' });
export type OnlineMode = z.infer<typeof OnlineMode>;

const fields = {
  on: z.boolean(),
  typeIds: z.array(z.uuid()).max(ONLINE_RULES.typesMax),
  daysAhead: z.int().min(ONLINE_RULES.daysAheadMin).max(ONLINE_RULES.daysAheadMax),
  noticeHours: z.int().min(0).max(ONLINE_RULES.noticeHoursMax),
  /** Online bookings a shift takes at most; null: no limit of its own. */
  maxPerShift: z.int().min(1).max(ONLINE_RULES.maxPerShiftMax).nullable(),
  deadlineHours: z.int().min(0).max(ONLINE_RULES.deadlineHoursMax),
  approval: z.boolean(),
};

/** `version`: of `bring`, for its save. */
export const OnlineType = z
  .object({
    id: z.uuid(),
    name: z.string(),
    minutes: z.int().min(1),
    bring: z.string().nullable(),
    version: z.int().min(0),
  })
  .meta({ id: 'OnlineType' });
export type OnlineType = z.infer<typeof OnlineType>;

export const OnlineDoctor = z
  .object({ memberId: z.uuid(), name: z.string() })
  .meta({ id: 'OnlineDoctor' });
export const OnlineBranch = z
  .object({ id: z.uuid(), name: z.string() })
  .meta({ id: 'OnlineBranch' });

export const OnlineRule = z
  .object({
    scheduleId: z.uuid(),
    doctor: OnlineDoctor,
    branch: OnlineBranch,
    modes: z.array(OnlineMode),
    ...fields,
    listing: Listing,
    /** The active types the doctor offers, to choose from. */
    types: z.array(OnlineType),
    /** 0 before the first save: the values are the defaults. */
    version: z.int().min(0),
  })
  .meta({ id: 'OnlineRule' });
export type OnlineRule = z.infer<typeof OnlineRule>;

export const OnlineRuleList = z
  .object({ items: z.array(OnlineRule) })
  .meta({ id: 'OnlineRuleList' });
export type OnlineRuleList = z.infer<typeof OnlineRuleList>;

export const SaveOnlineRuleRequest = z
  .strictObject({ commandId: z.uuid(), expectVersion: z.int().min(0), ...fields })
  .refine((r) => !r.on || r.typeIds.length > 0, {
    path: ['typeIds'],
    params: { reason: 'no_type' },
  })
  .meta({ id: 'SaveOnlineRuleRequest' });
export type SaveOnlineRuleRequest = z.infer<typeof SaveOnlineRuleRequest>;

/** For the question before switching off, which cancels neither (gap 16). */
export const OnlineCount = z
  .object({ booked: z.int().min(0), requests: z.int().min(0) })
  .meta({ id: 'OnlineCount' });
export type OnlineCount = z.infer<typeof OnlineCount>;

export const SetBringRequest = z
  .strictObject({
    commandId: z.uuid(),
    expectVersion: z.int().min(0),
    bring: publicText(PUBLIC_RULES.bringMax).nullable(),
  })
  .meta({ id: 'SetBringRequest' });
export type SetBringRequest = z.infer<typeof SetBringRequest>;

export const OnlineRulesQuery = z.object({ branchId: z.uuid() }).meta({ id: 'OnlineRulesQuery' });
export const OnlineScheduleParams = z
  .object({ scheduleId: z.uuid() })
  .meta({ id: 'OnlineScheduleParams' });
export const OnlineTypeParams = z.object({ typeId: z.uuid() }).meta({ id: 'OnlineTypeParams' });

export const onlineRulesList = defineContract({
  operationId: 'onlineRulesList',
  method: 'GET',
  path: '/booking/online-rules',
  summary: 'The online rules of a branch’s doctors; a doctor’s own only',
  // 403 `branch_not_held`.
  request: { query: OnlineRulesQuery },
  responses: { 200: OnlineRuleList, 404: ErrorEnvelope },
});

export const onlineRuleSave = defineContract({
  operationId: 'onlineRuleSave',
  method: 'PUT',
  path: '/booking/online-rules/:scheduleId',
  summary: 'Save what a doctor’s schedule in a branch offers online',
  // 400 `validation_failed`: a range, `no_type`, or `not_offered` (a type the doctor does not
  // offer); 409 `stale`.
  request: { params: OnlineScheduleParams, body: SaveOnlineRuleRequest },
  responses: { 200: OnlineRule, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const onlineRuleCount = defineContract({
  operationId: 'onlineRuleCount',
  method: 'GET',
  path: '/booking/online-rules/:scheduleId/online-count',
  summary: 'The online bookings and requests that stay when it is switched off',
  request: { params: OnlineScheduleParams },
  responses: { 200: OnlineCount, 404: ErrorEnvelope },
});

export const onlineTypeBring = defineContract({
  operationId: 'onlineTypeBring',
  method: 'PUT',
  path: '/booking/types/:typeId/bring',
  summary: 'What a patient brings to a type of appointment: one text for every doctor',
  // 403 to a doctor, who reads it; 409 `stale`.
  request: { params: OnlineTypeParams, body: SetBringRequest },
  responses: { 200: OnlineType, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
