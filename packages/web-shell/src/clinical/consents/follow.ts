// The device went to a patient, or is back (slice B-02-10; spec B-02c criterion 6): the server says which,
// here and in the other tabs of this browser. That it went is believed at once, from a 423 or from the mark
// of the tab that handed it over, for the network may go before the server is asked; that it is back, only
// from the server.
import type { QueryClient } from '@tanstack/react-query';
import type { ShellClient } from '../../client.ts';
import { isSupport } from '../../guard.ts';
import { type SessionState, sessionQueryKey } from '../../session.ts';
import { onOtherTabHanded } from '../../tabs.ts';
import { heldMark, noteHeld, onMayBeHeld } from './held-mark.ts';
import { askWhoHolds, closeHere, openHere } from './lock.ts';

export function followHanding(shell: ShellClient, queryClient: QueryClient): () => void {
  let isClosing = false;
  const closeAndAsk = async () => {
    // Every request of the page is answered so, and every sign comes several times: once is enough.
    if (isClosing) return;
    isClosing = true;
    try {
      await closeHere(queryClient);
    } finally {
      isClosing = false;
    }
    await askWhoHolds(shell, queryClient);
  };
  /** True: this tab still showed the clinic of a device that is with a patient. */
  const closeIfMarked = (): boolean => {
    const open = openHere(queryClient);
    // A support session is not the one a dentist hands over.
    if (open === null || isSupport(open) || heldMark() === null) return false;
    void closeAndAsk();
    return true;
  };
  // A request answered 423 came from a tab that did not know yet: nor may the others.
  const offHeld = shell.onWithPatient(() => {
    const open = openHere(queryClient);
    if (open === null) return;
    noteHeld(open.sessionId);
    void closeAndAsk();
  });
  const offHanded = onOtherTabHanded(() => {
    if (closeIfMarked()) return;
    const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
    if (known?.kind === 'signed-in') void askWhoHolds(shell, queryClient);
  });
  const offMark = onMayBeHeld(closeIfMarked);
  return () => {
    offHeld();
    offHanded();
    offMark();
  };
}
