// The stop of what is charged (slice B-02-08; spec B-02b criteria 17–21): the server works out what the
// chosen treatments would change, and the act sends back the versions it was worked from, so a payment
// that came between is seen before anything is confirmed.
import type { Schemas } from '@shifa/api-client-ts';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { settleInvoices } from '../../billing/account-data.ts';
import { useWrite } from '../../patient-app/use-write.ts';
import { useShell } from '../../providers.tsx';
import { ONCE } from '../chart/data.ts';
import { clinicalResult } from '../data.ts';
import type { Said } from '../plans/said.tsx';
import type { MoneyPage } from './plan-money.tsx';
import { chargingRefused, type NotDone } from './refused.ts';
import { type StopPreview, wasPaid } from './stop.ts';

export type Stopped = Schemas['PlanStoppedCharged'];
export type ExcessAs = Schemas['ExcessAs'];

class NotShown extends Error {
  constructor(readonly result: NotDone) {
    super('a stop could not be previewed');
  }
}
/** Ticks follow one another: the amounts are asked for once they rest. */
const REST_MS = 250;
function useRested<T>(value: T): T {
  const [rested, setRested] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setRested(value);
    }, REST_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [value]);
  return rested;
}

/** `itemIds`: those that leave; empty: the whole plan. Null: none is chosen. */
export function useStop(of: MoneyPage, itemIds: readonly string[] | null) {
  const { plan, tenantId, text, words, onChanged } = of;
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const writing = useWrite();
  const [round, setRound] = useState(0);
  const [clash, setClash] = useState<{ readonly isPayment: boolean } | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const asked = itemIds === null ? null : itemIds.toSorted().join(',');
  const rested = useRested(asked);

  const preview = async (ids: string): Promise<StopPreview> => {
    const result = await clinicalResult(() =>
      shell.api.POST('/billing/plans/{id}/stop/preview', {
        params: { path: { id: plan.id } },
        body: { itemIds: ids === '' ? [] : ids.split(',') },
      }),
    );
    if (result.kind !== 'ok') throw new NotShown(result);
    return result.value;
  };
  const read = useQuery({
    queryKey: ['clinic', tenantId, 'plan-stop', plan.id, rested, round],
    queryFn: () => preview(rested ?? ''),
    enabled: rested !== null,
    placeholderData: keepPreviousData,
    ...ONCE,
  });
  const isCurrent = asked === rested && !read.isPlaceholderData && !read.isFetching;

  const stop = async (reason: string, excessAs: ExcessAs | null): Promise<Stopped | null> => {
    const { data } = read;
    if (data === undefined || itemIds === null) return null;
    const { versions } = data;
    setSaid(null);
    const ids = [...itemIds];
    const result = await writing.send(
      'stop',
      [plan.id, versions, ids, reason, excessAs],
      (commandId) =>
        shell.api.POST('/billing/plans/{id}/stop', {
          params: { path: { id: plan.id } },
          body: { commandId, versions, itemIds: ids, reason, excessAs },
        }),
    );
    if (result.kind === 'ok') {
      settleInvoices(queryClient, tenantId, []);
      return result.value;
    }
    if (result.kind === 'refused' && result.code === 'stale') {
      // What changed is only named: the amounts on the page change when they ask for the new ones.
      const now = await preview(ids.join(',')).catch(() => null);
      setClash({ isPayment: now !== null && wasPaid(data, now) });
      return null;
    }
    setSaid(chargingRefused(text, words, result));
    return null;
  };

  return {
    preview: rested === null ? undefined : read.data,
    /** The amounts are of what is chosen now. */
    isCurrent: asked !== null && isCurrent && read.data !== undefined && !read.isError,
    refusal:
      read.isError && read.error instanceof NotShown
        ? chargingRefused(text, words, read.error.result)
        : null,
    retry: () => {
      setRound(round + 1);
    },
    clash,
    said,
    clearSaid: () => {
      setSaid(null);
    },
    isBusy: writing.busy !== null,
    stop,
    /** «اعرض المبالغ الجديدة»: the plan and its amounts as they are now. */
    showNew: async () => {
      await onChanged();
      settleInvoices(queryClient, tenantId, []);
      setRound(round + 1);
      setClash(null);
    },
  };
}
