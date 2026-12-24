// Cash sessions (spec A-06 criteria 22–26, 46, 49; slice A-06-05). Tenant tables: tenant_id leads
// every key and index, ENABLE + FORCE RLS with the tenant policy (custom migration), an isolation
// case each. Money is bigint minor units; never a float.
// * cash_session: one member's drawer in a branch, opened on a branch day (`branch_day`, the
//   branch-local date: a session still open on a later day reads «لم يُغلق», derived, never
//   stored). States: open → awaiting_approval (a difference over the threshold) or closed;
//   awaiting_approval → closed (approved) or counting (sent back: the count is cleared);
//   counting → as open. One session that is not closed per member and branch (a partial unique
//   index). A closed session never changes (a trigger). `reminded_at` is the last reminder.
// * cash_session_currency: a currency of the session: its float, and from the count the counted
//   amount (and the notes it was counted by), the expected balance, the difference and whether it
//   was over the threshold then in force, frozen together (written once, cleared only by a
//   recount; a trigger).
// * cash_movement: append-only (SELECT and INSERT only; a trigger refuses UPDATE and DELETE):
//   sales and refunds (A-06-06 writes them, with their receipt), expenses (with a category),
//   safe deposits and float adjustments, each signed by its effect on the drawer. A receipt moves
//   each currency once, net of its change: a `sale`, or a `change` (negative) where it gave more
//   than it took (A-06-06); `receipt_id` references the receipt (custom migration). A non-cash
//   sale or refund (a transfer, SYP) stays outside the drawer's cash. A doctor's share paid from
//   the drawer is a `doctor_payout`, positive when a reversal gives it back (A-12-03).
// A-06-08 (OD-208): a `late` movement is one the offline sync wrote on a session that was counted
// or closed before the device synced; a trigger lets only the sync path write it, and it never
// changes the frozen count (the day's view shows it as a difference).
// Notes are the clinic's own text: never in audit data, logs or errors.
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { BILLING_CURRENCIES, type BillingCurrency, expenseCategory } from './billing.ts';
import { createdAt, updatedAt } from './columns.ts';
import { tenant } from './platform.ts';
import { branch, membership } from './tenancy.ts';

const words = (list: readonly string[]) => sql.raw(list.map((c) => `'${c}'`).join(', '));
const CURRENCY_CHECK = words(BILLING_CURRENCIES);

export const CASH_SESSION_STATES = ['open', 'counting', 'awaiting_approval', 'closed'] as const;
export type CashSessionStateName = (typeof CASH_SESSION_STATES)[number];
export const CASH_MOVEMENT_KINDS = [
  'sale',
  'refund',
  'expense',
  'safe_deposit',
  'float_adjustment',
  'change',
  'doctor_payout',
] as const;
export type CashMovementKindName = (typeof CASH_MOVEMENT_KINDS)[number];

/** A count by notes as stored: each note in major units and how many. */
export type CountedNotes = { note: string; quantity: number }[];

const tenantId = () =>
  uuid('tenant_id')
    .notNull()
    .references(() => tenant.id);
const minor = (name: string) => bigint(name, { mode: 'bigint' });
const at = (name: string) => timestamp(name, { withTimezone: true });

