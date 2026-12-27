// The page drawn again for another branch (slice A-13-04; spec A-13 criterion 10): taken off the screen
// before the caches of the old branch go, and mounted afresh once the address is the new one. So no
// dialog, filter or answer of the old branch is carried over, but for what a page says it may keep.
import { Outlet } from '@tanstack/react-router';
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { isSwitchingHere, onSwitchingHere } from './unsaved.ts';

let state = { epoch: 0, held: false };
const listeners = new Set<() => void>();
const carried = new Map<string, unknown>();

function set(next: typeof state) {
  state = next;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Takes the page off the screen while `move` settles the address, then mounts it afresh. */
export async function rebuildPage(stays: boolean, move: () => Promise<unknown>): Promise<void> {
  const epoch = state.epoch + 1;
  set({ epoch, held: true });
  try {
    await move();
  } finally {
    // A later change of branch holds the page now: it lets it go itself.
    if (state.epoch === epoch) {
      if (!stays) carried.clear();
      set({ epoch, held: false });
    }
  }
}

/**
 * The router's page, as the root draws it. While this tab's switch is under way the page takes no press
 * and no word: whoever is here was asked before it was sent, and what is typed now would be lost.
 */
export function BranchOutlet() {
  const { epoch, held } = useSyncExternalStore(subscribe, () => state);
  const switching = useSyncExternalStore(onSwitchingHere, isSwitchingHere);
  const page = useRef<HTMLDivElement>(null);
  const pressed = useRef<Element | null>(null);
  const sentOn = useRef<number | null>(null);
  useLayoutEffect(() => {
    const box = page.current;
    if (!switching) sentOn.current = null;
    if (!switching || box === null) return undefined;
    sentOn.current ??= epoch;
    // Drawn for the new branch already, by another read of the session, before the switch is answered.
    if (sentOn.current !== epoch) return undefined;
    pressed.current = box.contains(document.activeElement) ? document.activeElement : null;
    box.inert = true;
    return () => {
      box.inert = false;
      // Refused: the page is as it was, and the focus where it was.
      const last = pressed.current;
      if (last instanceof HTMLElement && last.isConnected && nothingFocused()) last.focus();
    };
  }, [switching, epoch]);
  return (
    <div ref={page} className="contents">
      {held ? null : (
        <Fragment key={epoch}>
          <Outlet />
        </Fragment>
      )}
    </div>
  );
}

const nothingFocused = (): boolean =>
  document.activeElement === null || document.activeElement === document.body;

/**
 * State that names nothing of the branch (a day, a view) and so outlives a change of it on the same
 * page. In memory only; it goes with the page. Never a name, a doctor, a room or a search term.
 */
export function useKeptOverBranch<T>(name: string, initial: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() =>
    carried.has(name) ? (carried.get(name) as T) : initial,
  );
  useEffect(() => {
    carried.set(name, value);
  }, [name, value]);
  useEffect(() => {
    const { epoch } = state;
    return () => {
      if (state.epoch === epoch) carried.delete(name);
    };
  }, [name]);
  return [value, setValue];
}
