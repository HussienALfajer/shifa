// What a change of a plan sends (slice B-02-03; spec B-02a criteria 4, 6–8, 10, 11): the whole of what is
// not settled yet, in the server's own shape, made from the plan as it was read and one change. Apart
// from React, and without a price: the server works out what comes of it.
import type { Schemas } from '@shifa/api-client-ts';
import { groupsIn, PLAN_LIMITS } from '@shifa/dental-plans';

export type Plan = Schemas['DentalPlan'];
export type PlanItem = Schemas['PlanItem'];
export type PlanDraft = Schemas['PlanDraft'];
export type DeskPlan = Schemas['DeskPlan'];
export type DeskItem = Schemas['DeskItem'];
/** A treatment as the dentist reads it, or as reception does: without its record and its price list. */
export type AnyItem = PlanItem | DeskItem;
export const isFull = (item: AnyItem): item is PlanItem => 'recordIds' in item;
/** On an invoice and not done: it leaves the plan only by a reduction. */
export const waitsCharged = ({ charged, state }: AnyItem): boolean =>
  Boolean(charged) && state !== 'done' && state !== 'cancelled';
export type ItemInput = Schemas['PlanItemInput'];
export type Discount = Schemas['DiscountInput'];
export type Reason = Schemas['DiscountReasonCode'];
export type Currency = Schemas['BillingCurrency'];
export type Edit = Pick<
  Schemas['SavePlanRequest'],
  'name' | 'phases' | 'items' | 'totalDiscounts' | 'discountReasonCode'
>;

const isTaken = ({ state }: PlanItem) => state === 'accepted' || state === 'done';
/** The groups of choices of which the patient took one. */
const settledIn = ({ items }: Plan) =>
  new Set(items.filter(isTaken).flatMap((i) => i.choice?.groupId ?? []));

/** What is not offered yet, or would be offered anew; else the offer itself. */
export const nextOf = (plan: Plan): PlanDraft | null => plan.draftOf ?? plan.renewal;

/**
 * Another way for its place may be gone from the teeth, and leaves the change with it: alone it is no
 * choice, and one of those left is recommended. One that was offered stands as it was offered.
 */
function leftChoice(item: PlanItem, items: readonly PlanItem[], plan: Plan): PlanItem['choice'] {
  const { choice } = item;
  if (choice === null) return null;
  const { groupId } = choice;
  const isIn = (i: PlanItem) => i.choice?.groupId === groupId;
  if (plan.offer !== null && plan.items.some(isIn)) return choice;
  const group = items.filter(isIn);
  if (group.length === 1) return null;
  if (group.some((i) => i.choice?.recommended)) return choice;
  return { groupId, recommended: item === group[0] };
}
/** What the teeth no longer allow, and still waits in what would be offered: it can only leave it. */
export const isStuck = (plan: Plan, { id, state }: PlanItem): boolean =>
  state === 'impossible' &&
  (nextOf(plan)?.items ?? (plan.offer === null ? plan.items : [])).some((i) => i.id === id);

/** The plan as it would be sent with nothing changed. */
export function editOf(plan: Plan): Edit {
  const from = nextOf(plan);
  const settled = settledIn(plan);
  const refused = new Set(plan.items.filter((i) => i.state === 'declined').map((i) => i.id));
  const items = (from ?? plan).items.filter(
    ({ state, choice }) =>
      (state === 'draft' || state === 'offered' || state === 'declined' || state === 'expired') &&
      !settled.has(choice?.groupId ?? ''),
  );
  // A discount on the total was shared over what was offered: only one of a draft stands by itself.
  const own = plan.draftOf ?? (plan.offer === null ? plan : null);
  return {
    name: plan.name,
    phases: from
      ? from.phases.map(({ name, was }) => ({ name, was }))
      : plan.phases.map(({ name }, at) => ({ name, was: plan.offer === null ? null : at })),
    items: items.map((item) => ({
      ...{ id: item.id, serviceId: item.serviceId, recordIds: item.recordIds, phase: item.phase },
      choice: leftChoice(item, items, plan),
      ...(item.recordIds.length === 0 ? { count: item.count } : {}),
      discount: item.discount ? { kind: item.discount.kind, value: item.discount.value } : null,
      ...(item.state === 'draft' && refused.has(item.id) ? { again: true } : {}),
    })),
    totalDiscounts: own?.totalDiscounts ?? [],
    discountReasonCode: own?.discountReasonCode ?? null,
  };
}

