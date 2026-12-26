// Cash sessions (spec A-06 criteria 22–26, 46, 49, 33; slice A-06-05; screen contract rows
// «صندوقي», «الصناديق», the Z report data and `Session`): the shapes. A cashier opens their own
// drawer in a branch with a float per enabled currency, records expenses, safe deposits and float
// adjustments, and closes blind: the count is saved before the expected balance and the
// difference appear, per currency and never netted. Money is `{ currency, minor }` with minor
// units as an integer string. Routes and requests: billing-session-routes.ts.
import { z } from 'zod';
import { RatesFooterItem } from './billing-invoices.ts';
import { BillingCurrency, Money } from './money-shapes.ts';
import { CalendarDate } from './patient-input.ts';

export const SESSION_RULES = {
  noteMax: 200,
  /** A count by notes: at most this many of one note. */
  noteQuantityMax: 100_000,
} as const;

/**
 * «مفتوح», «قيد العد» (sent back for a recount), «بانتظار الموافقة», «مغلق», and «لم يُغلق»: open or
 * counting on an earlier branch day (gap 41), derived from the branch's zone, never stored.
 */
export const SessionState = z
  .enum(['open', 'counting', 'awaiting_approval', 'closed', 'not_closed'])
  .meta({ id: 'SessionState' });
export type SessionState = z.infer<typeof SessionState>;

/**
 * What a movement is; its amount is signed by its effect on the drawer (`change`: a receipt's change
 * in a currency it took less of, A-06-06; `doctor_payout`: a doctor's share paid from the drawer, or,
 * positive, given back to it, A-12-03).
 */
export const SessionMovementKind = z
  .enum([
    'sale',
    'refund',
    'expense',
    'safe_deposit',
    'float_adjustment',
    'change',
    'doctor_payout',
  ])
  .meta({ id: 'SessionMovementKind' });
export type SessionMovementKind = z.infer<typeof SessionMovementKind>;

export const SessionMember = z
  .object({ memberId: z.uuid(), name: z.string().nullable() })
  .meta({ id: 'SessionMember' });

/** Late cash of one currency: taken (net of the change given) and given back, both positive. */
export const SessionLateCash = z
  .object({ taken: Money, given: Money })
  .meta({ id: 'SessionLateCash' });

/**
 * One currency of a session. `expected`, `difference` and `overThreshold` are present only for a
 * reader with `billing.cash.approve`, or for the session's own cashier once the count is saved
 * (gap 30). Before the count the own cashier gets `saleCount` and `refundCount` instead of
 * `sales` and `refunds` (OD-197). Expenses, safe deposits and float adjustments are the sums of
 * those movements as amounts taken out (positive) or, for adjustments, signed.
 */
export const SessionCurrency = z
  .object({
    currency: BillingCurrency,
    float: Money,
    sales: Money.optional(),
    refunds: Money.optional(),
    saleCount: z.int().min(0).optional(),
    refundCount: z.int().min(0).optional(),
    expenses: Money,
    safeDeposits: Money,
    floatAdjustments: Money,
    /** «حصة طبيب»: paid to doctors, net of what was reversed into the drawer (A-12-03). */
    doctorPayouts: Money,
    expected: Money.optional(),
    /** Null until the count is saved (and again after a recount). */
    counted: Money.nullable(),
    /** Counted minus expected. */
    difference: Money.optional(),
    /** The difference is above the clinic's threshold in this currency (criterion 24). */
    overThreshold: z.boolean().optional(),
    /**
     * Cash the offline sync brought after the count, which `expected` does not hold: absent
     * without any, and before the count for the own cashier.
     */
    late: SessionLateCash.optional(),
    /** The same, brought after an earlier count: `expected` holds it already. */
    lateCounted: SessionLateCash.optional(),
  })
  .meta({ id: 'SessionCurrency' });
export type SessionCurrency = z.infer<typeof SessionCurrency>;

export const SessionApproval = z
  .object({ byName: z.string().nullable(), at: z.iso.datetime(), note: z.string() })
  .meta({ id: 'SessionApproval' });

export const Session = z
  .object({
    id: z.uuid(),
    member: SessionMember,
    branchId: z.uuid(),
    /** The registered reception device it was opened on, or null. */
    deviceLabel: z.string().nullable(),
    openedAt: z.iso.datetime(),
    /** The branch-local date it opened (gap 41). */
    branchDay: CalendarDate,
    closedAt: z.iso.datetime().nullable(),
    countedAt: z.iso.datetime().nullable(),
    state: SessionState,
    perCurrency: z.array(SessionCurrency),
    /** Transfers and wallets (SYP, outside the drawer's cash; gaps 18, 32); absent before the count for the own cashier. */
    nonCash: Money.optional(),
    /** The receipts' rounding lines in the clinic's base currency (A-06-06 writes them). */
    roundingTotal: Money,
    /** Receipts taken in the session (improvement 18; A-06-06 writes them). */
    receiptCount: z.int().min(0),
    approval: SessionApproval.nullable(),
    /** When accounts last reminded the cashier to close (gap 41). */
    remindedAt: z.iso.datetime().nullable(),
    version: z.int().min(0),
  })
  .meta({ id: 'Session' });
export type Session = z.infer<typeof Session>;

/** The photo of an expense's paper (A-07-09); its own route makes the link that opens it. */
export const MovementPhoto = z.object({ fileId: z.uuid() }).meta({ id: 'MovementPhoto' });

