// «الحسابات» from the reception device (slice A-06-13; spec A-06 criterion 27; OD-225): inside the
// reception desk (`queue/desk.tsx`), a member whose store holds today's billing works from it
// while the device is offline or while commands wait in the outbox (they stay behind the queued
// ones, as A-05's writes do). The reads then answer from the device (`onDevice`), never the
// server; the writes queue their offline command (`queueBilling`) with what the device worked out,
// so the screens show it at once (`local-billing.ts`). Outside the desk nothing changes.
import type { UseQueryResult } from '@tanstack/react-query';
import type { BillingView } from '../offline/billing-store.ts';
import type { LocalBilling } from '../offline/local-billing.ts';
import { enqueue, type OfflineCommand } from '../offline/store.ts';
import { type OfflineValue, useOffline } from '../offline/use-offline.tsx';

export interface DeviceBilling {
  /** The screens work from the device now: offline, or behind queued commands. */
  active: boolean;
  /** The device's billing (the store with the outbox on top), or null without it. */
  local: LocalBilling | null;
  offline: OfflineValue;
}

export function useDeviceBilling(): DeviceBilling {
  const offline = useOffline();
  const local = offline.enabled ? offline.billing : null;
  const active = local !== null && (!offline.online || offline.outbox.length > 0);
  return { active, local, offline };
}

/** A read answered by the device: the query's own result with the device's value. */
export function onDevice<T>(query: UseQueryResult<T>, value: T | undefined): UseQueryResult<T> {
  if (value === undefined) return query;
  return {
    ...query,
    data: value,
    error: null,
    status: 'success',
    isSuccess: true,
    isError: false,
    isPending: false,
    isLoading: false,
    isLoadingError: false,
    isRefetchError: false,
    isFetching: false,
  };
}

export interface BillingCommand {
  /** The online write's id when it got no answer (the server answers `replayed`), else new. */
  commandId?: string;
  /** With `commandId`: the online write's device time. */
  deviceTime?: string;
  type: Extract<OfflineCommand['type'], 'issue_invoice' | 'pay' | 'deposit' | 'refund'>;
  payload: OfflineCommand['payload'];
}

/** Puts a billing command in the outbox with what the device worked out, then reads the store. */
export async function queueBilling(
  offline: OfflineValue,
  command: BillingCommand,
  number: string,
  view: BillingView,
): Promise<string> {
  const db = offline.db;
  if (!db) throw new Error('no device store');
  const commandId = command.commandId ?? crypto.randomUUID();
  await enqueue(
    db,
    {
      commandId,
      type: command.type,
      payload: command.payload,
      deviceTime: command.deviceTime ?? new Date().toISOString(),
    },
    { number, billing: view },
  );
  await offline.refresh();
  return commandId;
}
