// Delays this device recorded without a network (slice A-09-06; spec A-09 "Offline"): once they are sent,
// the board offers to tell the patients, who were not asked about. Ids and minutes alone, for this tab: a
// reload keeps them.
import { useSyncExternalStore } from 'react';

const KEY = 'shifa.untold-delays';
const listeners = new Set<() => void>();
/** Where the tab's storage is closed. */
let memory = '';

function read(): string {
  try {
    return sessionStorage.getItem(KEY) ?? '';
  } catch {
    return memory;
  }
}

function change(alter: (ids: Set<string>) => void): void {
  const before = read();
  const ids = new Set(before.split(' ').filter((id) => id !== ''));
  alter(ids);
  const after = [...ids].join(' ');
  if (after === before) return;
  memory = after;
  try {
    sessionStorage.setItem(KEY, after);
  } catch {
    // Kept in memory.
  }
  for (const listener of listeners) listener();
}

const idOf = (tenantId: string, queueId: string) => `${tenantId}/${queueId}/`;
const without = (ids: Set<string>, id: string) => {
  for (const held of ids) if (held.startsWith(id)) ids.delete(held);
};

export const untoldDelays = {
  add: (tenantId: string, queueId: string, minutes: number) => {
    const id = idOf(tenantId, queueId);
    change((ids) => {
      without(ids, id);
      ids.add(`${id}${String(minutes)}`);
    });
  },
  remove: (tenantId: string, queueId: string) => {
    change((ids) => {
      without(ids, idOf(tenantId, queueId));
    });
  },
};

/** Whether the delay of `minutes` is one of them: another one recorded since is not. */
export function useUntoldDelay(tenantId: string, queueId: string, minutes: number | null): boolean {
  const ids = useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, read);
  return ids.split(' ').includes(`${idOf(tenantId, queueId)}${String(minutes)}`);
}
