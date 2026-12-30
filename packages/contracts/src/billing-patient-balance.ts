// «حساب المريض» (spec A-06 criterion 45; A-06-01 gaps 27–29, improvements 14, 15; slice A-06-07;
// screen contract rows «حساب المريض» `owes`, `overdue`, `creditOnly`, `both`, `clear`, `never` and
// «الحركات»): the patient's balance card and movements in A-03's chart. Both read the chart and the
// charts merged into it, in every branch where the member holds `billing.view`; a doctor whose
// only role there is the doctor's reads own patients only (404 otherwise), read only.
// * `GET /billing/patients/:patientId/balance`: what is owed per currency with today's
//   equivalents, the credit in the base currency (with the date it was first taken), the next or
//   overdue installment, an approximate total in the base currency «للاطلاع», the open invoices
//   oldest first, and whether the patient ever had an invoice.
// * `GET /billing/patients/:patientId/movements?cursor=`: invoices issued, receipts, deposits,
//   refunds, voids, reductions and credit used, newest first, a page at a time (keyset cursor).
import { z } from 'zod';
import { Equivalents, InvoiceState } from './billing-invoices.ts';
import { NextInstallment } from './billing-plans.ts';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { Money } from './money-shapes.ts';

export const MOVEMENTS_PAGE = 30;

export const OwedAmount = z
  .object({ amount: Money, equivalents: Equivalents })
  .meta({ id: 'OwedAmount' });

export const PatientCredit = z
  .object({
    /** In the base currency. */
    amount: Money,
    equivalents: Equivalents,
    /** When the credit now held was first taken; null when there is none. */
    since: z.iso.datetime().nullable(),
  })
  .meta({ id: 'PatientCredit' });
export type PatientCredit = z.infer<typeof PatientCredit>;

export const OpenInvoiceItem = z
  .object({
    id: z.uuid(),
    number: z.string().nullable(),
    issuedAt: z.iso.datetime().nullable(),
    doctor: z.object({ name: z.string().nullable() }).meta({ id: 'OpenInvoiceDoctor' }),
    total: Money,
    balance: Money,
    state: InvoiceState,
    /** As `Invoice.planName` (B-02-07). */
    planName: z.string().nullable(),
  })
  .meta({ id: 'OpenInvoiceItem' });

export const PatientBalance = z
  .object({
    patientId: z.uuid(),
    /** One per currency owed (none when clear). */
    owes: z.array(OwedAmount),
    credit: PatientCredit,
    nextInstallment: NextInstallment.nullable(),
    /** What is owed less the credit, in the base currency at today's rates; «للاطلاع». */
    approxTotalBase: Money.nullable(),
    /** Issued or partly paid with something owed, oldest first. */
    openInvoices: z.array(OpenInvoiceItem),
    hasInvoices: z.boolean(),
  })
  .meta({ id: 'PatientBalance' });
export type PatientBalance = z.infer<typeof PatientBalance>;

export const PatientMovementKind = z
  .enum(['invoice', 'receipt', 'deposit', 'refund', 'void', 'credit_applied', 'reduction'])
  .meta({ id: 'PatientMovementKind' });

export const PatientMovement = z
  .object({
    at: z.iso.datetime(),
    kind: PatientMovementKind,
    /** The invoice's or receipt's number. */
    number: z.string().nullable(),
    amount: Money,
    byName: z.string().nullable(),
    /** The invoice or receipt id. */
    ref: z.uuid(),
  })
  .meta({ id: 'PatientMovement' });

export const PatientMovements = z
  .object({
    items: z.array(PatientMovement),
    /** Pass back as `cursor` for the next page; null on the last. */
    nextCursor: z.string().nullable(),
  })
  .meta({ id: 'PatientMovements' });
export type PatientMovements = z.infer<typeof PatientMovements>;

export const PatientBalanceParams = z
  .object({ patientId: z.uuid() })
  .meta({ id: 'PatientBalanceParams' });

export const PatientMovementsQuery = z
  .object({ cursor: z.string().max(200).optional() })
  .meta({ id: 'PatientMovementsQuery' });

export const billingPatientBalance = defineContract({
  operationId: 'billingPatientBalance',
  method: 'GET',
  path: '/billing/patients/:patientId/balance',
  summary: 'The patient’s balance card: owed per currency, credit and the next installment',
  request: { params: PatientBalanceParams },
  responses: { 200: PatientBalance, 404: ErrorEnvelope },
});

export const billingPatientMovements = defineContract({
  operationId: 'billingPatientMovements',
  method: 'GET',
  path: '/billing/patients/:patientId/movements',
  summary: 'The patient’s billing movements, newest first',
  request: { params: PatientBalanceParams, query: PatientMovementsQuery },
  responses: { 200: PatientMovements, 404: ErrorEnvelope },
});
