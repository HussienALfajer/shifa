// Isolation cases of the B-02-02 tables: a dental plan and its treatments (changed by column, never
// deleted), the versions offered of it and the patient's answers (append-only). The same ids, numbers
// and versions in both clinics: unique within a clinic only. Every value is invented.
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import {
  clinicalDocument,
  dentalAnswer,
  dentalAnswerItem,
  dentalOffer,
  dentalOfferItem,
  dentalPlan,
  dentalPlanItem,
  service,
  storedFile,
  type Tx,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { FILE, fileRow } from './files.ts';
import { parentsOf } from './parents.ts';
import { chartId } from './patients.ts';
import { documentRow } from './prescriptions.ts';
import { SERVICE, serviceRow } from './service.ts';
import { prepareVisit } from './visit.ts';

const ACTOR = fixtureId('isolation plan author');
export const PLAN = fixtureId('isolation dental plan');
export const OFFER = fixtureId('isolation dental offer');
export const OFFER_PAPER = fixtureId('isolation dental offer paper');
export const TREATMENT = fixtureId('isolation dental treatment');
export const TERMS = fixtureId('isolation dental terms');
const ANSWER = fixtureId('isolation dental answer');
const AT = new Date('2026-12-29T08:00:00Z');

export const planRow = (tenantId: string) => ({
  tenantId,
  id: PLAN,
  patientId: chartId(0),
  branchId: parentsOf(tenantId).branch,
  dentistMemberId: parentsOf(tenantId).membership,
  name: 'خطة تجريبية',
  draft: { phases: [], items: [] },
  createdBy: ACTOR,
  createdAt: AT,
  updatedAt: AT,
});
export const offerPaperRow = (tenantId: string) => ({
  ...documentRow(tenantId),
  id: OFFER_PAPER,
  visitId: null,
  kind: 'dental_offer' as const,
});
export const offerRow = (tenantId: string) => ({
  tenantId,
  id: OFFER,
  planId: PLAN,
  version: 1,
  documentId: OFFER_PAPER,
  number: '2026-000001',
  validUntil: '2027-01-28',
  phases: [null],
  discounts: [],
  discountPct: '0',
  offeredBy: ACTOR,
  offeredAt: AT,
});
export const termsRow = (tenantId: string) => ({
  tenantId,
  id: TERMS,
  planId: PLAN,
  offerId: OFFER,
  itemId: TREATMENT,
  serviceId: SERVICE,
  name: 'حشوة تجريبية',
  plain: 'حشوة بلون السن',
  minutes: 45,
  lab: false,
  consentKind: null,
  per: 'tooth' as const,
  recordIds: [fixtureId('isolation tooth record')],
  teeth: [16],
  area: null,
  phase: 0,
  position: 0,
  count: 1,
  currency: 'SYP' as const,
  unitPriceMinor: 150000n,
  priceSource: 'clinic' as const,
  discountMinor: 0n,
  partMinor: 0n,
  netMinor: 150000n,
  choiceId: null,
  recommended: false,
});
export const treatmentRow = (tenantId: string) => ({
  tenantId,
  id: TREATMENT,
  planId: PLAN,
  offerItemId: TERMS,
  phase: 0,
  position: 0,
});
export const answerRow = (tenantId: string) => ({
  tenantId,
  id: ANSWER,
  planId: PLAN,
  offerId: OFFER,
  answersVersion: 1,
  how: 'signed' as const,
  recordedBy: ACTOR,
  recordedAt: AT,
  guardianName: 'ولي تجريبي',
  guardianRelation: 'father' as const,
  signatureFileId: FILE,
});
export const answerItemRow = (tenantId: string) => ({
  tenantId,
  answerId: ANSWER,
  planId: PLAN,
  itemId: TREATMENT,
  offerItemId: TERMS,
  answer: 'yes' as const,
});

const each = async (ctx: PrepareContext, write: (tx: Tx, tenantId: string) => Promise<void>) => {
  for (const tenantId of ctx.tenants) await ctx.inTenant(tenantId, (tx) => write(tx, tenantId));
};
/** A plan with a paper and a service to offer. */
export async function preparePlan(ctx: PrepareContext): Promise<void> {
  await prepareVisit(ctx);
  await each(ctx, async (tx, tenantId) => {
    await tx.insert(service).values(serviceRow(tenantId));
    await tx.insert(clinicalDocument).values(offerPaperRow(tenantId));
    await tx.insert(storedFile).values(fileRow(tenantId));
    await tx.insert(dentalPlan).values(planRow(tenantId));
  });
}
export async function prepareOffer(ctx: PrepareContext): Promise<void> {
  await preparePlan(ctx);
  await each(ctx, async (tx, tenantId) => {
    await tx.insert(dentalOffer).values(offerRow(tenantId));
  });
}
export async function prepareTerms(ctx: PrepareContext): Promise<void> {
  await prepareOffer(ctx);
  await each(ctx, async (tx, tenantId) => {
    await tx.insert(dentalOfferItem).values(termsRow(tenantId));
  });
}
export async function prepareAnswer(ctx: PrepareContext): Promise<void> {
  await prepareTerms(ctx);
  await each(ctx, async (tx, tenantId) => {
    await tx.insert(dentalAnswer).values(answerRow(tenantId));
  });
}

export const dentalPlanCase = defineIsolationCase({
  table: 'dental_plan',
  prepare: prepareVisit,
  updatable: { column: 'version', value: '2' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(dentalPlan).values(planRow(tenantId));
  },
  paths: {
    'a plan by id': (tx) => tx.select().from(dentalPlan).where(eq(dentalPlan.id, PLAN)),
    'a chart’s plans': (tx) =>
      tx
        .select()
        .from(dentalPlan)
        .where(eq(dentalPlan.patientId, chartId(0))),
    'the plans not stopped': (tx) =>
      tx.select().from(dentalPlan).where(isNull(dentalPlan.stoppedAt)),
  },
});

export const dentalOfferCase = defineIsolationCase({
  table: 'dental_offer',
  prepare: preparePlan,
  seed: async (tx, tenantId) => {
    await tx.insert(dentalOffer).values(offerRow(tenantId));
  },
  paths: {
    'the versions of some plans': (tx) =>
      tx
        .select()
        .from(dentalOffer)
        .where(inArray(dentalOffer.planId, [PLAN]))
        .orderBy(desc(dentalOffer.version)),
    'the offer of a paper': (tx) =>
      tx.select().from(dentalOffer).where(eq(dentalOffer.documentId, OFFER_PAPER)),
  },
});

export const dentalOfferItemCase = defineIsolationCase({
  table: 'dental_offer_item',
  prepare: prepareOffer,
  seed: async (tx, tenantId) => {
    await tx.insert(dentalOfferItem).values(termsRow(tenantId));
  },
  paths: {
    'the terms of some plans': (tx) =>
      tx
        .select()
        .from(dentalOfferItem)
        .where(inArray(dentalOfferItem.planId, [PLAN])),
  },
});

export const dentalPlanItemCase = defineIsolationCase({
  table: 'dental_plan_item',
  prepare: prepareTerms,
  updatable: { column: 'answer', value: 'no' },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(dentalPlanItem).values(treatmentRow(tenantId));
  },
  paths: {
    'the treatments of some plans, with their terms': (tx) =>
      tx
        .select({ tenantId: dentalPlanItem.tenantId, id: dentalPlanItem.id })
        .from(dentalPlanItem)
        .innerJoin(
          dentalOfferItem,
          and(
            eq(dentalOfferItem.tenantId, dentalPlanItem.tenantId),
            eq(dentalOfferItem.id, dentalPlanItem.offerItemId),
          ),
        )
        .where(inArray(dentalPlanItem.planId, [PLAN])),
  },
});

export const dentalAnswerCase = defineIsolationCase({
  table: 'dental_answer',
  prepare: prepareTerms,
  seed: async (tx, tenantId) => {
    await tx.insert(dentalAnswer).values(answerRow(tenantId));
  },
  paths: {
    'the answers of some plans': (tx) =>
      tx
        .select()
        .from(dentalAnswer)
        .where(inArray(dentalAnswer.planId, [PLAN]))
        .orderBy(desc(dentalAnswer.answersVersion)),
  },
});

export const dentalAnswerItemCase = defineIsolationCase({
  table: 'dental_answer_item',
  prepare: prepareAnswer,
  seed: async (tx, tenantId) => {
    await tx.insert(dentalAnswerItem).values(answerItemRow(tenantId));
  },
  paths: {
    'what was said of each treatment': (tx) =>
      tx
        .select()
        .from(dentalAnswerItem)
        .where(inArray(dentalAnswerItem.planId, [PLAN])),
  },
});
