// Isolation cases of the A-12-03 tables: `doctor_statement`, `doctor_statement_line` and
// `doctor_payout` (append-only: the runner expects UPDATE and DELETE refused by privileges), and
// `report_file`. The same ids in both clinics: unique within a clinic only. The parents are those of
// the receipt cases with an allocation. Every value is invented.
import { asc, desc, eq, inArray, isNull, lte } from 'drizzle-orm';
import {
  doctorPayout,
  doctorStatement,
  doctorStatementLine,
  paymentAllocation,
  reportFile,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { INVOICE } from './invoice.ts';
import { parentsOf } from './parents.ts';
import { LINE, prepareReceipt, RECEIPT } from './receipt.ts';

const ACTOR = fixtureId('isolation statement author');
export const STATEMENT = fixtureId('isolation statement');
export const ALLOCATION = fixtureId('isolation statement allocation');
const AT = new Date('2026-12-24T08:00:00Z');

export const statementRow = (tenantId: string) => ({
  tenantId,
  id: STATEMENT,
  memberId: parentsOf(tenantId).membership,
  month: '2026-11',
  currency: 'USD' as const,
  collectedMinor: 1154n,
  labMinor: 0n,
  shareMinor: 346n,
  adjustmentsMinor: 0n,
  carriedInMinor: 0n,
  totalMinor: 346n,
  commandId: fixtureId('isolation statement command'),
  createdBy: ACTOR,
});

export const statementLineRow = (tenantId: string) => ({
  tenantId,
  statementId: STATEMENT,
  position: 0,
  kind: 'line' as const,
  month: '2026-11',
  allocationId: ALLOCATION,
  receiptId: RECEIPT,
  invoiceLineId: LINE,
  dayOn: '2026-11-14',
  ownMinor: 150000n,
  ownCurrency: 'SYP' as const,
  collectedMinor: 1154n,
  labMinor: 0n,
  shareMinor: 0n,
});

export const payoutRow = (tenantId: string) => ({
  tenantId,
  statementId: STATEMENT,
  source: 'outside' as const,
  currency: 'USD' as const,
  amountMinor: 346n,
  rate: '1',
  baseEquivalentMinor: 346n,
  fractionMinor: 0n,
  note: 'تحويل تجريبي',
  commandId: fixtureId('isolation payout command'),
  createdBy: ACTOR,
});

export async function prepareAllocation(ctx: PrepareContext): Promise<void> {
  await prepareReceipt(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) =>
      tx.insert(paymentAllocation).values({
        tenantId,
        id: ALLOCATION,
        receiptId: RECEIPT,
        invoiceId: INVOICE,
        invoiceLineId: LINE,
        amountMinor: 150000n,
      }),
    );
  }
}

/** The statement and its parents in each clinic (the statement guard tests reuse it). */
export async function prepareStatement(ctx: PrepareContext): Promise<void> {
  await prepareAllocation(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(doctorStatement).values(statementRow(tenantId)));
  }
}

export const doctorStatementCase = defineIsolationCase({
  table: 'doctor_statement',
  prepare: prepareAllocation,
  seed: async (tx, tenantId) => {
    await tx.insert(doctorStatement).values(statementRow(tenantId));
  },
  paths: {
    'a month’s statements': (tx) =>
      tx.select().from(doctorStatement).where(eq(doctorStatement.month, '2026-11')),
    'the latest statements first': (tx) =>
      tx.select().from(doctorStatement).orderBy(desc(doctorStatement.month)),
  },
});

export const doctorStatementLineCase = defineIsolationCase({
  table: 'doctor_statement_line',
  prepare: prepareStatement,
  seed: async (tx, tenantId) => {
    await tx.insert(doctorStatementLine).values(statementLineRow(tenantId));
  },
  paths: {
    'a statement’s lines in order': (tx) =>
      tx
        .select()
        .from(doctorStatementLine)
        .where(inArray(doctorStatementLine.statementId, [STATEMENT]))
        .orderBy(asc(doctorStatementLine.position)),
    'what an allocation was accounted for': (tx) =>
      tx.select().from(doctorStatementLine).where(eq(doctorStatementLine.allocationId, ALLOCATION)),
  },
});

export const doctorPayoutCase = defineIsolationCase({
  table: 'doctor_payout',
  prepare: prepareStatement,
  seed: async (tx, tenantId) => {
    await tx.insert(doctorPayout).values(payoutRow(tenantId));
  },
  paths: {
    'a statement’s payments': (tx) =>
      tx
        .select()
        .from(doctorPayout)
        .where(inArray(doctorPayout.statementId, [STATEMENT])),
    'a payment by its command': (tx) =>
      tx
        .select()
        .from(doctorPayout)
        .where(eq(doctorPayout.commandId, fixtureId('isolation payout command'))),
  },
});

export const reportFileCase = defineIsolationCase({
  table: 'report_file',
  updatable: { column: 'attempts', value: '1' },
  seed: async (tx, tenantId) => {
    await tx.insert(reportFile).values({
      tenantId,
      reportKey: 'expenses',
      format: 'xlsx',
      filters: { period: 'month' },
      maker: { userId: ACTOR },
      rows: 3,
      commandId: fixtureId('isolation report file command'),
      nextAttemptAt: AT,
      createdBy: ACTOR,
      createdAt: AT,
    });
  },
  paths: {
    'a member’s files': (tx) =>
      tx
        .select()
        .from(reportFile)
        .where(eq(reportFile.createdBy, ACTOR))
        .orderBy(desc(reportFile.createdAt)),
    'the files to make': (tx) =>
      tx.select().from(reportFile).where(lte(reportFile.nextAttemptAt, AT)),
    'the files not stored': (tx) => tx.select().from(reportFile).where(isNull(reportFile.fileId)),
  },
});
