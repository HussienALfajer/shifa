// The rows of dental plans (B-02-02), read and written in the transaction TenantDb opened: a plan
// with its draft, each treatment that was ever offered under the terms in force, its latest offer.
// Names, teeth, prices and reasons leave these rows into an audited answer alone.
import {
  type DentalAnswerName,
  type DentalAnswerWay,
  dentalAnswer,
  dentalAnswerItem,
  dentalCharge,
  dentalDone,
  dentalOffer,
  dentalOfferItem,
  dentalPlan,
  dentalPlanItem,
  dentalReview,
  invoice,
  type Tx,
} from '@shifa/db';
import type { Currency } from '@shifa/money';
import { and, desc, eq, inArray, isNull, ne, type SQL, sql } from 'drizzle-orm';
import { type Draft, draftOf } from './plan-draft.ts';

export type PlanRow = typeof dentalPlan.$inferSelect;
export type OfferRow = typeof dentalOffer.$inferSelect;
export type OfferItemRow = typeof dentalOfferItem.$inferSelect;
type ItemRow = typeof dentalPlanItem.$inferSelect;

/** A treatment that was offered, under its terms now. */
export interface KeptItem extends ItemRow {
  readonly terms: OfferItemRow;
  /** The last day of the offer these terms are of. */
  readonly validUntil: string;
  /** The invoice its line is on; null: none. */
  readonly charged: ItemCharged | null;
}
export interface ItemCharged {
  readonly invoiceId: string;
  /** `agreement`: before it was done, in installments. */
  readonly by: 'visit' | 'agreement';
}
export interface KeptPlan {
  readonly row: PlanRow;
  readonly draft: Draft | null;
  /** In the plan's order, those a later version left out too. */
  readonly items: readonly KeptItem[];
  /** The latest. */
  readonly offer: OfferRow | null;
}

export async function findPlan(tx: Tx, id: string): Promise<PlanRow | undefined> {
  const [row] = await tx.select().from(dentalPlan).where(eq(dentalPlan.id, id));
  return row;
}
export async function lockPlan(tx: Tx, id: string): Promise<void> {
  await tx
    .select({ id: dentalPlan.id })
    .from(dentalPlan)
    .where(eq(dentalPlan.id, id))
    .for('update');
}

async function plansWhere(tx: Tx, where: SQL): Promise<KeptPlan[]> {
  const rows = await tx
    .select()
    .from(dentalPlan)
    .where(where)
    .orderBy(desc(dentalPlan.createdAt), desc(dentalPlan.id));
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const items = await tx
    .select({ item: dentalPlanItem, terms: dentalOfferItem, validUntil: dentalOffer.validUntil })
    .from(dentalPlanItem)
    .innerJoin(dentalOfferItem, eq(dentalOfferItem.id, dentalPlanItem.offerItemId))
    .innerJoin(dentalOffer, eq(dentalOffer.id, dentalOfferItem.offerId))
    .where(inArray(dentalPlanItem.planId, ids))
    .orderBy(dentalPlanItem.phase, dentalPlanItem.position, dentalPlanItem.id);
  const charged = await chargedOf(
    tx,
    items.map((i) => i.item.id),
  );
  const offers = await tx
    .select({ offer: dentalOffer })
    .from(dentalOffer)
    .innerJoin(
      dentalPlan,
      and(eq(dentalPlan.id, dentalOffer.planId), eq(dentalPlan.offered, dentalOffer.version)),
    )
    .where(inArray(dentalOffer.planId, ids));
  return rows.map((row) => {
    const offer = offers.find((o) => o.offer.planId === row.id)?.offer ?? null;
    if ((offer === null) !== (row.offered === 0)) throw new Error('a plan without its offer');
    return {
      row,
      draft: draftOf(row.draft),
      items: items
        .filter((i) => i.item.planId === row.id)
        .map(({ item, terms, validUntil }) => ({
          ...{ ...item, terms, validUntil, charged: charged.get(item.id) ?? null },
        })),
      offer,
    };
  });
}
async function chargedOf(tx: Tx, itemIds: readonly string[]): Promise<Map<string, ItemCharged>> {
  if (itemIds.length === 0) return new Map();
  const { planItemId, invoiceId, by, endedAt } = dentalCharge;
  const rows = await tx
    .select({ planItemId, invoiceId, by })
    .from(dentalCharge)
    // Units above those of an agreement are a line beside its own.
    .where(and(inArray(planItemId, [...itemIds]), isNull(endedAt), ne(by, 'extra')));
  return new Map(
    rows.flatMap((r) =>
      r.planItemId === null || r.by === 'extra'
        ? []
        : [[r.planItemId, { invoiceId: r.invoiceId, by: r.by }] as const],
    ),
  );
}

