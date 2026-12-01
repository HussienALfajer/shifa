// The branch the appointment screens work in (slice A-04-07): the session's active branch; for a
// tenant-wide role signed in for all branches (`branchId: null`), the first branch the person
// holds (GET /me/clinics); in a support session, which has neither, the clinic's first active
// branch (GET /branches, a read the session may make). Booking, «مواعيد تحتاج نقلاً» and the
// calendar are per branch.
import { useQuery } from '@tanstack/react-query';
import { useActiveClinic, useSignedIn } from '../account/data.ts';
import { isSupport } from '../guard.ts';
import { useShell } from '../providers.tsx';
import { appointmentsKey, QUIET } from './data.ts';

export function useWorkingBranch(): string | null {
  const session = useSignedIn();
  const { shell } = useShell();
  const clinic = useActiveClinic(session);
  const support = isSupport(session) && (session?.branchId ?? null) === null;
  const branches = useQuery({
    queryKey: [...appointmentsKey(session?.tenantId ?? ''), 'support-branch'],
    queryFn: async () => {
      const { data } = await shell.api.GET('/branches');
      if (!data) throw new Error('GET /branches failed');
      return data.active[0]?.id ?? null;
    },
    enabled: support,
    staleTime: Number.POSITIVE_INFINITY,
    ...QUIET,
  });
  return session?.branchId ?? clinic?.branches[0]?.id ?? branches.data ?? null;
}
