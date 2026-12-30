// Billing setup (spec A-06 criteria 1–4, 32, 52; slice A-06-02; screen contract rows «إعدادات
// الفوترة», Guards card, Open the dialog): the shared money shapes, the owner's billing settings
// (`GET/PUT /billing/settings`, `POST /billing/settings/base`) and the narrower context every
// billing screen reads (`GET /billing/context`). Money on the wire: an amount is
// `{ currency, minor }` with minor units as an integer string; a rate, a cash unit and a
// percentage are decimal strings; never a JSON number for money (contract, "Money on the wire").
import { PLAN_LIMITS } from '@shifa/dental-plans/kinds';
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { BillingCurrency } from './money-shapes.ts';
import { QueueTicketWidth } from './queue-settings.ts';

export { BillingCurrency, MinorUnits, Money, OverdueAmount } from './money-shapes.ts';

/** A positive amount in major units as a decimal string (a cash unit, a note): `"10"`, `"0.25"`. */
const MajorText = /^(0|[1-9]\d{0,3})(\.\d{1,2})?$/;

/** A percentage as a decimal string, 0 to 100 with at most two decimals (`"10"`, `"2.5"`). */
export const PercentText = z
  .string()
  .regex(/^(0|[1-9]\d{0,2})(\.\d{1,2})?$/)
  .refine(
    (s) => Number.parseInt(s, 10) <= 100 && !(s.startsWith('100.') && /[1-9]/.test(s.slice(4))),
    {
      params: { reason: 'percent' },
    },
  )
  .meta({ id: 'PercentText' });

/** Rounding of cash: to the nearest unit, a tie in the patient's favour (BIL-04). */
export const BillingRounding = z.enum(['nearest_patient_favour']).meta({ id: 'BillingRounding' });

export const BILLING_SETTING_RULES = {
  staleHoursMin: 1,
  staleHoursMax: 24,
  closeThresholdMax: 100,
  /** The override maximum is at most 10% (gap 54). */
  overrideMaxPct: 10,
  /** At most 20 expense categories, archived ones included (contract, max_categories). */
  maxCategories: 20,
  categoryLabelMax: 40,
  baseReasonMax: 200,
} as const;

/** A currency's cash unit (major units) and its notes in circulation, smallest first. */
export const BillingCashUnit = z
  .object({ currency: BillingCurrency, unit: z.string(), notes: z.array(z.string()) })
  .meta({ id: 'BillingCashUnit' });
export type BillingCashUnit = z.infer<typeof BillingCashUnit>;

/** A branch's enabled currencies, and those its open cash sessions hold (gap 55; A-06-05). */
export const BillingBranchCurrencies = z
  .object({
    branchId: z.uuid(),
    enabled: z.array(BillingCurrency),
    lockedOn: z.array(BillingCurrency),
  })
  .meta({ id: 'BillingBranchCurrencies' });
export type BillingBranchCurrencies = z.infer<typeof BillingBranchCurrencies>;

/** The base currency and its lock (BIL-03, criterion 3). */
export const BillingBase = z
  .object({
    currency: BillingCurrency,
    locked: z.boolean(),
    firstPostingAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'BillingBase' });
export type BillingBase = z.infer<typeof BillingBase>;

export const BillingExpenseCategory = z
  .object({
    id: z.uuid(),
    label: z.string(),
    archived: z.boolean(),
    /** Expenses filed under it (A-06-05). */
    useCount: z.int().min(0),
  })
  .meta({ id: 'BillingExpenseCategory' });
export type BillingExpenseCategory = z.infer<typeof BillingExpenseCategory>;

export const BillingSettings = z
  .object({
    branches: z.array(BillingBranchCurrencies),
    cashUnits: z.array(BillingCashUnit),
    rounding: BillingRounding,
    base: BillingBase,
    sypDisplay: z.boolean(),
    staleHours: z.int(),
    confirmChangePct: z.string(),
    overrideMaxPct: z.string(),
    discountLimitPct: z.string(),
    closeThresholdUnits: z.int(),
    /** How many days a dental offer holds when nothing else is said (B-02-02). */
    offerDays: z.int(),
    expenseCategories: z.array(BillingExpenseCategory),
    updatedAt: z.iso.datetime().nullable(),
    updatedByName: z.string().nullable(),
    version: z.int().min(0),
  })
  .meta({ id: 'BillingSettings' });
export type BillingSettings = z.infer<typeof BillingSettings>;

export const BillingBranchCurrenciesInput = z
  .strictObject({ branchId: z.uuid(), enabled: z.array(BillingCurrency).max(3) })
  .refine((b) => b.enabled.length > 0, { params: { reason: 'last_currency' }, path: ['enabled'] })
  .meta({ id: 'BillingBranchCurrenciesInput' });

export const BillingCashUnitInput = z
  .strictObject({
    currency: BillingCurrency,
    unit: z
      .string()
      .refine((s) => MajorText.test(s) && /[1-9]/.test(s), { params: { reason: 'cash_unit' } }),
  })
  .meta({ id: 'BillingCashUnitInput' });

/** A category: with `id` an existing one (renamed, moved, archived or restored), without a new one. */
export const BillingExpenseCategoryInput = z
  .strictObject({
    id: z.uuid().optional(),
    label: z.string().trim().min(1).max(BILLING_SETTING_RULES.categoryLabelMax),
    archived: z.boolean(),
  })
  .meta({ id: 'BillingExpenseCategoryInput' });

