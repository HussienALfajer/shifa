// Where a treatment and its plan stand (spec B-02a criteria 10, 12, 15, 24). Computed from what was
// offered, answered, done and stopped, from the day, and from the chart; never stored.
export const ITEM_STATES = [
  'draft',
  'offered',
  'accepted',
  'declined',
  'expired',
  'done',
  'cancelled',
  'impossible',
] as const;
export type ItemState = (typeof ITEM_STATES)[number];

export const PLAN_STATES = [
  'draft',
  'offered',
  'accepted',
  'part',
  'declined',
  'expired',
  'completed',
  'stopped',
] as const;
export type PlanState = (typeof PLAN_STATES)[number];

/** `open`: not yet («يفكّر فيه»). */
export const ANSWERS = ['yes', 'no', 'open'] as const;
export type Answer = (typeof ANSWERS)[number];

/** What is known of a treatment that was offered. */
export interface OfferedItem {
  readonly answer: Answer;
  readonly doneOn: string | null;
  readonly cancelled: boolean;
  /** Its planned record ended otherwise than by being carried out. */
  readonly recordEnded: boolean;
}
/** What is known of its plan. */
export interface OfferedPlan {
  readonly stopped: boolean;
  /** The last day of the offer in force, itself included. */
  readonly validUntil: string;
  /** In the branch. */
  readonly today: string;
}

export const isOver = ({ validUntil, today }: Pick<OfferedPlan, 'validUntil' | 'today'>): boolean =>
  today > validUntil;

export function stateOfItem(item: OfferedItem, plan: OfferedPlan): ItemState {
  if (item.doneOn !== null) return 'done';
  if (item.cancelled || plan.stopped) return 'cancelled';
  if (item.answer === 'no') return 'declined';
  if (item.recordEnded) return 'impossible';
  if (item.answer === 'yes') return 'accepted';
  return isOver(plan) ? 'expired' : 'offered';
}

export interface StatedItem {
  readonly state: ItemState;
  readonly choice: { readonly groupId: string } | null;
}
const TAKEN: readonly ItemState[] = ['accepted', 'done'];
const NOT_TAKEN: readonly ItemState[] = ['declined', 'offered', 'expired'];

/** The first line of criterion 10's table that fits. `items`: what was offered, without a draft. */
export function stateOfPlan(
  items: readonly StatedItem[],
  { stopped, offered }: { readonly stopped: boolean; readonly offered: boolean },
): PlanState {
  if (stopped) return 'stopped';
  if (!offered) return 'draft';
  const has = (state: ItemState) => items.some((i) => i.state === state);
  if (has('accepted')) {
    // One of several choices is no refusal of the others.
    const chosen = new Set(
      items.flatMap((i) => (i.choice && TAKEN.includes(i.state) ? [i.choice.groupId] : [])),
    );
    const some = items.some(
      (i) => NOT_TAKEN.includes(i.state) && !(i.choice && chosen.has(i.choice.groupId)),
    );
    return some ? 'part' : 'accepted';
  }
  if (has('offered')) return 'offered';
  if (has('done')) return 'completed';
  if (has('expired')) return 'expired';
  // Nothing is left of it: all was taken off, or can no longer be done.
  return has('declined') ? 'declined' : 'stopped';
}

/** What a plan holds of the chart. */
export interface Holding {
  /** By a member. One that only has nothing left holds what waits in its draft. */
  readonly stopped: boolean;
  readonly state: PlanState;
  readonly items: readonly { readonly state: ItemState; readonly recordIds: readonly string[] }[];
  /** What is not offered yet: the first draft, or a change of what was offered. */
  readonly draft: readonly { readonly recordIds: readonly string[] }[];
}
/** The planned records no other plan may take now (criteria 5, 10). */
export function heldRecords({ stopped, state, items, draft }: Holding): Set<string> {
  if (stopped) return new Set();
  const held = (item: ItemState) =>
    state === 'offered'
      ? ['offered', 'declined'].includes(item)
      : ['accepted', 'part'].includes(state) && ['accepted', 'offered'].includes(item);
  return new Set(
    [...items.filter((i) => held(i.state)), ...draft].flatMap(({ recordIds }) => recordIds),
  );
}
