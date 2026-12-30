// Which plan a planned treatment is in, said on the list of its tooth (slice B-02-03; spec B-02a criterion 5),
// at which price and with which answer, or that an agreement charged it already (B-02-08; the drawings
// `today*`).
// It is the same read as «الخطط», asked once something is planned; without it the teeth say nothing of
// plans, and never that it failed.
import type { ToothHeld } from '@shifa/dental-chart';
import { heldRecords, heldTogether } from '@shifa/dental-plans';
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { useChargingText } from '../charging/words.ts';
import { RecordDenied } from '../chart/data.ts';
import type { TeethView } from '../teeth/teeth-view.ts';
import { type PlansOf, usePlansRead } from './data.ts';
import { nextOf, type Plan, type PlanItem } from './draft.ts';
import { usePlanWords } from './place.ts';

export interface InPlan {
  readonly plan: string;
  /** Null: only in what is not offered yet. */
  readonly item: PlanItem | null;
}
const NONE: ReadonlyMap<string, InPlan> = new Map();
const InPlansContext = createContext(NONE);

export function heldBy(plans: readonly Plan[]): ReadonlyMap<string, string> {
  const held = heldTogether(
    plans.map(({ state, items, offer, draftOf }) =>
      heldRecords({
        ...{ stopped: state === 'stopped', state, items },
        // What the patient refused stays out of the next offer: no plan holds its tooth.
        draft: (draftOf?.items ?? (offer === null ? items : [])).filter(
          (i) => i.state !== 'declined',
        ),
      }),
    ),
  );
  return new Map(
    plans.flatMap(({ name }, at) => [...(held[at] ?? [])].map((id) => [id, name] as const)),
  );
}

/** Each record with the plan that holds it; one that was done, with the plan it was done of. */
export function inPlans(plans: readonly Plan[]): ReadonlyMap<string, InPlan> {
  const held = heldBy(plans);
  const all = new Map<string, InPlan>();
  for (const plan of plans) {
    const items = [...(nextOf(plan)?.items ?? []), ...plan.items];
    for (const item of items) {
      for (const id of item.recordIds) {
        const isOffered = plan.items.some((i) => i.id === item.id);
        const isHere = held.get(id) === plan.name || (item.state === 'done' && !held.has(id));
        if (isHere) all.set(id, { plan: plan.name, item: isOffered ? item : null });
      }
    }
  }
  for (const [id, plan] of held) if (!all.has(id)) all.set(id, { plan, item: null });
  return all;
}

export function InPlans({
  of,
  enabled,
  view,
  children,
}: {
  of: PlansOf;
  /** The teeth are read, and the plans are this member's to read. */
  enabled: boolean;
  view: TeethView;
  children: ReactNode;
}) {
  const isPlanned =
    view.mouth?.records.some((r) => r.ended === null && r.values.status === 'planned') === true;
  const { data, error } = usePlansRead(of, enabled && isPlanned);
  const plans = error instanceof RecordDenied ? undefined : data?.plans;
  const held = useMemo(() => (plans === undefined ? NONE : inPlans(plans)), [plans]);
  return <InPlansContext value={held}>{children}</InPlansContext>;
}

const useOf = (recordId: string) => useContext(InPlansContext).get(recordId);
/** The treatment of a plan a record is of; null: of none that was offered. */
export const useItemOf = (recordId: string): PlanItem | null => useOf(recordId)?.item ?? null;

/** «في «…» بسعر 108 دولار، قبله المريض»; null: in no plan. */
export function useInPlan(recordId: string): string | null {
  const of = useOf(recordId);
  const { text, money } = usePlanWords();
  const charging = useChargingText();
  if (of === undefined) return null;
  const { plan, item } = of;
  const name = text('teethInPlan', { plan });
  if (item === null) return name;
  if (item.charged?.by === 'agreement') return charging('inPlanAgreed', { plan });
  const isAccepted = item.state === 'accepted' || (item.state === 'done' && !item.unaccepted);
  if (!isAccepted && item.state !== 'offered') return name;
  const priced = item.net === undefined ? '' : 'Priced';
  const amount = item.net === undefined ? '' : money(item.net);
  return charging(`${isAccepted ? 'inPlanAccepted' : 'inPlanOffered'}${priced}`, { plan, amount });
}

/** «أُنجز دون قبول مسجّل» (spec B-02b criterion 5): the plan was read before the work, or after it. */
export function useIsUnaccepted({ id, values }: Pick<ToothHeld, 'id' | 'values'>): boolean {
  const item = useOf(id)?.item ?? null;
  if (item === null || values.status !== 'done_here') return false;
  return item.unaccepted || item.state === 'offered' || item.state === 'expired';
}
