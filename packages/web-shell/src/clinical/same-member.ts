// An answer that comes after a sign-out, or in another member's session, is nobody's here (slice
// A-08-08): a patient's paper never opens the printer's window over the sign-in page.
import { useQueryClient } from '@tanstack/react-query';
import { type SessionState, sessionQueryKey } from '../session.ts';

/** Called when something is asked; what it gives says whether the same member is still here. */
export function useSameMember(): () => () => boolean {
  const queryClient = useQueryClient();
  const who = () => {
    const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
    if (known?.kind !== 'signed-in') return null;
    return `${known.session.tenantId ?? ''}:${known.session.userId}`;
  };
  return () => {
    const asked = who();
    return () => asked !== null && who() === asked;
  };
}
