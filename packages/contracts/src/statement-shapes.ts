// A doctor's monthly statement (spec A-12 criteria 16–22, 45–50, 58; screen contract, "Shared
// shapes"; slice A-12-03): one doctor, one calendar month, the whole clinic, in the base currency.
// Worked out live until the owner approves it; frozen from then on. What changes after that comes
// into the doctor's next open statement as an adjustment naming its month.
// Names travel in answers only.
import { z } from 'zod';
import { CommissionRule } from './billing-commission-shapes.ts';
import { BillingCurrency, Money } from './money-shapes.ts';
import { CalendarDate } from './patient-input.ts';

export const STATEMENT_LIMITS = {
  /** Lines of one page; `all=true` answers them all, for printing. */
  linesPage: 50,
  noteMax: 200,
} as const;

/** `2026-11`. */
export const StatementMonth = z
  .string()
  .regex(/^20\d{2}-(0[1-9]|1[0-2])$/)
  .meta({ id: 'StatementMonth' });

/**
 * `open`: the month has not ended; `ready`: it has, and waits for approval; `approved`: nothing paid
 * yet; `partly_paid`, `paid` (nothing is left, nothing to pay included); `carried`: a negative total,
 * taken into the next month.
 */
export const StatementState = z
  .enum(['open', 'ready', 'approved', 'partly_paid', 'paid', 'carried'])
  .meta({ id: 'StatementState' });
export type StatementState = z.infer<typeof StatementState>;

export const StatementAction = z
  .enum(['approve', 'pay', 'reverse', 'show_live'])
  .meta({ id: 'StatementAction' });
export type StatementAction = z.infer<typeof StatementAction>;

const head = {
  memberId: z.uuid(),
  name: z.string(),
  /** Still works here as a doctor. */
  active: z.boolean(),
  month: StatementMonth,
  state: StatementState,
  /** The last in force in the month; null: «لا قاعدة». */
  rule: CommissionRule.nullable(),
  collected: Money,
  /** What the statement comes to: its lines, adjustments and what was carried in. */
  share: Money,
  /** At the give rate of each payment; null in a support session, which sees no payout. */
  paid: Money.nullable(),
  /** What is left to pay: 0 before approval and for a negative total. */
  remaining: Money.nullable(),
  /** The earlier month to approve first; null: none. */
  blockedBy: StatementMonth.nullable(),
  /** Changes with the approval and with every payment: send it back as `expectVersion`. */
  version: z.number().int().min(0),
  /** Empty in a support session and in the doctor's own reading. */
  allowed: z.array(StatementAction),
};

export const StatementHead = z.object(head).meta({ id: 'StatementHead' });
export type StatementHead = z.infer<typeof StatementHead>;

/** From what was collected to what is due, each step in the base currency. */
export const StatementLadder = z
  .object({
    collected: Money,
    /** Deducted, positive. */
    labCost: Money,
    afterLab: Money,
    /** Null: no rule, or more than one in the month (`rules`). */
    pct: z.string().nullable(),
    own: Money,
    adjustments: Money,
    /** The negative total of the months before; 0 or less. */
    carriedIn: Money,
    total: Money,
    /** The negative total that the next month takes; 0 or less. */
    carriedOut: Money,
  })
  .meta({ id: 'StatementLadder' });
export type StatementLadder = z.infer<typeof StatementLadder>;

/** One collection on one of the doctor's lines; negative when it was given back. */
export const StatementLine = z
  .object({
    receiptId: z.uuid(),
    invoiceId: z.uuid(),
    /** Null: a chart the reader may not see («مرضاي فقط»). */
    patientName: z.string().nullable(),
    service: z.string(),
    on: CalendarDate,
    collected: Money,
    labCost: Money,
    /** Null: no rule was in force that day, so the share is 0. */
    pct: z.string().nullable(),
    share: Money,
    /** What was collected, in the invoice's currency. */
    own: Money,
  })
  .meta({ id: 'StatementLine' });
export type StatementLine = z.infer<typeof StatementLine>;

export const StatementCause = z
  .enum(['refund', 'late_receipt', 'lab_cost', 'reduction'])
  .meta({ id: 'StatementCause' });
export type StatementCause = z.infer<typeof StatementCause>;

/**
 * «تسوية»: what an earlier month owes or is owed. `reduction`: collected on a treatment that a stopped
 * plan took off its invoice, and counted for another line since (B-02-07).
 */