export const cashSession = pgTable(
  'cash_session',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    branchId: uuid('branch_id').notNull(),
    memberId: uuid('member_id').notNull(),
    /** The registered reception device of the opening session, as the clinic named it. */
    deviceLabel: text('device_label'),
    branchDay: date('branch_day').notNull(),
    openedAt: at('opened_at').notNull(),
    state: text('state').$type<CashSessionStateName>().notNull().default('open'),
    countedAt: at('counted_at'),
    /** The user who saved the count, and the command id it was saved with (a replay). */
    countedBy: uuid('counted_by'),
    countCommandId: uuid('count_command_id'),
    closedAt: at('closed_at'),
    /** The approver of a difference over the threshold (a user id), when and their note. */
    approvedBy: uuid('approved_by'),
    approvedAt: at('approved_at'),
    approvalNote: text('approval_note'),
    remindedAt: at('reminded_at'),
    version: integer('version').notNull().default(0),
    /** User ids (audit actors; no foreign key). */
    openedBy: uuid('opened_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ name: 'cash_session_pkey', columns: [t.tenantId, t.id] }),
    // One session that is not closed per member and branch (criterion 22).
    uniqueIndex('cash_session_tenant_id_member_id_branch_id_open_key')
      .on(t.tenantId, t.memberId, t.branchId)
      .where(sql`${t.state} <> 'closed'`),
    // A-12-02: the sessions counted in a period
    index('cash_session_tenant_id_branch_id_counted_at_idx')
      .on(t.tenantId, t.branchId, t.countedAt)
      .where(sql`${t.countedAt} is not null`),
    index('cash_session_tenant_id_branch_id_branch_day_idx').on(
      t.tenantId,
      t.branchId,
      t.branchDay,
    ),
    foreignKey({
      name: 'cash_session_branch_fk',
      columns: [t.tenantId, t.branchId],
      foreignColumns: [branch.tenantId, branch.id],
    }),
    foreignKey({
      name: 'cash_session_member_fk',
      columns: [t.tenantId, t.memberId],
      foreignColumns: [membership.tenantId, membership.id],
    }),
    check('cash_session_state_check', sql`${t.state} in (${words(CASH_SESSION_STATES)})`),
    check(
      'cash_session_count_check',
      sql`(${t.countedAt} is null) = (${t.countedBy} is null) and (${t.countedAt} is null) = (${t.countCommandId} is null) and (${t.countedAt} is not null) = (${t.state} in ('awaiting_approval', 'closed'))`,
    ),
    check('cash_session_closed_check', sql`(${t.closedAt} is not null) = (${t.state} = 'closed')`),
    check(
      'cash_session_approval_check',
      sql`(${t.approvedBy} is null) = (${t.approvedAt} is null) and (${t.approvedBy} is null) = (${t.approvalNote} is null) and (${t.approvalNote} is null or char_length(${t.approvalNote}) between 1 and 200) and (${t.approvedAt} is null or ${t.state} = 'closed')`,
    ),
    check(
      'cash_session_text_check',
      sql`${t.deviceLabel} is null or char_length(${t.deviceLabel}) between 1 and 60`,
    ),
    check('cash_session_version_check', sql`${t.version} >= 0`),
  ],
);

export const cashSessionCurrency = pgTable(
  'cash_session_currency',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    sessionId: uuid('session_id').notNull(),
    currency: text('currency').$type<BillingCurrency>().notNull(),
    floatMinor: minor('float_minor').notNull(),
    countedMinor: minor('counted_minor'),
    countedNotes: jsonb('counted_notes').$type<CountedNotes>(),
    expectedMinor: minor('expected_minor'),
    differenceMinor: minor('difference_minor'),
    overThreshold: boolean('over_threshold'),
    /** The threshold in minor units in force at the count (units × the cash unit). */
    thresholdMinor: minor('threshold_minor'),
  },
  (t) => [
    // Keys are uuids (schema-keys test); one row per currency of a session.
    primaryKey({ name: 'cash_session_currency_pkey', columns: [t.tenantId, t.id] }),
    unique('cash_session_currency_session_currency_key').on(t.tenantId, t.sessionId, t.currency),
    foreignKey({
      name: 'cash_session_currency_session_fk',
      columns: [t.tenantId, t.sessionId],
      foreignColumns: [cashSession.tenantId, cashSession.id],
    }),
    check('cash_session_currency_currency_check', sql`${t.currency} in (${CURRENCY_CHECK})`),
    check('cash_session_currency_float_check', sql`${t.floatMinor} >= 0`),
    check(
      'cash_session_currency_count_check',
      sql`(${t.countedMinor} is null) = (${t.expectedMinor} is null) and (${t.countedMinor} is null) = (${t.differenceMinor} is null) and (${t.countedMinor} is null) = (${t.overThreshold} is null) and (${t.countedMinor} is null) = (${t.thresholdMinor} is null) and (${t.countedMinor} is null or (${t.countedMinor} >= 0 and ${t.thresholdMinor} >= 0 and ${t.differenceMinor} = ${t.countedMinor} - ${t.expectedMinor})) and (${t.countedNotes} is null or (${t.countedMinor} is not null and jsonb_typeof(${t.countedNotes}) = 'array'))`,
    ),
  ],
);

