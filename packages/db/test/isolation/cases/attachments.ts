// Isolation cases of the A-07-09 tables: `attachment` (never deleted) and `cash_movement_photo`
// (append-only). The same ids in both clinics: unique within a clinic only. Every value is
// invented.
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import {
  attachment,
  cashMovement,
  cashMovementPhoto,
  expenseCategory,
  storedFile,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { prepareCashSession, SESSION } from './cash-session.ts';
import { FILE, fileRow } from './files.ts';
import { parentsOf } from './parents.ts';
import { chartId } from './patients.ts';
import { prepareVisit, VISIT } from './visit.ts';

const ACTOR = fixtureId('isolation attachment author');
const ATTACHMENT = fixtureId('isolation attachment');
const CATEGORY = fixtureId('isolation photo category');
const EXPENSE = fixtureId('isolation photo expense');
const AT = new Date('2026-12-23T08:00:00Z');

async function prepareAttachment(ctx: PrepareContext): Promise<void> {
  await prepareVisit(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(storedFile).values(fileRow(tenantId)));
  }
}

async function prepareExpense(ctx: PrepareContext): Promise<void> {
  await prepareCashSession(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, async (tx) => {
      await tx.insert(storedFile).values({ ...fileRow(tenantId), purpose: 'expense_photo' });
      await tx
        .insert(expenseCategory)
        .values({ tenantId, id: CATEGORY, label: 'قرطاسية', position: 0 });
      await tx.insert(cashMovement).values({
        tenantId,
        id: EXPENSE,
        sessionId: SESSION,
        kind: 'expense',
        currency: 'SYP',
        amountMinor: -1000n,
        expenseCategoryId: CATEGORY,
        createdBy: ACTOR,
      });
    });
  }
}

export const attachmentCase = defineIsolationCase({
  table: 'attachment',
  prepare: prepareAttachment,
  updatable: { column: 'version', value: '2' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(attachment).values({
      tenantId,
      id: ATTACHMENT,
      patientId: chartId(0),
      fileId: FILE,
      type: 'lab_result',
      paperDate: '2026-12-20',
      visitId: VISIT,
      afterSigning: false,
      uploaderMemberId: parentsOf(tenantId).membership,
      uploadedAt: AT,
      updatedAt: AT,
      updatedBy: ACTOR,
    });
  },
  paths: {
    'an attachment by id': (tx) =>
      tx.select().from(attachment).where(eq(attachment.id, ATTACHMENT)),
    'a chart’s attachments, newest first': (tx) =>
      tx
        .select()
        .from(attachment)
        .where(and(eq(attachment.patientId, chartId(0)), isNull(attachment.hiddenAt)))
        .orderBy(desc(attachment.uploadedAt)),
    'the attachments of visits': (tx) =>
      tx
        .select()
        .from(attachment)
        .where(inArray(attachment.visitId, [VISIT])),
  },
});

export const cashMovementPhotoCase = defineIsolationCase({
  table: 'cash_movement_photo',
  prepare: prepareExpense,
  seed: async (tx, tenantId) => {
    await tx.insert(cashMovementPhoto).values({
      tenantId,
      movementId: EXPENSE,
      fileId: FILE,
      attachedBy: ACTOR,
      attachedAt: AT,
    });
  },
  paths: {
    'the photos of a session’s expenses': (tx) =>
      tx
        .select()
        .from(cashMovementPhoto)
        .where(inArray(cashMovementPhoto.movementId, [EXPENSE])),
  },
});
