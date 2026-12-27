// Cash session routes (spec A-06 criteria 22–26, 46, 49, 33; slice A-06-05; screen contract rows
// «صندوقي», «الصناديق», the Z report). Shapes: billing-sessions.ts. Online only (criterion 27).
// * `GET /billing/sessions/mine?branchId=` (`billing.cash.session` in the branch): the own
//   session (open, or closed today) with its movements, and the last close (improvement 17).
// * `POST /billing/sessions` (`billing.cash.session`): open with a float per enabled currency; one
//   open session per member and branch (409 `session_already_open`; 409 `previous_not_closed`
//   with `sessionId` when the open one is past its branch day).
// * `POST /billing/sessions/:id/expenses`, `…/safe-deposits`, `…/float-adjustments` (own open
//   session): `commandId` is the idempotency key; 409 `session_not_open`; 409 `exceeds_drawer`
//   without the figure.
// * `POST /billing/sessions/:id/count` (own): the blind count by amount or by notes, frozen once
//   saved (409 `already_counted`); `closed`, or `awaiting_approval` when a currency's difference is
//   above the threshold.
// * `POST /billing/sessions/:id/approve`, `…/recount` (`billing.cash.approve` in the branch, with a
//   note; never on one's own session: 403 `own_session`; 409 `not_awaiting`).
// * `GET /billing/sessions?branchId=&date=` (`billing.cash.approve`): the branch day.
// * `GET /billing/sessions/waiting?branchId=` (`billing.cash.approve`): the counted sessions awaiting
//   approval, of any day, the oldest count first (A-13-02).
// * `POST /billing/sessions/:id/remind` (`billing.cash.approve`): 202, stored and signalled; 409
//   `not_not_closed` unless the session is past its day.
// * `GET /billing/sessions/:id/z-report?width=` (own, or `billing.cash.approve`): 409 `not_closed`
//   before the count.
// A session a member may not reach answers 404, as if it did not exist.
import { z } from 'zod';
import { AmountMinor } from './billing-invoices.ts';
import {
  MySession,
  SESSION_RULES,
  Session,
  SessionDay,
  SessionExpenseResult,
  SessionMovement,
  WaitingSessions,
  ZReport,
  ZReportWidth,
} from './billing-sessions.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { FileLink } from './files.ts';
import { BillingCurrency } from './money-shapes.ts';
import { CalendarDate } from './patient-input.ts';

const note = z.string().trim().min(1).max(SESSION_RULES.noteMax);
/** A date that exists (2026-02-30 is 400, never a database error). */
const realDate = (day: string): boolean => {
  const [y = 0, m = 0, d = 0] = day.split('-').map(Number);
  const at = new Date(Date.UTC(y, m - 1, d));
  return at.getUTCFullYear() === y && at.getUTCMonth() === m - 1 && at.getUTCDate() === d;
};
/** A positive amount in minor units. */
const positive = AmountMinor.refine((s) => s !== '0');

/**
 * The idempotency key of a drawer movement: a retry after a lost answer sends the same one, and the
 * movement already written is answered (409 `command_id_taken` for another write's).
 */
const command = { commandId: z.uuid(), deviceTime: z.iso.datetime() };

/** A currency's opening float in minor units (a currency left out opens at zero). */
export const SessionFloatInput = z
  .strictObject({ currency: BillingCurrency, minor: AmountMinor })
  .meta({ id: 'SessionFloatInput' });

export const OpenSessionRequest = z
  .strictObject({ branchId: z.uuid(), float: z.array(SessionFloatInput).max(3) })
  .meta({ id: 'OpenSessionRequest' });
export type OpenSessionRequest = z.infer<typeof OpenSessionRequest>;

export const ExpenseRequest = z
  .strictObject({
    ...command,
    currency: BillingCurrency,
    amount: positive,
    categoryId: z.uuid(),
    note: note.optional(),
    /**
     * A sent `expense_photo` (A-07-09). One not there to take never blocks the expense: it is
     * recorded with `photo` null, and the photo attached later.
     */
    photoFileId: z.uuid().optional(),
  })
  .meta({ id: 'ExpenseRequest' });
export type ExpenseRequest = z.infer<typeof ExpenseRequest>;

export const MovementParams = z.object({ id: z.uuid() }).meta({ id: 'MovementParams' });
export const ExpensePhotoRequest = z
  .strictObject({ fileId: z.uuid() })
  .meta({ id: 'ExpensePhotoRequest' });
