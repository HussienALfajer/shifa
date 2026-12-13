// The shapes of exchange rates (slice A-06-03), apart from the routes so the error envelope can
// carry `RatesNow` (409 `rates_changed`, A-06-06) without an import cycle. Routes:
// billing-rates.ts.
import { z } from 'zod';
import { BillingCurrency } from './money-shapes.ts';

export const RateScope = z.enum(['clinic', 'branch']).meta({ id: 'RateScope' });
export type RateScope = z.infer<typeof RateScope>;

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
