// What the page's own realtime connection hears, for the frame around it (slice A-09-06): the menu's
// count and the bell stand outside every page's `RealtimeProvider`, and a page has one connection,
// not two. Each provider that connects joins the bus and passes its events on; the frame opens a
// connection of its own only while no page has one.
import { useSyncExternalStore } from 'react';
import type { RealtimeEvent } from './provider.tsx';

/** A page's connection on the bus. */
export interface BusMember {
  live: boolean;
}

const members = new Set<BusMember>();
const listeners = new Set<(event: RealtimeEvent) => void>();
const watchers = new Set<() => void>();

const changed = () => {
  for (const watch of watchers) watch();
};

/** Joins the bus; the answer says how the connection stands, and leaves. */
export function joinBus(): { setLive: (live: boolean) => void; leave: () => void } {
  const member: BusMember = { live: false };
  members.add(member);
  changed();
  return {
    setLive: (live) => {
      member.live = live;
      changed();
    },
    leave: () => {
      members.delete(member);
      changed();
    },
  };
}

export function emitToBus(event: RealtimeEvent): void {
  for (const listener of listeners) listener(event);
}

export function listenToBus(listener: (event: RealtimeEvent) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const watch = (watcher: () => void) => {
  watchers.add(watcher);
  return () => {
    watchers.delete(watcher);
  };
};

const stateOf = (): 'none' | 'waiting' | 'live' => {
  if (members.size === 0) return 'none';
  return [...members].some((m) => m.live) ? 'live' : 'waiting';
};

/** Whether the page has a connection of its own, and whether it is up. */
export const usePageRealtime = () => useSyncExternalStore(watch, stateOf);
