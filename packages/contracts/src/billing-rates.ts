// Exchange rates (spec A-06 criteria 5–8, 34, 50; slice A-06-03; screen contract rows «أسعار
// اليوم», «أسعار الصرف», the no-rate and stale rows of «الدفع»): rates entered by hand against the
// base currency, per clinic with an optional branch override, append-only. A rate is a decimal
// string of currency units per one base unit (`"145.25"`), stored NUMERIC; a change is a signed
// percentage string to two places (`"-3.25"`). Rates are entered online only (criterion 27).
// * `GET /billing/rates/now?branchId=` (`billing.view` in the branch): the rate in force per
//   non-base enabled currency, its state (`fresh`, `stale`, `none_today`), the clinic's rate beside
//   a branch rate, the last rate before today when there is none today, and rates later today.
// * `GET /billing/rates` (`billing.rates.manage`; a support session reads): one scope's history.
// * `POST /billing/rates` (`billing.rates.manage`): a new rate, or the end of a branch rate.
import { z } from 'zod';
import { BillingCurrency } from './billing.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

/** A positive rate as a decimal string: up to 12 integer digits and 10 decimals (BIL-01). */
export const RateText = z
  .string()
  .regex(/^(0|[1-9]\d{0,11})(\.\d{1,10})?$/)
  .refine((s) => /[1-9]/.test(s), { params: { reason: 'rate' } })
  .meta({ id: 'RateText' });

export const RateScope = z.enum(['clinic', 'branch']).meta({ id: 'RateScope' });
export type RateScope = z.infer<typeof RateScope>;

export const RATE_RULES = {
  noteMax: 200,
  reasonMax: 200,
  historyPageMax: 100,
  historyPageDefault: 50,
  /** A value this many times the previous one, or less than its inverse, is refused. */
  oldPoundRatio: 50,
} as const;

/** One rate row (contract, `Rate`). An end of a branch rate carries no values. */
export const BillingRate = z
  .object({
    id: z.uuid(),
    currency: BillingCurrency,
    /** The base currency the rate is against. */
    base: BillingCurrency,
    receive: z.string().nullable(),
    /** Equal to `receive` unless split; never above it. */
    give: z.string().nullable(),
    effectiveAt: z.iso.datetime(),
    scope: RateScope,
    branchId: z.uuid().nullable(),
    /** The author's name as the clinic typed it; null when no longer a member. */
    authorName: z.string().nullable(),
    source: z.enum(['manual']).meta({ id: 'RateSource' }),
    note: z.string().nullable(),
    /** Why a change over the confirmation limit was entered (gap 43). */
    reason: z.string().nullable(),
    /** From the previous rate of the same scope when entered; null for the first (improvement 19). */
    changePct: z.string().nullable(),
    /** This row ends the branch's rate: the clinic's applies again (gap 45). */
    endsBranchOverride: z.boolean(),
    enteredAt: z.iso.datetime(),
  })
  .meta({ id: 'BillingRate' });
export type BillingRate = z.infer<typeof BillingRate>;

/** `fresh`; `stale` older than the clinic's hours; `none_today` none since the branch day began. */
export const RateState = z.enum(['fresh', 'stale', 'none_today']).meta({ id: 'RateState' });
export type RateState = z.infer<typeof RateState>;

/** One currency's tile (contract, `RatesNow.rates[]`). */
export const RateNow = z
  .object({
    currency: BillingCurrency,
    state: RateState,
    /** The rate in force; null when `none_today` (foreign tenders are then blocked). */
    current: BillingRate.nullable(),
    /** The clinic's rate beside a branch rate in force; null otherwise. */
    clinicRate: BillingRate.nullable(),
    /** The rate that would be in force but predates the branch day: only with `none_today`. */
    lastRateBeforeToday: BillingRate.nullable(),
  })
  .meta({ id: 'RateNow' });
export type RateNow = z.infer<typeof RateNow>;

export const RatesNow = z
  .object({
    branchId: z.uuid(),
    base: BillingCurrency,
    enabled: z.array(BillingCurrency),
    /** One tile per non-base enabled currency, in the catalogue's order. */
    rates: z.array(RateNow),
    /** Rates later today, not in force before their time (criterion 6, gap 6), soonest first. */
    next: z.array(BillingRate),
    staleHours: z.int(),
    serverTime: z.iso.datetime(),
  })
  .meta({ id: 'RatesNow' });
