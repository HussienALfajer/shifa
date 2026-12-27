// What the open page holds and nothing has kept yet (slice A-13-04; spec A-13 criterion 12): every page
// with a question at leaving says so here too, for a change of branch is no navigation that the router's
// blockers see. Asked before the switch is sent.
import { useEffect, useRef } from 'react';

export interface Unsaved {
  /** Something typed is not saved now. */
  unsaved: () => boolean;
  /** Saves it, or keeps it on this device; false when it would be lost. Left out: nothing saves itself. */
  settle?: () => Promise<boolean>;
  /** A draft of the branch's record, for the words on the home page. */
  draft?: boolean;
  /** Kept with the clinic's device, which a change of clinic settles by itself (A-07-16). */
  onDevice?: boolean;
}

const held = new Set<Unsaved>();

/** Tells what the page holds, as long as it is open. */
export function useUnsaved(now: Unsaved): void {
  const latest = useRef(now);
  latest.current = now;
  useEffect(() => {
    const entry: Unsaved = {
      unsaved: () => latest.current.unsaved(),
      settle: async () => (await latest.current.settle?.()) ?? false,
      get draft() {
        return latest.current.draft === true;
      },
      get onDevice() {
        return latest.current.onDevice === true;
      },
    };
    held.add(entry);
    return () => {
      held.delete(entry);
    };
  }, []);
}

export const holdsUnsaved = (): boolean => [...held].some((entry) => entry.unsaved());

/** A draft is open here, and all of it is kept. */
export const holdsSavedDraft = (): boolean =>
  [...held].some((entry) => entry.draft === true) && !holdsUnsaved();

/** Saves what can be saved; true when leaving now would lose something, so the person is asked. */
export async function wouldLose({ clinic }: { clinic: boolean }): Promise<boolean> {
  for (const entry of [...held]) {
    if (clinic && entry.onDevice === true) continue;
    if (entry.unsaved() && !(await entry.settle?.())) return true;
  }
  return false;
}

let agreed = 0;
const watchers = new Set<() => void>();

function count(by: 1 | -1): void {
  agreed += by;
  for (const watcher of watchers) watcher();
}

/** This tab sends a switch: whoever is here was asked. Returns what ends it. */
export function switchingHere(): () => void {
  count(1);
  let over = false;
  return () => {
    if (over) return;
    over = true;
    count(-1);
  };
}

export const isSwitchingHere = (): boolean => agreed > 0;

export function onSwitchingHere(watcher: () => void): () => void {
  watchers.add(watcher);
  return () => {
    watchers.delete(watcher);
  };
}
