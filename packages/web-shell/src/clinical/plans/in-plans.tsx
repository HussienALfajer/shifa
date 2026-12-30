// Which plan a planned treatment is in, said on the list of its tooth (slice B-02-03; spec B-02a criterion 5).
// It is the same read as «الخطط», asked once something is planned; without it the teeth say nothing of
// plans, and never that it failed.
import { heldRecords, heldTogether } from '@shifa/dental-plans';
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { RecordDenied } from '../chart/data.ts';
import type { TeethView } from '../teeth/teeth-view.ts';
import { type PlansOf, usePlansRead } from './data.ts';
import type { Plan } from './draft.ts';
import { usePlansText } from './words.ts';

const NONE: ReadonlyMap<string, string> = new Map();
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
  const held = useMemo(() => (plans === undefined ? NONE : heldBy(plans)), [plans]);
  return <InPlansContext value={held}>{children}</InPlansContext>;
}

/** «في خطة «…»»; null: in none. */
export function useInPlan(recordId: string): string | null {
  const plan = useContext(InPlansContext).get(recordId);
  const text = usePlansText();
  return plan === undefined ? null : text('teethInPlan', { plan });
}