export type RatesNow = z.infer<typeof RatesNow>;

export const RatesNowQuery = z.object({ branchId: z.uuid() }).meta({ id: 'RatesNowQuery' });

export const RateHistoryQuery = z
  .object({
    currency: BillingCurrency,
    scope: RateScope,
    branchId: z.uuid().optional(),
    cursor: z
      .string()
      .regex(/^\d{1,9}$/)
      .optional(),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(RATE_RULES.historyPageMax)
      .default(RATE_RULES.historyPageDefault),
  })
  .refine((q) => (q.scope === 'branch') === (q.branchId !== undefined), {
    params: { reason: 'branch_scope' },
    path: ['branchId'],
  })
  .meta({ id: 'RateHistoryQuery' });

export const RateHistory = z
  .object({
    /** Newest first by effective time, then by entry. */
    items: z.array(BillingRate),
    nextCursor: z.string().nullable(),
    total: z.int().min(0),
    /** The scope's rate in force now; null when none (or a branch rate ended). */
    current: BillingRate.nullable(),
  })
  .meta({ id: 'RateHistory' });
export type RateHistory = z.infer<typeof RateHistory>;

const text = (max: number) => z.string().trim().min(1).max(max);

/**
 * A new rate (`receive`, optional `give`), or with `endsBranchOverride` the end of a branch rate
 * (no values). `effectiveAt` absent is now; otherwise a time later in the branch day.
 */
export const EnterRateRequest = z
  .strictObject({
    currency: BillingCurrency,
    scope: RateScope,
    branchId: z.uuid().optional(),
    receive: RateText.optional(),
    give: RateText.optional(),
    effectiveAt: z.iso.datetime().optional(),
    note: text(RATE_RULES.noteMax).optional(),
    confirmLargeChange: z.boolean().optional(),
    reason: text(RATE_RULES.reasonMax).optional(),
    endsBranchOverride: z.boolean().optional(),
  })
  .refine((b) => (b.scope === 'branch') === (b.branchId !== undefined), {
    params: { reason: 'branch_scope' },
    path: ['branchId'],
  })
  .refine(
    (b) =>
      b.endsBranchOverride === true
        ? b.receive === undefined && b.give === undefined && b.scope === 'branch'
        : b.receive !== undefined,
    {
      params: { reason: 'rate' },
      path: ['receive'],
    },
  )
  .refine((b) => b.confirmLargeChange !== true || b.reason !== undefined, {
    params: { reason: 'reason_required' },
    path: ['reason'],
  })
  .meta({ id: 'EnterRateRequest' });
export type EnterRateRequest = z.infer<typeof EnterRateRequest>;

export const EnterRateResult = z
  .object({ rate: BillingRate, now: RatesNow.nullable() })
  .meta({ id: 'EnterRateResult' });
export type EnterRateResult = z.infer<typeof EnterRateResult>;

export const billingRatesNow = defineContract({
  operationId: 'billingRatesNow',
  method: 'GET',
  path: '/billing/rates/now',
  summary: 'The rates in force in the branch, their states and the rates later today',
  // 403 `branch_not_held`; 404 (a branch the clinic does not have).
  request: { query: RatesNowQuery },
  responses: { 200: RatesNow, 404: ErrorEnvelope },
});

export const billingRateHistory = defineContract({
  operationId: 'billingRateHistory',
  method: 'GET',
  path: '/billing/rates',
  summary: 'One scope’s rates, newest first, with each change from the previous one',
  // 400 `validation_failed` (`branch_scope`); 404 (a branch the clinic does not have).
  request: { query: RateHistoryQuery },
  responses: { 200: RateHistory, 404: ErrorEnvelope },
});

export const billingRateEnter = defineContract({
  operationId: 'billingRateEnter',
  method: 'POST',
  path: '/billing/rates',
  summary: 'Enter a rate (clinic or branch), or end a branch rate; append-only',
  // 400 `validation_failed` (`give_above_receive`, `old_pound` with `previous`, `not_today`,
  // `base_currency`, `currency_off`, `branch_scope`, `reason_required`, `rate`); 403
  // `branch_not_held`; 404; 409 `large_change` (with `changePct`, `confirmPct`),
  // `no_branch_override`.
  request: { body: EnterRateRequest },
  responses: { 201: EnterRateResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
