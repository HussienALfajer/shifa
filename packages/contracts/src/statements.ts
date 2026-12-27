// The doctors' statements and payouts of slice A-12-03 (spec A-12 criteria 16–22, 45–50, 58; screen
// contract «كشوف الأطباء» and «كشفي»). Shapes: statement-shapes.ts. Online only.
// * `/commissions/statements` (`commissions.view`; a support session reads without the payouts).
// * Approving and showing the open month to the doctor: `commissions.approve`, the owner's.
// * Paying and reversing: `commissions.pay`; nobody their own unless an owner (403 `own_statement`).
// * `/commissions/mine` (`commissions.own`): the doctor's own approved months; the open one with
//   `commissions.own_live`. Another doctor's cannot be asked for.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { BillingCurrency, Money } from './money-shapes.ts';
import {
  PayoutPreview,
  PayoutSource,
  STATEMENT_LIMITS,
  Statement,
  StatementHead,
  StatementMonth,
  StatementState,
} from './statement-shapes.ts';

export * from './statement-shapes.ts';

export const StatementParams = z
  .object({ memberId: z.uuid(), month: StatementMonth })
  .meta({ id: 'StatementParams' });
export const MyStatementParams = z
  .object({ month: StatementMonth })
  .meta({ id: 'MyStatementParams' });
export const PayoutParams = z.object({ id: z.uuid() }).meta({ id: 'PayoutParams' });
export const LiveStatementParams = z
  .object({ memberId: z.uuid() })
  .meta({ id: 'LiveStatementParams' });

export const StatementsQuery = z
  .object({ month: StatementMonth.optional() })
  .meta({ id: 'StatementsQuery' });
export type StatementsQuery = z.infer<typeof StatementsQuery>;

const cursor = z
  .string()
  .regex(/^\d{1,6}$/)
  .optional();
export const StatementQuery = z
  // `all`: every line, for printing.
  .object({ cursor, all: z.stringbool().optional() })
  .meta({ id: 'StatementQuery' });
export type StatementQuery = z.infer<typeof StatementQuery>;

export const MyStatementQuery = z.object({ cursor }).meta({ id: 'MyStatementQuery' });
export type MyStatementQuery = z.infer<typeof MyStatementQuery>;

export const StatementTotals = z
  .object({
    share: Money,
    /** Null in a support session. */
    paid: Money.nullable(),
    remaining: Money.nullable(),
    /** The shares of the ended month nobody approved yet. */
    awaiting: Money,
  })
  .meta({ id: 'StatementTotals' });

export const StatementList = z
  .object({
    month: StatementMonth,
    /** By name; a doctor who left stays while the month holds something of theirs. */
    items: z.array(StatementHead),
    totals: StatementTotals,
    /** The months there are statements of, newest first. */
    months: z.array(StatementMonth),
  })
  .meta({ id: 'StatementList' });
export type StatementList = z.infer<typeof StatementList>;

/** «بانتظار الموافقة» (A-13-02): every ended month of any doctor not approved yet. */
export const WaitingStatements = z
  .object({
    /** The oldest month first, then by name. */
    items: z.array(StatementHead),
  })
  .meta({ id: 'WaitingStatements' });
export type WaitingStatements = z.infer<typeof WaitingStatements>;

export const ApproveStatementRequest = z
  .strictObject({
    commandId: z.uuid(),
    /** The total the owner read; another now answers `total_changed`. */
    expectTotal: Money,
    /** Ticked when a line or the whole month has no rule (criterion 46). */
    acceptNoRule: z.boolean().optional(),
  })
  .meta({ id: 'ApproveStatementRequest' });
export type ApproveStatementRequest = z.infer<typeof ApproveStatementRequest>;

const PositiveMinor = z.string().regex(/^[1-9]\d{0,14}$/);

export const PayoutPreviewRequest = z
  .strictObject({
    source: PayoutSource,
    currency: BillingCurrency,
    /** In the currency's minor units; without it, all that remains. */
    amount: PositiveMinor.optional(),
    all: z.literal(true).optional(),
  })
  .refine((b) => (b.amount === undefined) === (b.all === true), { path: ['amount'] })
  .meta({ id: 'PayoutPreviewRequest' });
export type PayoutPreviewRequest = z.infer<typeof PayoutPreviewRequest>;

const words = z
  .string()
  .trim()
  .min(1)
  .max(STATEMENT_LIMITS.noteMax)
  .refine((t) => !t.includes('\u0000'));

export const PayoutRequest = z
  .strictObject({
    commandId: z.uuid(),
    expectVersion: z.number().int().min(0),
    source: PayoutSource,
    currency: BillingCurrency,
    /** The preview's `rounded`. */
    amount: PositiveMinor,
    /** The preview's `rateId`: another in force now answers `rate_changed`. */
    rateId: z.uuid().nullable(),
    /** Needed outside the drawer: how it was paid. */
    note: words.optional(),
  })
  .refine((b) => b.source === 'drawer' || b.note !== undefined, { path: ['note'] })
  .meta({ id: 'PayoutRequest' });
export type PayoutRequest = z.infer<typeof PayoutRequest>;

export const ReversePayoutRequest = z
  .strictObject({ commandId: z.uuid(), reason: words })
  .meta({ id: 'ReversePayoutRequest' });
export type ReversePayoutRequest = z.infer<typeof ReversePayoutRequest>;