export const cashMovement = pgTable(
  'cash_movement',
  {
    tenantId: tenantId(),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    sessionId: uuid('session_id').notNull(),
    kind: text('kind').$type<CashMovementKindName>().notNull(),
    currency: text('currency').$type<BillingCurrency>().notNull(),
    /** Signed by the effect on the drawer: a sale adds, a refund, expense or deposit takes out. */
    amountMinor: minor('amount_minor').notNull(),
    nonCash: boolean('non_cash').notNull().default(false),
    /** The receipt of a sale or refund (A-06-06 adds the foreign key with receipts). */
    receiptId: uuid('receipt_id'),
    expenseCategoryId: uuid('expense_category_id'),
    /**
     * Written by the offline sync on a session closed meanwhile (A-06-08, OD-208): outside the
     * frozen count, shown in «الصناديق» as a difference for review.
     */
    late: boolean('late').notNull().default(false),
    note: text('note'),
    /** The user who recorded it (no foreign key). */
    createdBy: uuid('created_by').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: 'cash_movement_pkey', columns: [t.tenantId, t.id] }),
    index('cash_movement_tenant_id_session_id_idx').on(t.tenantId, t.sessionId),
    index('cash_movement_tenant_id_expense_category_id_idx').on(t.tenantId, t.expenseCategoryId),
    // A-12-02: a period's expenses
    index('cash_movement_tenant_id_created_at_expense_idx')
      .on(t.tenantId, t.createdAt)
      .where(sql`${t.kind} = 'expense'`),
    foreignKey({
      name: 'cash_movement_session_fk',
      columns: [t.tenantId, t.sessionId],
      foreignColumns: [cashSession.tenantId, cashSession.id],
    }),
    foreignKey({
      name: 'cash_movement_category_fk',
      columns: [t.tenantId, t.expenseCategoryId],
      foreignColumns: [expenseCategory.tenantId, expenseCategory.id],
    }),
    check(
      'cash_movement_codes_check',
      sql`${t.kind} in (${words(CASH_MOVEMENT_KINDS)}) and ${t.currency} in (${CURRENCY_CHECK})`,
    ),
    check(
      'cash_movement_amount_check',
      sql`(${t.kind} = 'sale' and ${t.amountMinor} > 0) or (${t.kind} = 'change' and ${t.amountMinor} < 0) or (${t.kind} in ('refund', 'expense', 'safe_deposit') and ${t.amountMinor} < 0) or (${t.kind} in ('float_adjustment', 'doctor_payout') and ${t.amountMinor} <> 0)`,
    ),
    check(
      'cash_movement_category_check',
      sql`(${t.kind} = 'expense') = (${t.expenseCategoryId} is not null)`,
    ),
    check(
      'cash_movement_non_cash_check',
      sql`not ${t.nonCash} or (${t.kind} in ('sale', 'refund') and ${t.currency} = 'SYP')`,
    ),
    check(
      'cash_movement_receipt_check',
      sql`(${t.receiptId} is null or ${t.kind} in ('sale', 'refund', 'change')) and (${t.kind} <> 'change' or ${t.receiptId} is not null)`,
    ),
    check(
      'cash_movement_note_check',
      sql`${t.note} is null or char_length(${t.note}) between 1 and 200`,
    ),
  ],
);
