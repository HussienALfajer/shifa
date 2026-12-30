// The device went to a patient, or is back (slice B-02-10; spec B-02c criterion 6): the server says which,
// here and in the other tabs of this browser. That it went is believed at once, from a 423 or from the mark
// of the tab that handed it over, for the network may go before the server is asked; that it is back, only
// from the server.
import type { QueryClient } from '@tanstack/react-query';
import type { ShellClient } from '../../client.ts';
import { type SessionState, sessionQueryKey } from '../../session.ts';
import { onOtherTabHanded } from '../../tabs.ts';
import { isMarkedHeld, isMarkOfHeld } from './held-mark.ts';
import { askWhoHolds, closeHere, openHere } from './lock.ts';

export function followHanding(shell: ShellClient, queryClient: QueryClient): () => void {
  let isAsking = false;
  const closeAndAsk = async () => {
    // Every request of the page is answered so, and every sign comes several times: once is enough.
    if (isAsking) return;
    isAsking = true;
    try {
      await closeHere(queryClient);
      await askWhoHolds(shell, queryClient);
    } finally {
      isAsking = false;
    }
  };
  /** True: this tab still showed what is with a patient. */
  const closeIfMarked = (): boolean => {
    const open = openHere(queryClient);
    if (open === null || !isMarkedHeld(open.sessionId)) return false;
    void closeAndAsk();
    return true;
  };
  // A request answered 423 came from a tab that did not know yet.
  const offHeld = shell.onWithPatient(() => {
    if (openHere(queryClient) !== null) void closeAndAsk();
  });
  const offHanded = onOtherTabHanded(() => {
    if (closeIfMarked()) return;
    const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
    if (known?.kind === 'signed-in') void askWhoHolds(shell, queryClient);
  });
  const onStorage = (event: StorageEvent) => {
    if (isMarkOfHeld(event)) closeIfMarked();
  };
  // A tab the browser had put to sleep hears nothing until it is brought to the front.
  const onShown = () => {
    closeIfMarked();
  };
  globalThis.addEventListener('storage', onStorage);
  globalThis.addEventListener('pageshow', onShown);
  globalThis.addEventListener('focus', onShown);
  document.addEventListener('visibilitychange', onShown);
  return () => {
    offHeld();
    offHanded();
    globalThis.removeEventListener('storage', onStorage);
    globalThis.removeEventListener('pageshow', onShown);
    globalThis.removeEventListener('focus', onShown);
    document.removeEventListener('visibilitychange', onShown);
  };
}
