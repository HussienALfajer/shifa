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
  /** Its planned record is over: ended without it, or carried out by work that is not this treatment. */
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
  /** Of one that is impossible: its place was treated, by work of another plan or of none. */
  readonly doneBeside?: boolean;
  /** An invoice has it. */
  readonly charged?: object | null;
}

/** The other choices of one that was done are not taken, whoever recorded an answer. */
export function withChoicesMade<T extends StatedItem>(items: readonly T[]): T[] {
  const made = new Set(items.flatMap((i) => (i.state === 'done' ? (i.choice?.groupId ?? []) : [])));
  // On the same record as the one done, it reads as treated by other work.
  const isOpen = (i: T) =>
    i.state === 'offered' ||
    i.state === 'expired' ||
    (i.state === 'impossible' && i.doneBeside === true && !i.charged);
  return items.map((i) =>
    i.choice && made.has(i.choice.groupId) && isOpen(i) ? { ...i, state: 'declined' } : i,
  );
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
  // What an invoice has is agreed to still, until a member says what becomes of it.
  const gone = items.filter((i) => i.state === 'impossible');
  if (gone.some((i) => i.charged)) return 'accepted';
  if (has('done')) return 'completed';
  if (has('expired')) return 'expired';
  if (!has('declined') && gone.some((i) => i.doneBeside)) return 'completed';
  // Nothing is left of it: all was taken off, or can no longer be done.
  return has('declined') ? 'declined' : 'stopped';
}

/** What a plan holds of the chart. */
export interface Holding {
  /** By a member. One that only has nothing left holds what waits in its draft. */
  readonly stopped: boolean;
  readonly state: PlanState;
  readonly items: readonly { readonly state: ItemState; readonly recordIds: readonly string[] }[];
  /** What the draft would ask: the first one, or a change of what was offered. */
  readonly draft: readonly { readonly recordIds: readonly string[] }[];
}
export interface Held {
  readonly firm: ReadonlySet<string>;
  /** Of what was refused in a plan that still waits: kept until another plan takes it. */
  readonly loose: ReadonlySet<string>;
}
/** The planned records a plan keeps from the others now (criteria 5, 10). */
export function heldRecords({ stopped, state, items, draft }: Holding): Held {
  const of = (list: Holding['draft']) => new Set(list.flatMap(({ recordIds }) => recordIds));
  if (stopped) return { firm: of([]), loose: of([]) };
  const waits: readonly ItemState[] =
    state === 'offered'
      ? ['offered']
      : ['accepted', 'part'].includes(state)
        ? ['accepted', 'offered']
        : [];
  const refused = state === 'offered' ? items.filter((i) => i.state === 'declined') : [];
  return {
    firm: of([...items.filter((i) => waits.includes(i.state)), ...draft]),
    loose: of(refused),
  };
}
/**
 * What each plan of a chart holds beside the others, the newest plan first. A record refused in one
 * plan was free for another while something else was accepted there; when that is taken back, the
 * plan that took it keeps it.
 */
export function heldTogether(plans: readonly Held[]): Set<string>[] {
  return plans.map(({ firm, loose }, at) => {
    const free = [...loose].filter(
      (id) => !plans.some((o, i) => i !== at && (o.firm.has(id) || (i < at && o.loose.has(id)))),
    );
    return new Set([...firm, ...free]);
  });
}
