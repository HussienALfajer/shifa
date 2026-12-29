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
  needsNoRecord,
  PLAN_LIMITS,
} from '@shifa/dental-plans';
import { dec, discountFits } from '@shifa/money';
import { type ErrorFigures, RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import type { ListedTreatment } from '../billing/index.ts';
import type { ClinicalWho } from '../clinical/index.ts';
import { type PlannedPlace, placeOf } from './plan-chart.ts';
import type { Approval, Draft, DraftItem } from './plan-draft.ts';
import {
  draftItemOf,
  type PlanFacts,
  type PricedDraft,
  pricedDraft,
  priceHolds,
  renewalOf,
  takenChoices,
  waitingOf,
} from './plan-lines.ts';
import type { ChartPlans, PlanNow } from './plan-state.ts';
import { itemsElsewhere, type KeptPlan } from './plans-store.ts';

export function invalid(path: string, reason: NonNullable<ValidationIssue['reason']>) {
  return new RequestValidationError([{ path, code: 'custom', reason }]);
}
export function conflict(
  code: 'record_held' | 'record_changed' | 'record_ended' | 'service_off' | 'item_done',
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
    const whole = group.length >= min && group.length <= max && recommended === 1;
    if (!(alone || whole) || group.some((o) => o.phase !== phase)) {
      throw invalid(at(i, 'choice'), 'choice_size');
    }
  });
}

/** 409 for a record another plan holds, or this one twice, but for the choices of one place. */
export function assertFree(
  all: ChartPlans,
  plan: PlanNow | null,
  items: readonly Pick<DraftItem, 'recordIds' | 'choice'>[],
  at: At,
): void {
  const id = plan?.kept.row.id ?? null;
  const held: HeldRecord[] = all.heldElsewhere(
    items.flatMap((i) => i.recordIds),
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
export interface AskedDraft
  extends Pick<SavePlanRequest, 'phases' | 'items' | 'totalDiscounts' | 'discountReasonCode'> {}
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
  const as = same && before && sameIds(before.recordIds, item.recordIds) ? before : null;
  return { held: { ...common, count: as?.count ?? 1 }, changed: as === null };
}

/** 400 for a discount that is not well formed, or more than what it is taken from. */
function assertDiscounts({ stored, lines, unshared }: PricedDraft, at: At): void {
  stored.items.forEach(({ discount }, i) => {
    const line = lines[i];
    if (discount !== null && line && !discountFits(discount, grossOf(line))) {
      throw invalid(at(i, 'discount.value'), 'discount_value');
    }
  });
  stored.totalDiscounts.forEach((discount, i) => {
    if (!discountFits(discount, askedTotal(unshared, discount.currency))) {
      throw invalid(`body.totalDiscounts.${String(i)}.value`, 'discount_value');
    }
  });
}

export interface Approver {
  readonly who: ClinicalWho;
  readonly branchId: string;
  readonly limitPct: string;
}
/**
 * The approval of the discounts of `draft` (criterion 8; A-06 12): none within the clinic's limit;
 * above it the one that stands covers a share up to its own, and a larger one needs
 * `billing.discount.above_limit` and a reason.
 */
export function approvalOf(
  { stored: { totalDiscounts }, unshared }: PricedDraft,
  { who, branchId, limitPct }: Approver,
  /** `reason` null: none was given; undefined: none can be, on offering. */
  {
    standing,
    reason,
  }: { standing: Approval | null; reason: Approval['reason'] | null | undefined },
): { approval: Approval | null; pct: string } {
  const share = discountShareOf(unshared, totalDiscounts);
  const pct = share.toString();
  if (!share.greaterThan(dec(limitPct))) return { approval: null, pct };
  if (standing && share.lessThanOrEqualTo(dec(standing.pct))) return { approval: standing, pct };
  const may = who.permissions.holdsIn(who.principal, 'billing.discount.above_limit', branchId);
  if (!may || reason === undefined) {
    const error = new ApiError(403, 'discount_limit');
    error.figures = { limitPct };
    throw error;
  }
  if (reason === null) throw invalid('body.discountReasonCode', 'reason_required');
  return { approval: { reason, by: who.scope.userId, pct }, pct };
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
  const draft: Draft = { phases, items, totalDiscounts, approval: null };
  const priced = pricedDraft(draft, kept ?? UNWRITTEN, facts);
  assertDiscounts(priced, at);
  const standing = kept?.draft?.approval ?? (kept && renewalOf(kept)?.approval) ?? null;
  const reason = asked.discountReasonCode;
  const { approval } = approvalOf(priced, approver, { standing, reason });
  return { ...draft, approval };
}
