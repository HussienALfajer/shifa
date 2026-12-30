// What a draft may hold (spec B-02a criteria 2–8; slice B-02-02), asked when it is saved and again,
// as far as time can change it, when it is offered. A treatment that was there and is unchanged keeps
// its place whatever the list or the chart did since: offering says what became of it.
import type { HeldRecord, PlanItemInput, SavePlanRequest, ValidationIssue } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import {
  askedTotal,
  countOf,
  discountShareOf,
  fitsRecords,
  grossOf,
  isAsked,
  needsNoRecord,
  ownDiscountOf,
  PLAN_LIMITS,
} from '@shifa/dental-plans';
import { type Currency, type Discount, dec, discountFits } from '@shifa/money';
import { type ErrorFigures, RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import type { ListedTreatment } from '../billing/index.ts';
import type { ClinicalWho } from '../clinical/index.ts';
import { type PlannedPlace, placeOf } from './plan-chart.ts';
import type { Approval, Draft, DraftItem } from './plan-draft.ts';
import {
  draftItemOf,
  type PlanFacts,
  type PlanLine,
  type PricedDraft,
  pricedDraft,
  priceHolds,
  renewalOf,
  staysRefused,
  takenChoices,
  waitingOf,
} from './plan-lines.ts';
import type { ChartPlans, PlanNow } from './plan-state.ts';
import { itemsElsewhere, type KeptPlan } from './plans-store.ts';

export function invalid(path: string, reason: NonNullable<ValidationIssue['reason']>) {
  return new RequestValidationError([{ path, code: 'custom', reason }]);
}
export function conflict(
  code:
    | 'record_held'
    | 'record_changed'
    | 'record_ended'
    | 'service_off'
    | 'item_done'
    | 'item_charged'
    | 'item_not_accepted'
    | 'item_booked'
    | 'already_handled'
    | 'ended',
  figures: ErrorFigures,
): ApiError {
  const error = new ApiError(409, code);
  error.figures = figures;
  return error;
}

/** Where the request has an item: `body.items` of a save, `body.records` of a new plan. */
export type At = (i: number, field?: string) => string;

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/** 400 unless every group has two or three choices of one phase, one of them recommended. */
export function assertChoices(
  items: readonly Pick<DraftItem, 'choice' | 'phase'>[],
  kept: KeptPlan['items'],
  at: At,
): void {
  const taken = takenChoices(kept);
  // One offered before may have lost its others: taken off the plan, or left out now.
  const offered = new Set(kept.flatMap((i) => i.terms.choiceId ?? []));
  const { min, max } = PLAN_LIMITS.choices;
  items.forEach(({ choice, phase }, i) => {
    if (choice === null) return;
    if (taken.has(choice.groupId)) throw invalid(at(i, 'choice'), 'choice_taken');
    const group = items.filter((o) => o.choice?.groupId === choice.groupId);
    const recommended = group.filter((o) => o.choice?.recommended).length;
    const alone = group.length === 1 && offered.has(choice.groupId);
    // Of one that lost its recommended choice the first counts.
    const one = recommended === 1 || (recommended === 0 && offered.has(choice.groupId));
    const whole = group.length >= min && group.length <= max && one;
    if (!(alone || whole) || group.some((o) => o.phase !== phase)) {
      throw invalid(at(i, 'choice'), 'choice_size');
    }
  });
}

/**
 * 409 for a record of what is asked that another plan holds, or one this plan has twice, but for the
 * choices of one place.
 */
export function assertFree(
  all: ChartPlans,
  plan: PlanNow | null,
  items: readonly DraftItem[],
  at: At,
): void {
  const id = plan?.kept.row.id ?? null;
  const held: HeldRecord[] = all.heldElsewhere(
    items
      .filter(
        (i) =>
          !staysRefused(
            i,
            plan?.kept.items.find((k) => k.id === i.id),
          ),
      )
      .flatMap((i) => i.recordIds),
    id,
  );
  // What stands beside the draft: accepted, or the other choices of it.
  const waiting = new Set(waitingOf(plan?.kept.items ?? []).map((i) => i.id));
  const beside = (plan?.lines ?? []).filter(
    (l) => !waiting.has(l.id) && ['accepted', 'offered'].includes(l.state),
  );
  items.forEach((item, i) => {
    const others = [...beside, ...items.slice(0, i)].filter(
      (o) => o.choice === null || o.choice.groupId !== item.choice?.groupId,
    );
    const twice = item.recordIds.filter((r) => others.some((o) => o.recordIds.includes(r)));
    if (twice.length === 0) return;
    if (!plan) {
      throw new RequestValidationError([{ path: at(i, 'recordIds'), code: 'invalid_value' }]);
    }
    const { id: planId, name: planName } = plan.kept.row;
    held.push(...twice.map((recordId) => ({ recordId, planId, planName })));
  });
  if (held.length > 0) throw conflict('record_held', { held });
}

/** The records of an item on the chart, all of them; null: not planned, or the treatment is no fit. */
export function fittingPlace(
  places: readonly PlannedPlace[],
  { recordIds }: { readonly recordIds: readonly string[] },
  { dental }: Pick<ListedTreatment, 'dental'>,
): PlannedPlace | null {
  const place = placeOf(places, recordIds);
  return place && fitsRecords(dental, place.units) ? place : null;
}

/** What a member asks a draft to be, whole. */
export type AskedDraft = Pick<
  SavePlanRequest,
  'phases' | 'items' | 'totalDiscounts' | 'discountReasonCode'
>;
export interface DraftOn {
  readonly all: ChartPlans;
  /** Null: the plan is made with it. */
  readonly plan: PlanNow | null;
  readonly facts: PlanFacts;
  readonly at: At;
}

function heldItem(item: PlanItemInput, i: number, { all, plan, facts, at }: DraftOn) {
  const kept = plan?.kept.items ?? [];
  const offered = kept.find((k) => k.id === item.id);
  if (offered && !waitingOf(kept).includes(offered)) {
    const gone = offered.cancelledAt !== null || offered.droppedAt !== null;
    throw invalid(at(i), gone || offered.answer === 'yes' ? 'item_settled' : 'choice_taken');
  }
  const before =
    plan?.kept.draft?.items.find((d) => d.id === item.id) ?? (offered && draftItemOf(offered));
  const treatment = facts.listed.get(item.serviceId);
  const same = before?.serviceId === item.serviceId;
  if (!treatment || !(same || treatment.offered)) throw invalid(at(i, 'serviceId'), 'no_price');
  const { currency } = priceHolds(offered, item, facts.today) ? offered.terms : treatment;
  const common = {
    ...{ id: item.id, serviceId: item.serviceId, recordIds: item.recordIds, phase: item.phase },
    discount: item.discount && { ...item.discount, currency },
    choice: item.choice,
    again: item.again === true,
  };
  if (item.recordIds.length === 0) {
    if (!needsNoRecord(treatment.dental)) throw invalid(at(i, 'recordIds'), 'record_needed');
    return { held: { ...common, count: item.count ?? 1 }, changed: false };
  }
  const place = fittingPlace(all.places, item, treatment);
  if (place) {
    return {
      held: { ...common, count: countOf(treatment.dental.per, place.units) },
      changed: false,
    };
  }
  // As it was, whatever the chart did since: offering tells what became of it.
  const as = before && same && sameIds(before.recordIds, item.recordIds) ? before : null;
  return { held: { ...common, count: as?.count ?? 1 }, changed: as === null };
}

/** 400 for a discount that is not well formed: asked before anything is worked out from it. */
function assertFormed(items: readonly DraftItem[], totals: Draft['totalDiscounts'], at: At): void {
  const formed = (discount: Discount) => discountFits(discount, MOST);
  items.forEach(({ discount }, i) => {
    if (discount && !formed(discount)) throw invalid(at(i, 'discount.value'), 'discount_value');
  });
  totals.forEach((discount, i) => {
    if (!formed(discount)) throw invalid(totalAt(i), 'discount_value');
  });
}
const MOST = 10n ** 18n;
const totalAt = (i: number) => `body.totalDiscounts.${String(i)}.value`;
/** 400 for one that is more than what it is taken from. */
function assertDiscounts({ stored, lines, unshared }: PricedDraft, at: At): void {
  stored.items.forEach(({ discount }, i) => {
    const line = lines[i];
    if (discount !== null && line && !discountFits(discount, grossOf(line))) {
      throw invalid(at(i, 'discount.value'), 'discount_value');
    }
  });
  stored.totalDiscounts.forEach((discount, i) => {
    if (!discountFits(discount, askedTotal(unshared, discount.currency))) {
      throw invalid(totalAt(i), 'discount_value');
    }
  });
}

/**
 * What a draft gives off anew: all it asks, but for treatments on the terms they were offered on, whose
 * discount was measured then (its part of a total is rounded, so measured again it could be more than
 * it was). A new discount on a total reaches every treatment of its currency.
 */
function givenNow({ stored: { totalDiscounts }, kept, unshared, lines }: PricedDraft) {
  const shared = new Set(
    totalDiscounts.filter((d) => !dec(d.value).isZero()).map((d) => d.currency),
  );
  const anew = (l: PlanLine) => isAsked(l) && (!kept.has(l.id) || shared.has(l.currency));
  const partBefore = new Map(unshared.map((l) => [l.id, l.part]));
  let share = discountShareOf(unshared.filter(anew), totalDiscounts);
  const asked = lines.filter(anew);
  /** Several choices in more than one currency: its money is of that place alone. */
  const mixed = (l: PlanLine) =>
    asked.some((o) => o.choice?.groupId === l.choice?.groupId && o.currency !== l.currency);
  // The money, of several choices the largest: one of them is taken.
  const given = new Map<string, Off>();
  for (const l of asked) {
    const before = partBefore.get(l.id) ?? 0n;
    const all = ownDiscountOf(l) + l.part;
    if (before > 0n && l.part > before) {
      // Discounts on one total after another add up here, however large the total beside it is.
      const alone = dec(all)
        .times(100)
        .dividedBy(dec(grossOf(l)));
      if (alone.greaterThan(share)) share = alone;
    }
    const minor = kept.has(l.id) ? l.part - before : all;
    const group = l.choice?.groupId ?? null;
    const place = `${l.currency} ${group ?? l.id}`;
    if (minor <= (given.get(place)?.minor ?? 0n)) continue;
    const groupId = group !== null && mixed(l) ? group : null;
    given.set(place, { currency: l.currency, groupId, minor });
  }
  const off = new Map<string, Off>();
  for (const one of given.values()) {
    const minor = (off.get(offKey(one))?.minor ?? 0n) + one.minor;
    off.set(offKey(one), { ...one, minor });
  }
  return { share, off };
}
/** Money given off anew: of a currency, or of one place whose choices are in several. */
interface Off {
  readonly currency: Currency;
  readonly groupId: string | null;
  readonly minor: bigint;
}
const offKey = ({ currency, groupId }: Pick<Off, 'currency' | 'groupId'>) =>
  `${currency} ${groupId ?? ''}`;

export interface Approver {
  readonly who: ClinicalWho;
  readonly branchId: string;
  readonly limitPct: string;
}
/**
 * The approval of the discounts of `draft` (criterion 8; A-06 12), and how large they are. Within the
 * clinic's limit none is needed. Above it the draft's own stands while neither the share nor the money
 * grew, for whoever saves or offers; anything more needs `billing.discount.above_limit` and a reason.
 */
export function approvalOf(
  draft: PricedDraft,
  { who, branchId, limitPct }: Approver,
  /** `reason` null: none was given; undefined: none can be, on offering. */
  {
    standing,
    before,
    reason,
  }: {
    standing: Approval | null;
    /** Of the offer in force: read on beside what it was given for. */
    before: Approval | null;
    reason: Approval['reason'] | null | undefined;
  },
): { approval: Approval | null; pct: string } {
  const { share, off } = givenNow(draft);
  const pct = discountShareOf(draft.unshared, draft.stored.totalDiscounts).toString();
  if (!share.greaterThan(dec(limitPct))) {
    const has = draft.lines.some(
      (l) => isAsked(l) && draft.kept.has(l.id) && ownDiscountOf(l) + l.part > 0n,
    );
    return { approval: has ? before : null, pct };
  }
  const covers = (approval: Approval) => {
    const most = new Map(approval.off.map((o) => [offKey(o), BigInt(o.minor)]));
    return (
      share.lessThanOrEqualTo(dec(approval.pct)) &&
      [...off].every(([key, { minor }]) => minor <= (most.get(key) ?? 0n))
    );
  };
  if (standing && covers(standing)) return { approval: standing, pct };
  const may = who.permissions.holdsIn(who.principal, 'billing.discount.above_limit', branchId);
  if (!may || reason === undefined) {
    const error = new ApiError(403, 'discount_limit');
    error.figures = { limitPct };
    throw error;
  }
  if (reason === null) throw invalid('body.discountReasonCode', 'reason_required');
  const given = [...off.values()].map((o) => ({ ...o, minor: o.minor.toString() }));
  const by = who.scope.userId;
  return { approval: { reason, by, pct: share.toString(), off: given }, pct };
}

const UNWRITTEN = { row: { stoppedAt: null }, items: [], offer: null };
/** The draft as its row will hold it, or the first thing that is wrong with it. */
export async function checkedDraft(
  tx: Tx,
  asked: AskedDraft,
  on: DraftOn,
  approver: Approver,
): Promise<Draft> {
  const { plan, facts, at } = on;
  const elsewhere = await itemsElsewhere(
    tx,
    asked.items.map((i) => i.id),
    plan?.kept.row.id ?? null,
  );
  asked.items.forEach((item, i) => {
    if (elsewhere.has(item.id)) {
      throw new RequestValidationError([{ path: at(i, 'id'), code: 'invalid_value' }]);
    }
    if (item.phase >= asked.phases.length) {
      throw new RequestValidationError([{ path: at(i, 'phase'), code: 'too_big' }]);
    }
  });
  const made = asked.items.map((item, i) => heldItem(item, i, on));
  const changed = made.flatMap((m) => (m.changed ? m.held.recordIds : []));
  if (changed.length > 0) throw conflict('record_changed', { recordIds: [...new Set(changed)] });
  const items = made.map((m) => m.held);
  const kept = plan?.kept ?? null;
  assertChoices(items, kept?.items ?? [], at);
  assertFree(on.all, plan, items, at);
  const { phases, totalDiscounts } = asked;
  phases.forEach(({ was }, i) => {
    if (was === null || was < (kept?.offer?.phases.length ?? 0)) return;
    const path = `body.phases.${String(i)}.was`;
    throw new RequestValidationError([{ path, code: 'invalid_value' }]);
  });
  assertFormed(items, totalDiscounts, at);
  const draft: Draft = { phases, items, totalDiscounts, approval: null };
  const priced = pricedDraft(draft, kept ?? UNWRITTEN, facts);
  assertDiscounts(priced, at);
  const { approval } = approvalOf(priced, approver, {
    standing: kept?.draft?.approval ?? null,
    before: (kept && renewalOf(kept)?.approval) ?? null,
    reason: asked.discountReasonCode,
  });
  return { ...draft, approval };
}