/** Every plan of a chart, the newest first. */
export const plansOfChart = (tx: Tx, patientId: string): Promise<KeptPlan[]> =>
  plansWhere(tx, eq(dentalPlan.patientId, patientId));

export const plansById = (tx: Tx, id: string): Promise<KeptPlan[]> =>
  plansWhere(tx, eq(dentalPlan.id, id));

export async function plansByIds(tx: Tx, ids: readonly string[]): Promise<Map<string, KeptPlan>> {
  if (ids.length === 0) return new Map();
  const plans = await plansWhere(tx, inArray(dentalPlan.id, [...new Set(ids)]));
  return new Map(plans.map((p) => [p.row.id, p]));
}

/** The offered treatments with these ids, by id. */
export async function itemsById(tx: Tx, ids: readonly string[]): Promise<Map<string, KeptItem>> {
  return new Map([...(await plansOfItems(tx, ids))].map(([id, { item }]) => [id, item]));
}

/** The same with the plan each is of. */
export async function plansOfItems(
  tx: Tx,
  ids: readonly string[],
): Promise<Map<string, { readonly plan: KeptPlan; readonly item: KeptItem }>> {
  if (ids.length === 0) return new Map();
  const found = await tx
    .selectDistinct({ planId: dentalPlanItem.planId })
    .from(dentalPlanItem)
    .where(inArray(dentalPlanItem.id, [...ids]));
  const plans = await plansByIds(
    tx,
    found.map((r) => r.planId),
  );
  return new Map(
    [...plans.values()].flatMap((plan) =>
      plan.items
        .filter((i) => ids.includes(i.id))
        .map((item) => [item.id, { plan, item }] as const),
    ),
  );
}

/** What was ever offered of a plan, and the last word on each treatment under each offer. */
export interface PlanHistory {
  /** The oldest first. */
  readonly offers: readonly OfferRow[];
  readonly terms: readonly OfferItemRow[];
  /** By the terms it was said of. */
  readonly said: ReadonlyMap<string, DentalAnswerName>;
}
export async function historyOf(tx: Tx, planId: string): Promise<PlanHistory> {
  const offers = await tx
    .select()
    .from(dentalOffer)
    .where(eq(dentalOffer.planId, planId))
    .orderBy(dentalOffer.version);
  const terms = await tx.select().from(dentalOfferItem).where(eq(dentalOfferItem.planId, planId));
  const { offerItemId, answer } = dentalAnswerItem;
  const said = await tx
    .select({ offerItemId, answer })
    .from(dentalAnswerItem)
    .innerJoin(dentalAnswer, eq(dentalAnswer.id, dentalAnswerItem.answerId))
    .where(eq(dentalAnswer.planId, planId))
    .orderBy(dentalAnswer.answersVersion);
  return { offers, terms, said: new Map(said.map((s) => [s.offerItemId, s.answer])) };
}

export async function offersById(tx: Tx, ids: readonly string[]): Promise<Map<string, OfferRow>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select()
    .from(dentalOffer)
    .where(inArray(dentalOffer.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, r]));
}

