// «الموافقات» under the plans of a visit or of the chart (slice B-02-10), read again as `again.ts` says.
import { type PlansOf, usePlansRead } from '../plans/data.ts';
import { plannedIn, useConsentsAgain } from './again.ts';
import { ConsentsCard } from './card.tsx';
import { useConsentsHere } from './consents.tsx';

export function PlansConsents({
  of,
  active,
  flush,
}: {
  of: PlansOf;
  /** The plans are the tab in front. */
  active: boolean;
  /** What waits on the teeth goes first: a treatment that was just planned needs one too. */
  flush?: (() => Promise<unknown>) | undefined;
}) {
  const place = useConsentsHere();
  // Only what the plans' own page read: never asked for from here.
  const plans = usePlansRead(of, false).data;
  useConsentsAgain({
    active,
    planned: plannedIn(plans),
    isRead: place?.read.data !== undefined,
    reread: async () => {
      await flush?.();
      await place?.refetch();
    },
  });
  return place === null ? null : <ConsentsCard place={place} />;
}
