// A deliberate sign-out from any page (slice A-01-07 checkpoint 4): ends the session, forgets the
// cache, tells the other tabs and goes to sign-in with «خرجت من حسابك», or with the notice that
// the server did not answer (the session may still be open there). A-05-13: the person's offline
// stores on this browser are deleted first, unless changes are pending in them.
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useCallback } from 'react';
import { closeStoresOf } from './offline/store.ts';
import { useShell } from './providers.tsx';
import { cachedSupport, type SessionState, sessionQueryKey, signOut } from './session.ts';

export function useSignOut(): () => Promise<void> {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useCallback(async () => {
    const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
    if (known?.kind === 'signed-in') await closeStoresOf(known.session.userId);
    // A support session's «خروج» ends its grant: the ended page, never sign-in (A-02-10).
    if (cachedSupport(queryClient)) {
      await signOut(shell, queryClient);
      await navigate({ to: '/support/ended', ignoreBlocker: true });
      return;
    }
    const ended = await signOut(shell, queryClient, 'signed_out');
    await navigate({
      to: '/sign-in',
      search: { reason: ended ? 'signed_out' : 'sign_out_failed' },
    });
  }, [shell, queryClient, navigate]);
}