const withItem = (edit: Edit, id: string, change: (item: ItemInput) => ItemInput): Edit => ({
  ...edit,
  items: edit.items.map((i) => (i.id === id ? change(i) : i)),
});
const itemIn = ({ items }: Edit, id: string) => items.find((i) => i.id === id);
/** It, and the other choices of its place. */
const groupIn = (edit: Edit, id: string): ItemInput[] => {
  const item = itemIn(edit, id);
  if (!item) return [];
  return item.choice === null
    ? [item]
    : edit.items.filter((i) => i.choice?.groupId === item.choice?.groupId);
};

/** `reason`: of a discount above the clinic's limit; the server drops one that is not needed. */
export const discounted = (
  edit: Edit,
  id: string,
  discount: Discount | null,
  reason: Reason | null,
): Edit => ({
  ...withItem(edit, id, (i) => ({ ...i, discount })),
  discountReasonCode: reason ?? edit.discountReasonCode,
});
export const totalDiscounted = (
  edit: Edit,
  currency: Currency,
  discount: Discount | null,
  reason: Reason | null,
): Edit => ({
  ...edit,
  totalDiscounts: [
    ...edit.totalDiscounts.filter((d) => d.currency !== currency),
    ...(discount === null ? [] : [{ currency, ...discount }]),
  ],
  discountReasonCode: reason ?? edit.discountReasonCode,
});

/** Something the patient took, or that was done, keeps the phase it was offered in. */
const isKept = (plan: Plan | undefined, was: number | null) =>
  was !== null && plan?.items.some((i) => i.phase === was && isTaken(i)) === true;

/** Without the phases that hold nothing. */
export function tidy(edit: Edit, plan: Plan | undefined): Edit {
  const full = edit.phases.map(
    ({ was }, at) => isKept(plan, was) || edit.items.some((i) => i.phase === at),
  );
  if (full.every(Boolean)) return edit;
  if (!full.includes(true)) return { ...edit, phases: edit.phases.slice(0, 1) };
  const before = (at: number) => full.slice(0, at).filter(Boolean).length;
  return {
    ...edit,
    phases: edit.phases.filter((_, at) => full[at]),
    items: edit.items.map((i) => ({ ...i, phase: before(i.phase) })),
  };
}

export function canMove(edit: Edit, id: string, by: 1 | -1, plan?: Plan): boolean {
  const item = itemIn(edit, id);
  if (!item) return false;
  if (by === -1) return item.phase > 0;
  if (item.phase < edit.phases.length - 1) return true;
  const group = groupIn(edit, id);
  const others = edit.items.some((i) => i.phase === item.phase && !group.includes(i));
  return (
    (others || isKept(plan, edit.phases[item.phase]?.was ?? null)) &&
    edit.phases.length < PLAN_LIMITS.phases
  );
}
/** One phase on or back, with the other choices of its place. */
export function moved(edit: Edit, id: string, by: 1 | -1, plan: Plan): Edit {
  const group = groupIn(edit, id);
  const to = (group[0]?.phase ?? 0) + by;
  if (to < 0 || to >= PLAN_LIMITS.phases) return edit;
  const phases =
    to < edit.phases.length ? edit.phases : [...edit.phases, { name: null, was: null }];
  const items = edit.items.map((i) => (group.includes(i) ? { ...i, phase: to } : i));
  return tidy({ ...edit, phases, items }, plan);
}

export function removed(edit: Edit, id: string, plan: Plan): Edit {
  const left = groupIn(edit, id).filter((i) => i.id !== id);
  const groupId = left[0]?.choice?.groupId;
  // Its price was given as one of several: alone it still stands as it was offered.
  const wasOffered = plan.offer !== null && plan.items.some((i) => i.choice?.groupId === groupId);
  const led = left.some((i) => i.choice?.recommended === true);
  const items = edit.items.flatMap((i) => {
    if (i.id === id) return [];
    if (groupId === undefined || i.choice?.groupId !== groupId) return [i];
    if (left.length === 1 && !wasOffered) return [{ ...i, choice: null }];
    return [led ? i : { ...i, choice: { groupId, recommended: i === left[0] } }];
  });
  return tidy({ ...edit, items }, plan);
}