export const LiveStatementRequest = z
  .strictObject({ on: z.boolean() })
  .meta({ id: 'LiveStatementRequest' });
export type LiveStatementRequest = z.infer<typeof LiveStatementRequest>;

export const LiveStatement = z
  .object({ memberId: z.uuid(), liveForDoctor: z.boolean() })
  .meta({ id: 'LiveStatement' });
export type LiveStatement = z.infer<typeof LiveStatement>;

export const MyStatements = z
  .object({
    /** Approved months only, newest first. */
    items: z.array(
      z
        .object({
          month: StatementMonth,
          state: StatementState,
          share: Money,
          paid: Money,
          remaining: Money,
        })
        .meta({ id: 'MyStatementHead' }),
    ),
    /** The open month so far; null while it is not shown to the doctor. */
    live: z
      .object({ month: StatementMonth, share: Money })
      .meta({ id: 'MyLiveStatement' })
      .nullable(),
  })
  .meta({ id: 'MyStatements' });
export type MyStatements = z.infer<typeof MyStatements>;

// 429 `rate_limited` and 503 `report_timeout` as the reports.
const reads = { 403: ErrorEnvelope, 429: ErrorEnvelope, 503: ErrorEnvelope } as const;
const writes = {
  400: ErrorEnvelope,
  403: ErrorEnvelope,
  404: ErrorEnvelope,
  409: ErrorEnvelope,
  503: ErrorEnvelope,
} as const;

export const statementsList = defineContract({
  operationId: 'statementsList',
  method: 'GET',
  path: '/commissions/statements',
  summary: 'The doctors’ statements of a month (the last ended one when none is named)',
  request: { query: StatementsQuery },
  responses: { 200: StatementList, ...reads },
});

export const statementsWaiting = defineContract({
  operationId: 'statementsWaiting',
  method: 'GET',
  path: '/commissions/statements/waiting',
  summary: 'The doctors’ statements of ended months that wait for approval, the oldest month first',
  request: {},
  responses: { 200: WaitingStatements, ...reads },
});

export const statementRead = defineContract({
  operationId: 'statementRead',
  method: 'GET',
  path: '/commissions/statements/:memberId/:month',
  summary: 'One doctor’s statement of a month; 404 before they joined and for a month to come',
  request: { params: StatementParams, query: StatementQuery },
  responses: { 200: Statement, 404: ErrorEnvelope, ...reads },
});

export const statementApprove = defineContract({
  operationId: 'statementApprove',
  method: 'POST',
  path: '/commissions/statements/:memberId/:month/approve',
  summary: 'Freezes the statement of an ended month',
  // 409 `month_open`; `earlier_month_open` (`month`); `no_rule` without `acceptNoRule`;
  // `total_changed` and `already_approved`, both with the fresh `statement`.
  request: { params: StatementParams, body: ApproveStatementRequest },
  responses: { 200: Statement, ...writes },
});

export const payoutPreview = defineContract({
  operationId: 'payoutPreview',
  method: 'POST',
  path: '/commissions/statements/:memberId/:month/payouts/preview',
  summary: 'What a payment would be now, at today’s give rate',
  // 409 `not_approved`; `no_rate_today` (`currency`); `no_open_session`; `drawer_short` (`holds`);
  // `above_remaining`; 403 `own_statement`.
  request: { params: StatementParams, body: PayoutPreviewRequest },
  responses: { 200: PayoutPreview, ...writes },
});

export const payoutCreate = defineContract({
  operationId: 'payoutCreate',
  method: 'POST',
  path: '/commissions/statements/:memberId/:month/payouts',
  summary: 'Pays the doctor, from the payer’s own open drawer or outside it',
  // The preview's errors; 409 `rate_changed` with the fresh `payoutPreview`; `stale`; 400
  // `cash_unit` for an amount the currency's notes cannot make.
  request: { params: StatementParams, body: PayoutRequest },
  responses: { 201: Statement, ...writes },
});

export const payoutReverse = defineContract({
  operationId: 'payoutReverse',
  method: 'POST',
  path: '/commissions/payouts/:id/reverse',
  summary: 'Undoes a payment by an opposite one, with its reason',
  // 409 `already_reversed`; `no_open_session` for a payment that came from a drawer: the money goes
  // back into the open one of whoever reverses it.
  request: { params: PayoutParams, body: ReversePayoutRequest },
  responses: { 201: Statement, ...writes },
});

export const statementLive = defineContract({
  operationId: 'statementLive',
  method: 'PUT',
  path: '/commissions/live/:memberId',
  summary: 'Shows the open month to its doctor, or stops; the same switch as on the team’s page',
  request: { params: LiveStatementParams, body: LiveStatementRequest },
  responses: { 200: LiveStatement, 403: ErrorEnvelope, 404: ErrorEnvelope },
});

export const myStatements = defineContract({
  operationId: 'myStatements',
  method: 'GET',
  path: '/commissions/mine',
  summary: 'The doctor’s own approved months, and the open one when it is shown to them',
  responses: { 200: MyStatements, ...reads },
});

export const myStatementRead = defineContract({
  operationId: 'myStatementRead',
  method: 'GET',
  path: '/commissions/mine/:month',
  summary: 'One of the doctor’s own months; 404 for one not approved, or the open one not shown',
  request: { params: MyStatementParams, query: MyStatementQuery },
  responses: { 200: Statement, 404: ErrorEnvelope, ...reads },
});