/** A movement of the session, oldest first. `amount` is absent on `sale` and `refund` before the count for the own cashier (OD-197). */
export const SessionMovement = z
  .object({
    id: z.uuid(),
    at: z.iso.datetime(),
    kind: SessionMovementKind,
    currency: BillingCurrency,
    /** Signed by the effect on the drawer: an expense or a safe deposit is negative. */
    amount: Money.optional(),
    /** A transfer or wallet line: outside the drawer's cash (A-06-06). */
    nonCash: z.boolean(),
    /** The number of the receipt behind a sale, a refund or their change (`2026-000012`), or null. */
    ref: z.string().nullable(),
    /** An expense's category, or null. */
    categoryId: z.uuid().nullable(),
    note: z.string().nullable(),
    byName: z.string().nullable(),
    /** An expense's, or null: none yet, or another movement. */
    photo: MovementPhoto.nullable(),
  })
  .meta({ id: 'SessionMovement' });
export type SessionMovement = z.infer<typeof SessionMovement>;

/** The cashier's last close in the branch: what they counted (the float's pre-fill; improvement 17). */
export const SessionLastClose = z
  .object({ sessionId: z.uuid(), at: z.iso.datetime(), counted: z.array(Money) })
  .meta({ id: 'SessionLastClose' });

/** «صندوقي»: the own session in the branch (an open one, or today's closed one), or null. */
export const MySession = z
  .object({
    session: Session.nullable(),
    movements: z.array(SessionMovement),
    lastClose: SessionLastClose.nullable(),
  })
  .meta({ id: 'MySession' });
export type MySession = z.infer<typeof MySession>;

/** An expense's answer: the session and the movement. */
export const SessionExpenseResult = z
  .object({ session: Session, movement: SessionMovement })
  .meta({ id: 'SessionExpenseResult' });
export type SessionExpenseResult = z.infer<typeof SessionExpenseResult>;

/** One currency of «الصناديق»'s day, never netted with another (gap 40). */
export const SessionDayCurrency = z
  .object({
    currency: BillingCurrency,
    /** Expected in the sessions with a saved count (closed or awaiting approval). */
    closedExpected: Money,
    counted: Money,
    difference: Money,
    /** Expected in the sessions not yet counted. */
    openNow: Money,
    /** Taken to the safe in all the day's sessions (positive). */
    safeDeposits: Money,
    closedCount: z.int().min(0),
    sessionCount: z.int().min(0),
    /**
     * Cash the offline sync wrote after a count (A-06-08, OD-208), on the day's own sessions or
     * arriving that day on an earlier one: outside the counted and expected amounts, a difference
     * for review (signed). Each session says its own in `perCurrency[].late`.
     */
    late: Money,
  })
  .meta({ id: 'SessionDayCurrency' });

/**
 * «الصناديق»: the branch day's sessions (opened that day; on today, also earlier ones left open)
 * with `expected`, and the day per currency; then the earlier sessions that late cash reached that
 * day, which count in `late` alone.
 */
export const SessionDay = z
  .object({
    branchId: z.uuid(),
    date: CalendarDate,
    timeZone: z.string(),
    day: z.array(SessionDayCurrency),
    roundingTotal: Money,
    nonCash: Money,
    sessions: z.array(Session),
  })
  .meta({ id: 'SessionDay' });
export type SessionDay = z.infer<typeof SessionDay>;

/** «الصناديق», «بانتظار الموافقة» (A-13-02): of any day, the oldest count first. */
export const WaitingSessions = z
  .object({ sessions: z.array(Session) })
  .meta({ id: 'WaitingSessions' });
export type WaitingSessions = z.infer<typeof WaitingSessions>;

export const ZReportWidth = z.enum(['80', 'a4']).meta({ id: 'ZReportWidth' });

export const ZReportCurrency = z
  .object({
    currency: BillingCurrency,
    float: Money,
    sales: Money,
    refunds: Money,
    expenses: Money,
    safeDeposits: Money,
    floatAdjustments: Money,
    doctorPayouts: Money,
    expected: Money,
    counted: Money,
    difference: Money,
  })
  .meta({ id: 'ZReportCurrency' });

export const ZReportApproval = z
  .object({
    byName: z.string().nullable(),
    at: z.iso.datetime(),
    note: z.string(),
    /** The currencies whose difference was over the threshold. */
    currencies: z.array(BillingCurrency),
  })
  .meta({ id: 'ZReportApproval' });

/** The Z report's print data, 80 mm or A4 (criterion 25; improvement 18). */
export const ZReport = z
  .object({
    width: ZReportWidth,
    clinicName: z.string(),
    branchName: z.string(),
    cashierName: z.string().nullable(),
    timeZone: z.string(),
    sessionId: z.uuid(),
    state: SessionState,
    openedAt: z.iso.datetime(),
    countedAt: z.iso.datetime(),
    closedAt: z.iso.datetime().nullable(),
    perCurrency: z.array(ZReportCurrency),
    approval: ZReportApproval.nullable(),
    roundingTotal: Money,
    nonCash: Money,
    receiptCount: z.int().min(0),
    ratesFooter: z.array(RatesFooterItem),
  })
  .meta({ id: 'ZReport' });
export type ZReport = z.infer<typeof ZReport>;