export const StatementAdjustment = z
  .object({
    /** The month it belongs to. */
    month: StatementMonth,
    causeKey: StatementCause,
    /** The day of the refund or the receipt; of a lab cost, of the collection it changes. */
    on: CalendarDate,
    invoiceId: z.uuid(),
    /** Null: as a line's. */
    patientName: z.string().nullable(),
    service: z.string(),
    amount: Money,
  })
  .meta({ id: 'StatementAdjustment' });
export type StatementAdjustment = z.infer<typeof StatementAdjustment>;

export const PayoutSource = z.enum(['drawer', 'outside']).meta({ id: 'PayoutSource' });
export type PayoutSource = z.infer<typeof PayoutSource>;

/** One payment to the doctor, or (`reverses`) the one that undoes it, with negative amounts. */
export const Payout = z
  .object({
    id: z.uuid(),
    at: z.iso.datetime(),
    byName: z.string().nullable(),
    source: PayoutSource,
    /** The drawer it moved through; null outside. */
    sessionId: z.uuid().nullable(),
    /** What was paid, in the currency it was paid in. */
    amount: Money,
    /** The give rate used (`"1"` for the base currency). */
    rate: z.string(),
    baseEquivalent: Money,
    /** What the cash unit left out (+) or added (−) when it closed the statement. */
    fraction: Money,
    /** The words beside it: of a payment outside the drawer, or why it was reversed. */
    note: z.string().nullable(),
    reverses: z.uuid().nullable(),
    reversedBy: z.uuid().nullable(),
  })
  .meta({ id: 'Payout' });
export type Payout = z.infer<typeof Payout>;

/** What to look at before approving (criterion 58): it warns, it does not block. */
export const StatementChecks = z
  .object({
    /** The month's drawers nobody closed. */
    openSessions: z.array(
      z
        .object({ sessionId: z.uuid(), memberName: z.string().nullable(), branchDay: CalendarDate })
        .meta({ id: 'StatementOpenSession' }),
    ),
    /** Work whose service carries a lab cost elsewhere, and has none here. */
    missingLabCost: z.array(
      z
        .object({ invoiceId: z.uuid(), service: z.string(), on: CalendarDate })
        .meta({ id: 'StatementMissingLab' }),
    ),
    /** What the statement collected is what the revenue report says for the doctor. */
    matchesReport: z.boolean(),
  })
  .meta({ id: 'StatementChecks' });
export type StatementChecks = z.infer<typeof StatementChecks>;

export const Statement = z
  .object({
    ...head,
    ladder: StatementLadder,
    /** The rules in force in the month, in order. */
    rules: z.array(CommissionRule),
    /** Oldest first, a page at a time. */
    lines: z.array(StatementLine),
    lineCount: z.number().int(),
    /** Pass back as `cursor`; null on the last page. */
    nextCursor: z.string().nullable(),
    adjustments: z.array(StatementAdjustment),
    /** Oldest first; null in a support session. */
    payouts: z.array(Payout).nullable(),
    /** Until the approval; null after it and in the doctor's own reading. */
    checks: StatementChecks.nullable(),
    approval: z
      .object({ byName: z.string().nullable(), at: z.iso.datetime() })
      .meta({ id: 'StatementApproval' })
      .nullable(),
    /** The doctor sees the open month (criterion 50). */
    liveForDoctor: z.boolean(),
  })
  .meta({ id: 'Statement' });
export type Statement = z.infer<typeof Statement>;

/** A payment as it would be made now; send its fields back to make it. */
export const PayoutPreview = z
  .object({
    source: PayoutSource,
    currency: BillingCurrency,
    /** Today's give rate row; null for the base currency. */
    rateId: z.uuid().nullable(),
    rate: z.string(),
    /** What to pay: the amount asked, rounded to the currency's cash unit (USD exactly). */
    rounded: Money,
    baseEquivalent: Money,
    /** What the rounding leaves out (+) or adds (−) when it closes the statement; else 0. */
    fraction: Money,
    /** Nothing is left after it. */
    closes: z.boolean(),
    /** What the drawer holds in the currency; null outside, and for a payer who counts it blind. */
    drawerHolds: Money.nullable(),
    /** The statement's version it was worked out on. */
    version: z.number().int().min(0),
  })
  .meta({ id: 'PayoutPreview' });
export type PayoutPreview = z.infer<typeof PayoutPreview>;