export type ExpensePhotoRequest = z.infer<typeof ExpensePhotoRequest>;

export const SafeDepositRequest = z
  .strictObject({ ...command, currency: BillingCurrency, amount: positive, note: note.optional() })
  .meta({ id: 'SafeDepositRequest' });
export type SafeDepositRequest = z.infer<typeof SafeDepositRequest>;

/** A float adjustment: minor units added (positive) or taken out (negative), never zero. */
export const FloatAdjustmentRequest = z
  .strictObject({
    ...command,
    currency: BillingCurrency,
    amount: z
      .string()
      .regex(/^-?[1-9]\d{0,14}$/)
      .meta({ id: 'SignedAmountMinor' }),
    note,
  })
  .meta({ id: 'FloatAdjustmentRequest' });
export type FloatAdjustmentRequest = z.infer<typeof FloatAdjustmentRequest>;

/** A count of one note: its value in major units, as in the context's `notes[]`. */
export const CountNoteInput = z
  .strictObject({
    note: z.string().max(10),
    quantity: z.int().min(0).max(SESSION_RULES.noteQuantityMax),
  })
  .meta({ id: 'CountNoteInput' });

/** One currency's count: `amount` in minor units, or `notes[]` (improvement 16); not both. */
export const CountCurrencyInput = z
  .strictObject({
    currency: BillingCurrency,
    amount: AmountMinor.optional(),
    notes: z.array(CountNoteInput).max(20).optional(),
  })
  .refine((c) => (c.amount === undefined) !== (c.notes === undefined), {
    params: { reason: 'count_currency' },
  })
  .meta({ id: 'CountCurrencyInput' });

/**
 * Every currency of the session, once each (a currency twice: `count_currency`). `commandId`
 * replays the same count.
 */
export const CountRequest = z
  .strictObject({
    commandId: z.uuid(),
    counts: z
      .array(CountCurrencyInput)
      .min(1)
      .max(10)
      .refine((counts) => new Set(counts.map((c) => c.currency)).size === counts.length, {
        params: { reason: 'count_currency' },
      }),
  })
  .meta({ id: 'CountRequest' });
export type CountRequest = z.infer<typeof CountRequest>;

export const ApprovalRequest = z.strictObject({ note }).meta({ id: 'ApprovalRequest' });
export type ApprovalRequest = z.infer<typeof ApprovalRequest>;

export const CashSessionIdParams = z.object({ id: z.uuid() }).meta({ id: 'CashSessionIdParams' });
export const MySessionQuery = z.object({ branchId: z.uuid() }).meta({ id: 'MySessionQuery' });
export const SessionDayQuery = z
  .object({ branchId: z.uuid(), date: CalendarDate.refine(realDate) })
  .meta({ id: 'SessionDayQuery' });
export const WaitingSessionsQuery = z
  .object({ branchId: z.uuid().optional(), branches: z.literal('all').optional() })
  .meta({ id: 'WaitingSessionsQuery' });
export const ZReportQuery = z.object({ width: ZReportWidth }).meta({ id: 'ZReportQuery' });

export const billingSessionMine = defineContract({
  operationId: 'billingSessionMine',
  method: 'GET',
  path: '/billing/sessions/mine',
  summary: 'The own cash session in the branch, its movements and the last close',
  request: { query: MySessionQuery },
  responses: { 200: MySession, 404: ErrorEnvelope },
});