/** Offered plans of these branches where something accepted is neither done nor taken off. */
export const plansAwaiting = (tx: Tx, branchIds: readonly string[]): Promise<KeptPlan[]> =>
  plansWhere(
    tx,
    sql`${inArray(dentalPlan.branchId, [...branchIds])} and ${dentalPlan.stoppedAt} is null and exists (select 1 from ${dentalPlanItem} i where i.tenant_id = ${dentalPlan.tenantId} and i.plan_id = ${dentalPlan.id} and i.answer = 'yes' and i.cancelled_at is null and i.done_on is null)`,
  );

/** The plans with an invoice of these branches that is not paid, and its currency. */
export async function plansOwed(
  tx: Tx,
  branchIds: readonly string[],
): Promise<{ planId: string; branchId: string; currency: Currency }[]> {
  return tx
    .selectDistinct({
      planId: dentalPlanItem.planId,
      branchId: invoice.branchId,
      currency: invoice.currency,
    })
    .from(dentalCharge)
    .innerJoin(dentalPlanItem, eq(dentalPlanItem.id, dentalCharge.planItemId))
    .innerJoin(invoice, eq(invoice.id, dentalCharge.invoiceId))
    .where(
      and(
        isNull(dentalCharge.endedAt),
        inArray(invoice.branchId, [...branchIds]),
        inArray(invoice.state, ['draft', 'issued', 'partly_paid']),
      ),
    );
}

/** The plans with work that waits in these branches to be charged at their price, and its currency. */
export async function plansUncharged(
  tx: Tx,
  branchIds: readonly string[],
): Promise<{ planId: string; branchId: string; currency: Currency }[]> {
  return tx
    .selectDistinct({
      planId: dentalPlanItem.planId,
      branchId: dentalReview.branchId,
      currency: dentalOfferItem.currency,
    })
    .from(dentalReview)
    .innerJoin(dentalDone, eq(dentalDone.id, dentalReview.doneId))
    .innerJoin(dentalPlanItem, eq(dentalPlanItem.id, dentalDone.planItemId))
    .innerJoin(dentalOfferItem, eq(dentalOfferItem.id, dentalPlanItem.offerItemId))
    .where(and(isNull(dentalReview.endedAt), inArray(dentalReview.branchId, [...branchIds])));
}

/** Which of these treatments another plan offered already. */
export async function itemsElsewhere(
  tx: Tx,
  ids: readonly string[],
  planId: string | null,
): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await tx
    .select({ id: dentalPlanItem.id })
    .from(dentalPlanItem)
    .where(
      and(
        inArray(dentalPlanItem.id, [...ids]),
        planId === null ? undefined : ne(dentalPlanItem.planId, planId),
      ),
    );
  return new Set(rows.map((r) => r.id));
}

/** The treatments of a dentist's latest plans, the last chosen first (criterion 3). */
export async function lastChosen(tx: Tx, dentistMemberId: string): Promise<string[]> {
  const plans = await tx
    .select({ id: dentalPlan.id, draft: dentalPlan.draft })
    .from(dentalPlan)
    .where(eq(dentalPlan.dentistMemberId, dentistMemberId))
    .orderBy(desc(dentalPlan.createdAt), desc(dentalPlan.id))
    .limit(LAST_PLANS);
  if (plans.length === 0) return [];
  const offered = await tx
    .select({ planId: dentalOfferItem.planId, serviceId: dentalOfferItem.serviceId })
    .from(dentalOfferItem)
    .innerJoin(dentalOffer, eq(dentalOffer.id, dentalOfferItem.offerId))
    .where(
      inArray(
        dentalOfferItem.planId,
        plans.map((p) => p.id),
      ),
    )
    .orderBy(desc(dentalOffer.version), desc(dentalOfferItem.position));
  return [
    ...new Set(
      plans.flatMap((p) => [
        ...(draftOf(p.draft)?.items ?? []).map((i) => i.serviceId).toReversed(),
        ...offered.filter((o) => o.planId === p.id).map((o) => o.serviceId),
      ]),
    ),
  ];
}
const LAST_PLANS = 20;