/**
 * A save of any of the settings; what is absent is kept. `expenseCategories`, when sent, is the
 * whole list in its order (an existing category left out keeps its place at the end).
 */
export const UpdateBillingSettingsRequest = z
  .strictObject({
    expectVersion: z.int().min(0),
    branches: z.array(BillingBranchCurrenciesInput).max(100).optional(),
    cashUnits: z.array(BillingCashUnitInput).max(3).optional(),
    sypDisplay: z.boolean().optional(),
    staleHours: z
      .int()
      .min(BILLING_SETTING_RULES.staleHoursMin)
      .max(BILLING_SETTING_RULES.staleHoursMax)
      .optional(),
    confirmChangePct: PercentText.optional(),
    overrideMaxPct: PercentText.optional(),
    discountLimitPct: PercentText.optional(),
    closeThresholdUnits: z.int().min(0).max(BILLING_SETTING_RULES.closeThresholdMax).optional(),
    offerDays: z.int().min(PLAN_LIMITS.offerDays.min).max(PLAN_LIMITS.offerDays.max).optional(),
    expenseCategories: z.array(BillingExpenseCategoryInput).max(100).optional(),
  })
  .meta({ id: 'UpdateBillingSettingsRequest' });
export type UpdateBillingSettingsRequest = z.infer<typeof UpdateBillingSettingsRequest>;

export const ChangeBillingBaseRequest = z
  .strictObject({
    currency: BillingCurrency,
    expectVersion: z.int().min(0),
    /** Stored on the base-change row, never in audit data (gap 57). */
    reason: z.string().trim().min(1).max(BILLING_SETTING_RULES.baseReasonMax),
  })
  .meta({ id: 'ChangeBillingBaseRequest' });
export type ChangeBillingBaseRequest = z.infer<typeof ChangeBillingBaseRequest>;

/** The member's own cash session in the branch that is not closed (A-06-05), or null. */
export const BillingOwnSession = z
  .object({
    id: z.uuid(),
    state: z
      .enum(['open', 'counting', 'awaiting_approval', 'not_closed'])
      .meta({ id: 'BillingOwnSessionState' }),
  })
  .meta({ id: 'BillingOwnSession' });
export type BillingOwnSession = z.infer<typeof BillingOwnSession>;

/** An active expense category as a cashier chooses it: no archived one, no use count. */
export const BillingExpenseCategoryChoice = z
  .object({ id: z.uuid(), label: z.string() })
  .meta({ id: 'BillingExpenseCategoryChoice' });

/** What every billing screen of a branch needs (contract, `BillingContext`). */
export const BillingContext = z
  .object({
    branchId: z.uuid(),
    /** The branch's IANA zone: times are shown in it (OD-62). */
    timeZone: z.string(),
    enabled: z.array(BillingCurrency),
    base: BillingCurrency,
    cashUnits: z.array(BillingCashUnit),
    rounding: BillingRounding,
    sypDisplay: z.boolean(),
    staleHours: z.int(),
    confirmChangePct: z.string(),
    overrideMaxPct: z.string(),
    discountLimitPct: z.string(),
    closeThresholdUnits: z.int(),
    /** The branch's paper width, shared with A-05's tickets (criterion 47). */
    receiptWidth: QueueTicketWidth,
    session: BillingOwnSession.nullable(),
    /** The active expense categories in their order, for a cashier's expense (A-06-12 contract check). */
    expenseCategories: z.array(BillingExpenseCategoryChoice),
  })
  .meta({ id: 'BillingContext' });
export type BillingContext = z.infer<typeof BillingContext>;

export const BillingContextQuery = z
  .object({ branchId: z.uuid() })
  .meta({ id: 'BillingContextQuery' });

// Routes: settings need `billing.setup.manage` (the owner; a support session reads); the context
// `billing.view` in the branch (a branch the member holds no role in: 403 `branch_not_held`; a
// branch the clinic does not have: 404).

export const billingSettings = defineContract({
  operationId: 'billingSettings',
  method: 'GET',
  path: '/billing/settings',
  summary: 'The clinic’s billing settings: currencies per branch, units, base, limits, categories',
  responses: { 200: BillingSettings },
});

export const billingSettingsUpdate = defineContract({
  operationId: 'billingSettingsUpdate',
  method: 'PUT',
  path: '/billing/settings',
  summary: 'Save billing settings (what is absent is kept)',
  // 400 `validation_failed` (`last_currency`, `override_max_bound`, `max_categories`, `cash_unit`,
  // `percent`); 404 (a branch or category the clinic does not have); 409 `stale`,
  // `setting_locked`, `currency_in_open_session` (with `sessionIds`; A-06-05, gap 55),
  // `currency_in_use` (with `plans`; B-02-02).
  request: { body: UpdateBillingSettingsRequest },
  responses: { 200: BillingSettings, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const billingBaseChange = defineContract({
  operationId: 'billingBaseChange',
  method: 'POST',
  path: '/billing/settings/base',
  summary: 'Change the base currency before the first financial posting, with a reason',
  // 409 `base_locked` (with `firstPostingAt`), `stale`.
  request: { body: ChangeBillingBaseRequest },
  responses: { 200: BillingSettings, 409: ErrorEnvelope },
});

export const billingContext = defineContract({
  operationId: 'billingContext',
  method: 'GET',
  path: '/billing/context',
  summary: 'What a billing screen of the branch needs: currencies, units, limits, own session',
  request: { query: BillingContextQuery },
  responses: { 200: BillingContext, 404: ErrorEnvelope },
});
