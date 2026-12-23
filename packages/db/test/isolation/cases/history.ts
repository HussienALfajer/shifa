// Isolation cases of the A-07-05 tables: `history_item` (changed in place, never deleted),
// `history_item_revision` and `history_review` (append-only). The same ids in both clinics: unique
// within a clinic only. The items are invented.
import { desc, eq } from 'drizzle-orm';
import { historyItem, historyItemRevision, historyReview } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { chartId } from './patients.ts';
import { prepareVisit } from './visit.ts';

const ACTOR = fixtureId('isolation history author');
const ITEM = fixtureId('isolation history item');
const EARLIER = fixtureId('isolation earlier history item');
const AT = new Date('2026-12-23T08:00:00Z');

const itemRow = (tenantId: string, id: string) => ({
  tenantId,
  id,
  patientId: chartId(0),
  type: 'medication' as const,
  fields: { name: 'دواء مختلق', dose: '5' },
  recordedBy: ACTOR,
  recordedAt: AT,
  savedBy: ACTOR,
  savedAt: AT,
});

async function prepareItem(ctx: PrepareContext): Promise<void> {
  await prepareVisit(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(historyItem).values(itemRow(tenantId, EARLIER)));
  }
}

export const historyItemCase = defineIsolationCase({
  table: 'history_item',
  prepare: prepareVisit,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(historyItem).values(itemRow(tenantId, ITEM));
  },
  paths: {
    'an item by id': (tx) => tx.select().from(historyItem).where(eq(historyItem.id, ITEM)),
    'a chart’s history': (tx) =>
      tx
        .select()
        .from(historyItem)
        .where(eq(historyItem.patientId, chartId(0))),
  },
});

export const historyItemRevisionCase = defineIsolationCase({
  table: 'history_item_revision',
  prepare: prepareItem,
  seed: async (tx, tenantId) => {
    await tx.insert(historyItemRevision).values({
      tenantId,
      itemId: EARLIER,
      version: 1,
      fields: { name: 'دواء مختلق' },
      flagged: false,
      savedBy: ACTOR,
      savedAt: AT,
      replacedBy: ACTOR,
      replacedAt: AT,
    });
  },
  paths: {
    'what an item was': (tx) =>
      tx.select().from(historyItemRevision).where(eq(historyItemRevision.itemId, EARLIER)),
  },
});

export const historyReviewCase = defineIsolationCase({
  table: 'history_review',
  prepare: prepareVisit,
  seed: async (tx, tenantId) => {
    await tx.insert(historyReview).values({
      tenantId,
      patientId: chartId(0),
      reviewedOn: '2026-12-23',
      reviewedBy: ACTOR,
      reviewedAt: AT,
    });
  },
  paths: {
    'a chart’s last review': (tx) =>
      tx
        .select()
        .from(historyReview)
        .where(eq(historyReview.patientId, chartId(0)))
        .orderBy(desc(historyReview.reviewedAt)),
  },
});
