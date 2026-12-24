// Installment plans (spec A-06 criteria 19, 43; A-06-01 gap 21, improvements 11, 13; slice
// A-06-07; screen contract rows «التقسيط» `planNew`, `planShort`, `planOverdue`, `planEdit` and the
// schedule print): the shapes. A plan belongs to an issued or partly paid invoice: a down payment
// and dated installments in the invoice's currency, written by hand, no interest, adding up to what
// was left when the plan was first made. Payments fill the down payment first, then the oldest
// installment; an installment past its date and not paid is «متأخر» by the branch's day. The
// route (`PUT /billing/invoices/:id/plan`) is in billing-invoice-routes.ts (it answers `Invoice`).
import { z } from 'zod';
import { RealDate } from './billing-dates.ts';
import { MessageState } from './messaging-texts.ts';
import { BillingCurrency, Money } from './money-shapes.ts';
import { CalendarDate } from './patient-input.ts';

export const PLAN_RULES = {
  installmentsMax: 60,
} as const;

/** «مدفوعة», «مستحقة اليوم», «متأخرة», «قادمة». */
export const InstallmentState = z
  .enum(['paid', 'due', 'overdue', 'upcoming'])
  .meta({ id: 'InstallmentState' });
export type InstallmentState = z.infer<typeof InstallmentState>;

/** An installment's one reminder (A-09-03, OD-268): the day it goes, and how it stands since `at`. */
export const InstallmentReminder = z
  .object({ dueOn: CalendarDate, state: MessageState, at: z.iso.datetime().nullable() })
  .meta({ id: 'InstallmentReminder' });
export type InstallmentReminder = z.infer<typeof InstallmentReminder>;

export const Installment = z
  .object({
    id: z.uuid(),
    /** `YYYY-MM-DD` in the branch's zone. */
    dueDate: CalendarDate,
    amount: Money,
    state: InstallmentState,
    /** Days past the due date (0 unless `overdue`). */
    overdueDays: z.int().min(0),
    /** What the payments gave it so far. */
    paid: Money,
    /** Null when no reminder went and none will: paid, «لا تذكّر», the clinic's switch off, too late. */
    reminder: InstallmentReminder.nullable(),
  })
  .meta({ id: 'Installment' });
export type Installment = z.infer<typeof Installment>;

export const PlanDownPayment = z
  .object({
    amount: Money,
    /** The receipt that completed it; null until paid. */
    paidReceiptId: z.uuid().nullable(),
  })
  .meta({ id: 'PlanDownPayment' });

/** `on` is this plan's («لا تذكّر» turns it off), `clinicOn` the clinic's switch of the event. */
export const PlanReminders = z
  .object({ on: z.boolean(), clinicOn: z.boolean() })
  .meta({ id: 'PlanReminders' });

export const Plan = z
  .object({
    id: z.uuid(),
    currency: BillingCurrency,
    downPayment: PlanDownPayment,
    /** In due-date order. */
    installments: z.array(Installment),
    /** Saves of the plan (1 for a new plan). */
    version: z.int().min(1),
    reminders: PlanReminders,
  })
  .meta({ id: 'Plan' });
export type Plan = z.infer<typeof Plan>;

/** «لا تذكّر» (A-09-03): `expectVersion` is the plan's version, which this does not raise. */
export const PlanRemindersRequest = z
  .strictObject({ commandId: z.uuid(), on: z.boolean(), expectVersion: z.int().min(1) })
  .meta({ id: 'PlanRemindersRequest' });
export type PlanRemindersRequest = z.infer<typeof PlanRemindersRequest>;

/** An amount in minor units: zero or more, at most 15 digits. */
const Minor = z.string().regex(/^(0|[1-9]\d{0,14})$/);

export const PlanInstallmentInput = z
  .strictObject({
    dueDate: RealDate,
    amount: Minor.refine((s) => s !== '0'),
  })
  .meta({ id: 'PlanInstallmentInput' });

/**
 * A plan as written: the down payment and every installment, paid ones included unchanged. The sum
 * must equal what was left when the plan was first made (400 `plan_sum_mismatch` with
 * `difference`); a new due date is today or later in the branch (400 `past_due_date`).
 */
export const PlanRequest = z
  .strictObject({
    /** The invoice's `version`. */
    expectVersion: z.int().min(0),
    downPayment: Minor,
    installments: z.array(PlanInstallmentInput).min(1).max(PLAN_RULES.installmentsMax),
  })
  .meta({ id: 'PlanRequest' });
export type PlanRequest = z.infer<typeof PlanRequest>;

/** The next installment still owed, or the oldest overdue one (the balance card, the receipt). */
export const NextInstallment = z
  .object({
    invoiceId: z.uuid(),
    dueDate: CalendarDate,
    /** What is still owed on it. */
    amount: Money,
    state: InstallmentState,
    overdueDays: z.int().min(0),
  })
  .meta({ id: 'NextInstallment' });
export type NextInstallment = z.infer<typeof NextInstallment>;
