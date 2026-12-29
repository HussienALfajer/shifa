// The rows an offer writes (B-02-02): the version and its frozen terms, which never change after; each
// treatment it asks about under them, its answer open again; what it leaves out dropped; and the
// place of every treatment among the phases it has now.
import { randomUUID } from 'node:crypto';
import { dentalOffer, dentalOfferItem, dentalPlanItem, type Tx } from '@shifa/db';
import { netOf, ownDiscountOf } from '@shifa/dental-plans';
import type { Approval, Draft } from './plan-draft.ts';
import { type PlanLine, waitingOf } from './plan-lines.ts';
import { changeItems, type KeptPlan } from './plans-store.ts';

export interface OfferMade {
  readonly documentId: string;
  readonly number: string;
  readonly validUntil: string;
  readonly draft: Draft;
  readonly approval: Approval | null;
  /** Of the discounts, in percent. */
  readonly pct: string;
  readonly by: string;
  readonly at: Date;
}

/** `all`: every treatment the plan has with it, in order; `asked`: those of it the offer is about. */
export async function writeOffer(
  tx: Tx,
  { row, items }: KeptPlan,
  made: OfferMade,
  { all, asked }: { all: readonly PlanLine[]; asked: readonly PlanLine[] },
): Promise<void> {
  const { tenantId, id: planId } = row;
  const { draft, approval, at } = made;
  const offerId = randomUUID();
  await tx.insert(dentalOffer).values({
    ...{ tenantId, id: offerId, planId, version: row.offered + 1 },
    ...{ documentId: made.documentId, number: made.number, validUntil: made.validUntil },
    phases: draft.phases.map((p) => p.name),
    discounts: draft.totalDiscounts,
    discountReasonCode: approval?.reason ?? null,
    discountApprovedBy: approval?.by ?? null,
    ...{ discountPct: made.pct, offeredBy: made.by, offeredAt: at },
  });
  const place = new Map(placed(all).map((l, position) => [l.id, { phase: l.phase, position }]));
  const placeOf = (id: string) => {
    const at = place.get(id);
    if (!at) throw new Error('a treatment without its place');
    return at;
  };
  const terms = asked.map((l) => ({
    ...{ tenantId, id: randomUUID(), planId, offerId, itemId: l.id, serviceId: l.serviceId },
    ...{ name: l.name, plain: l.plain, minutes: l.minutes, lab: l.lab },
    ...{ consentKind: l.consentKind, per: l.per, recordIds: [...l.recordIds] },
    ...{ teeth: [...l.teeth], area: l.area, ...placeOf(l.id), count: l.count },
    ...{ currency: l.currency, unitPriceMinor: l.unitPrice, priceSource: l.priceSource },
    discountKind: l.discount?.kind ?? null,
    discountValue: l.discount?.value ?? null,
    ...{ discountMinor: ownDiscountOf(l), partMinor: l.part, netMinor: netOf(l) },
    ...{ choiceId: l.choice?.groupId ?? null, recommended: l.choice?.recommended ?? false },
  }));
  await tx.insert(dentalOfferItem).values(terms);
  const known = new Map(items.map((i) => [i.id, i]));
  const added = terms.filter((t) => !known.has(t.itemId));
  if (added.length > 0) {
    await tx.insert(dentalPlanItem).values(
      added.map((t) => ({
        ...{ tenantId, id: t.itemId, planId, offerItemId: t.id },
        ...{ answer: 'open' as const, phase: t.phase, position: t.position },
      })),
    );
  }
  for (const t of terms) {
    if (!known.has(t.itemId)) continue;
    const { phase, position } = t;
    await changeItems(tx, planId, [t.itemId], {
      ...{ offerItemId: t.id, answer: 'open', phase, position },
    });
  }
  const askedIds = new Set(terms.map((t) => t.itemId));
  const drafted = new Set(draft.items.map((i) => i.id));
  const left = waitingOf(items).filter((i) => !drafted.has(i.id));
  await changeItems(
    tx,
    planId,
    left.map((i) => i.id),
    { droppedAt: at },
  );
  const gone = new Set(left.map((i) => i.id));
  for (const i of items) {
    if (askedIds.has(i.id) || gone.has(i.id) || i.droppedAt || i.cancelledAt) continue;
    const { phase, position } = placeOf(i.id);
    if (phase !== i.phase || position !== i.position) {
      await changeItems(tx, planId, [i.id], { phase, position });
    }
  }
}

/** By phase; in each, what stood there first, then the draft's in its order. */
const placed = (all: readonly PlanLine[]) => all.toSorted((a, b) => a.phase - b.phase);