export const billingSessionOpen = defineContract({
  operationId: 'billingSessionOpen',
  method: 'POST',
  path: '/billing/sessions',
  summary: 'Open the own cash session in a branch with a float per currency',
  // 400 `validation_failed` (`currency_off`, `count_currency`); 403 `branch_not_held`;
  // 409 `session_already_open`, `previous_not_closed` (with `sessionId`).
  request: { body: OpenSessionRequest },
  responses: { 201: Session, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingSessionExpense = defineContract({
  operationId: 'billingSessionExpense',
  method: 'POST',
  path: '/billing/sessions/:id/expenses',
  summary: 'Record an expense paid from the own open session',
  // 400 `validation_failed` (`archived_category`, `currency_off`); 404 (another's session, a
  // category the clinic does not have); 409 `session_not_open`, `exceeds_drawer`.
  request: { params: CashSessionIdParams, body: ExpenseRequest },
  responses: { 201: SessionExpenseResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingExpensePhotoPut = defineContract({
  operationId: 'billingExpensePhotoPut',
  method: 'PUT',
  path: '/billing/movements/:id/photo',
  summary: 'Attach the photo of an expense’s paper, or another one in its place',
  // The session's cashier, or `billing.cash.approve` in its branch. 404 `file_not_found`; 409
  // `not_expense`, `session_closed`.
  request: { params: MovementParams, body: ExpensePhotoRequest },
  responses: { 200: SessionMovement, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingExpensePhotoLink = defineContract({
  operationId: 'billingExpensePhotoLink',
  method: 'POST',
  path: '/billing/movements/:id/photo/link',
  summary: 'A link that opens an expense’s photo (writes one audit row)',
  // For the same members. 404 also without a photo.
  request: { params: MovementParams },
  responses: { 200: FileLink, 404: ErrorEnvelope, 503: ErrorEnvelope },
});

export const billingSessionSafeDeposit = defineContract({
  operationId: 'billingSessionSafeDeposit',
  method: 'POST',
  path: '/billing/sessions/:id/safe-deposits',
  summary: 'Take cash from the own open session to the safe',
  // 400 `currency_off`; 409 `session_not_open`, `exceeds_drawer`.
  request: { params: CashSessionIdParams, body: SafeDepositRequest },
  responses: { 201: Session, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingSessionFloatAdjustment = defineContract({
  operationId: 'billingSessionFloatAdjustment',
  method: 'POST',
  path: '/billing/sessions/:id/float-adjustments',
  summary: 'Add to or take from the own open session’s float',
  // 400 `currency_off`; 409 `session_not_open`, `exceeds_drawer` (taking out more than it holds).
  request: { params: CashSessionIdParams, body: FloatAdjustmentRequest },
  responses: { 201: Session, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingSessionCount = defineContract({
  operationId: 'billingSessionCount',
  method: 'POST',
  path: '/billing/sessions/:id/count',
  summary: 'Save the blind count of the own session; expected and difference appear',
  // 400 `validation_failed` (`count_currency`, `note_value`); 409 `already_counted`,
  // `session_not_open` (awaiting approval or closed), `command_id_taken`.
  request: { params: CashSessionIdParams, body: CountRequest },
  responses: { 200: Session, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingSessionApprove = defineContract({
  operationId: 'billingSessionApprove',
  method: 'POST',
  path: '/billing/sessions/:id/approve',
  summary: 'Approve a session’s difference above the threshold; it closes',
  // 403 `own_session`; 409 `not_awaiting`.
  request: { params: CashSessionIdParams, body: ApprovalRequest },
  responses: { 200: Session, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingSessionRecount = defineContract({
  operationId: 'billingSessionRecount',
  method: 'POST',
  path: '/billing/sessions/:id/recount',
  summary: 'Send a session awaiting approval back for a recount',
  // 403 `own_session`; 409 `not_awaiting`.
  request: { params: CashSessionIdParams, body: ApprovalRequest },
  responses: { 200: Session, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingSessionDay = defineContract({
  operationId: 'billingSessionDay',
  method: 'GET',
  path: '/billing/sessions',
  summary: 'A branch day’s cash sessions and its close per currency, never netted',
  // 400 `validation_failed` (`not_today`: a date in the future).
  request: { query: SessionDayQuery },
  responses: { 200: SessionDay, 404: ErrorEnvelope },
});

export const billingSessionsWaiting = defineContract({
  operationId: 'billingSessionsWaiting',
  method: 'GET',
  path: '/billing/sessions/waiting',
  summary: 'The cash sessions awaiting approval, of any day, the oldest count first',
  // Without `branchId`: the session's branch, or every branch where the reader approves; with
  // `branches=all` every one also from a session in one branch, an archived branch's too.
  // 404 for a branch where they do not; `branchId` is then not read.
  request: { query: WaitingSessionsQuery },
  responses: { 200: WaitingSessions, 404: ErrorEnvelope },
});

export const billingSessionRemind = defineContract({
  operationId: 'billingSessionRemind',
  method: 'POST',
  path: '/billing/sessions/:id/remind',
  summary: 'Remind the cashier of a session left open past its day',
  // 409 `not_not_closed`.
  request: { params: CashSessionIdParams },
  responses: { 202: null, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingSessionZReport = defineContract({
  operationId: 'billingSessionZReport',
  method: 'GET',
  path: '/billing/sessions/:id/z-report',
  summary: 'The Z report’s print data of a counted session',
  // 409 `not_closed` (not counted yet).
  request: { params: CashSessionIdParams, query: ZReportQuery },
  responses: { 200: ZReport, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