export async function insertPlan(tx: Tx, values: typeof dentalPlan.$inferInsert): Promise<void> {
  await tx.insert(dentalPlan).values(values);
}

type PlanChange = Partial<
  Pick<
    typeof dentalPlan.$inferInsert,
    'dentistMemberId' | 'name' | 'draft' | 'offered' | 'stoppedAt' | 'stoppedBy' | 'stopReason'
  >
>;
/** One write of the plan: its next version, and the next of its answers where they changed. */
export async function changePlan(
  tx: Tx,
  row: PlanRow,
  at: Date,
  change: PlanChange,
  { answers = false }: { answers?: boolean } = {},
): Promise<PlanRow> {
  const [now] = await tx
    .update(dentalPlan)
    .set({
      ...change,
      version: row.version + 1,
      ...(answers ? { answersVersion: row.answersVersion + 1 } : {}),
      updatedAt: at,
    })
    .where(and(eq(dentalPlan.id, row.id), eq(dentalPlan.version, row.version)))
    .returning();
  if (!now) throw new Error('a plan held and not written');
  return now;
}

type ItemChange = Partial<
  Pick<
    typeof dentalPlanItem.$inferInsert,
    | 'answer'
    | 'offerItemId'
    | 'phase'
    | 'position'
    | 'cancelledAt'
    | 'cancelledBy'
    | 'cancelReason'
    | 'droppedAt'
    | 'doneOn'
  >
>;
export async function changeItems(
  tx: Tx,
  planId: string,
  ids: readonly string[],
  change: ItemChange,
): Promise<void> {
  if (ids.length === 0) return;
  const rows = await tx
    .update(dentalPlanItem)
    .set(change)
    .where(and(eq(dentalPlanItem.planId, planId), inArray(dentalPlanItem.id, [...ids])))
    .returning({ id: dentalPlanItem.id });
  if (rows.length !== ids.length) throw new Error('a treatment held and not written');
}

export interface AnswerView {
  readonly planId: string;
  readonly at: Date;
  readonly offerNumber: string;
  readonly how: DentalAnswerWay;
  readonly recordedBy: string;
  readonly guardian: { name: string; relation: 'father' | 'mother' | 'guardian' } | null;
  readonly items: { id: string; answer: 'yes' | 'no' | 'open' }[];
}
/** What the patient said of these plans, the newest first. */
export async function answersOf(tx: Tx, planIds: readonly string[]): Promise<AnswerView[]> {
  if (planIds.length === 0) return [];
  const rows = await tx
    .select({ answer: dentalAnswer, number: dentalOffer.number })
    .from(dentalAnswer)
    .innerJoin(dentalOffer, eq(dentalOffer.id, dentalAnswer.offerId))
    .where(inArray(dentalAnswer.planId, [...planIds]))
    .orderBy(desc(dentalAnswer.recordedAt), desc(dentalAnswer.answersVersion));
  if (rows.length === 0) return [];
  const { answerId, itemId, answer } = dentalAnswerItem;
  const said = await tx
    .select({ answerId, id: itemId, answer })
    .from(dentalAnswerItem)
    .where(
      inArray(
        answerId,
        rows.map((r) => r.answer.id),
      ),
    )
    .orderBy(dentalAnswerItem.id);
  const byAnswer = Map.groupBy(said, (s) => s.answerId);
  return rows.map(({ answer: a, number }) => ({
    planId: a.planId,
    at: a.recordedAt,
    offerNumber: number,
    how: a.how,
    recordedBy: a.recordedBy,
    guardian:
      a.guardianName === null || a.guardianRelation === null
        ? null
        : { name: a.guardianName, relation: a.guardianRelation },
    items: (byAnswer.get(a.id) ?? []).map(({ id, answer: value }) => ({ id, answer: value })),
  }));
}
