// The device went to a patient, or is back (slice B-02-10; spec B-02c criterion 6): the server says which,
// here and in the other tabs of this browser.
import type { QueryClient } from '@tanstack/react-query';
import type { ShellClient } from '../../client.ts';
import { isWithPatient } from '../../guard.ts';
import { type SessionState, sessionQueryKey } from '../../session.ts';
import { onOtherTabHanded } from '../../tabs.ts';
import { askWhoHolds } from './lock.ts';

export function followHanding(shell: ShellClient, queryClient: QueryClient): () => void {
  const known = () => queryClient.getQueryData<SessionState>(sessionQueryKey);
  let isAsking = false;
  // A request answered 423 came from a tab that did not know yet.
  const offHeld = shell.onWithPatient(() => {
    const state = known();
    if (isAsking || state?.kind !== 'signed-in' || isWithPatient(state.session)) return;
    // Every request of the page is answered so: one question is enough.
    isAsking = true;
    void askWhoHolds(shell, queryClient).finally(() => {
      isAsking = false;
    });
  });
  const offHanded = onOtherTabHanded(() => {
    if (known()?.kind === 'signed-in') void askWhoHolds(shell, queryClient);
  });
  return () => {
    offHeld();
    offHanded();
  };
}
