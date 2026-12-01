// The branch the appointment screens work in (slice A-04-07): the session's active branch, or, for
// a tenant-wide role signed in for all branches (`branchId: null`), the first branch the person
// holds (GET /me/clinics). Booking, «مواعيد تحتاج نقلاً» and the calendar are per branch.
import { useActiveClinic, useSignedIn } from '../account/data.ts';

export function useWorkingBranch(): string | null {
  const session = useSignedIn();
  const clinic = useActiveClinic(session);
  return session?.branchId ?? clinic?.branches[0]?.id ?? null;
}