/** The ways for one place as they are read: what the dentist recommends stands first. */
export const leadFirst = <T extends Pick<PlanItem, 'choice'>>(group: readonly T[]): T[] =>
  group.toSorted((a, b) => Number(b.choice?.recommended) - Number(a.choice?.recommended));

/** «الخيار المقترح». */
export function led(edit: Edit, id: string): Edit {
  const groupId = itemIn(edit, id)?.choice?.groupId;
  if (groupId === undefined) return edit;
  return {
    ...edit,
    items: edit.items.map((i) =>
      i.choice?.groupId === groupId ? { ...i, choice: { groupId, recommended: i.id === id } } : i,
    ),
  };
}

/** Asked once more, with the other choices of its place: the patient chooses again. */
export function again(edit: Edit, id: string): Edit {
  const group = groupIn(edit, id);
  return {
    ...edit,
    items: edit.items.map((i) => (group.includes(i) ? { ...i, again: true } : i)),
  };
}

/** In the last phase. */
export const added = (edit: Edit, item: ItemInput): Edit => ({
  ...edit,
  items: [...edit.items, { ...item, phase: edit.phases.length - 1 }],
});

/** Another way for the place of `id`. */
export function beside(edit: Edit, id: string, item: ItemInput): Edit {
  const one = itemIn(edit, id);
  if (!one) return edit;
  const choice = one.choice ?? { groupId: crypto.randomUUID(), recommended: true };
  const last = groupIn(edit, id).at(-1);
  return {
    ...edit,
    items: edit.items.flatMap((i) => {
      const kept = i === one ? { ...i, choice } : i;
      if (i !== last) return [kept];
      const { groupId } = choice;
      return [kept, { ...item, phase: one.phase, choice: { groupId, recommended: false } }];
    }),
  };
}
/** How many ways stand for the place of `id`. */
export const waysOf = (edit: Edit, id: string): number => groupIn(edit, id).length;

/** `ids` become ways for one place, the first of them recommended. */
export function paired(edit: Edit, ids: readonly string[]): Edit {
  const groupId = crypto.randomUUID();
  const phase = itemIn(edit, ids[0] ?? '')?.phase ?? 0;
  return {
    ...edit,
    items: edit.items.map((i) =>
      ids.includes(i.id) ? { ...i, phase, choice: { groupId, recommended: i.id === ids[0] } } : i,
    ),
  };
}

/** What the page shows of a plan: phases, each with its treatments, those of one place together. */
export interface ShownPhase<T extends AnyItem = AnyItem> {
  readonly name: string | null;
  readonly at: number;
  readonly groups: readonly (readonly T[])[];
}
export interface Shown {
  readonly phases: readonly ShownPhase<PlanItem>[];
  readonly items: readonly PlanItem[];
}
/** `items` under the phases that hold any. */
export const inPhases = <T extends AnyItem>(
  phases: readonly { readonly name: string | null }[],
  items: readonly T[],
): ShownPhase<T>[] =>
  phases.flatMap(({ name }, at) => {
    const groups = groupsIn(items, at);
    return groups.length === 0 ? [] : [{ name, at, groups }];
  });
/**
 * `draft`: with the change that is not offered yet: what is settled stays where its phase went, and
 * what would be asked stands as it would be offered.
 */
export function shownOf(plan: Plan, draft: PlanDraft | null): Shown {
  const phases = draft?.phases ?? plan.phases;
  const items = draft
    ? [
        ...plan.items
          .filter((i) => !draft.items.some((d) => d.id === i.id) && !isDropped(i))
          .map((i) => ({ ...i, phase: placeIn(draft, i.phase) })),
        ...draft.items,
      ]
    : plan.items;
  return { items, phases: inPhases(phases, items) };
}
/** Left out of the change: the patient has not taken it, so it goes with the next offer. */
const isDropped = ({ state }: PlanItem) => state === 'offered' || state === 'expired';
/** Where a phase of the offer stands in the draft; one that left is said by the nearest before it. */
function placeIn({ phases }: PlanDraft, was: number): number {
  for (let at = was; at >= 0; at -= 1) {
    const now = phases.findIndex((p) => p.was === at);
    if (now !== -1) return now;
  }
  return 0;
}
