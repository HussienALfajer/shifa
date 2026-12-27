// The router's part of a change of branch (slice A-13-04; spec A-13 criteria 10 to 12): what is dropped,
// and where the person is afterwards.
import type { QueryClient } from '@tanstack/react-query';
import type { AnyRouter } from '@tanstack/react-router';
import { dropPlaceFilters } from '../reporting/filters.ts';
import type { SessionState, SessionView } from '../session.ts';
import { afterBranchChange } from './clinic-routes.ts';
import { setBranchNotice } from './notice.tsx';
import { takeOnward } from './onward.ts';
import { rebuildPage } from './rebuild.tsx';
import { holdsSavedDraft, holdsUnsaved, isSwitchingHere } from './unsaved.ts';

export type SignedIn = Extract<SessionState, { kind: 'signed-in' }>;

/** The same person and session in the same clinic, in another branch of it. */
export function onlyBranchChanged(
  previous: SessionState | undefined,
  next: SignedIn,
): previous is SignedIn {
  if (previous?.kind !== 'signed-in') return false;
  const a = previous.session;
  const b = next.session;
  return (
    a.userId === b.userId &&
    a.sessionId === b.sessionId &&
    a.tenantId !== null &&
    a.tenantId === b.tenantId &&
    a.support === null &&
    b.support === null
  );
}

/**
 * The person's own answers (their name, their clinics) and the device they work on, which is bound to the
 * session (OD-180): dropped with it, never with a branch, or «لاحقًا» would be asked again at each change.
 */
const ofNoBranch = (key: readonly unknown[], userId: string): boolean =>
  (key[0] === 'me' && key[1] === userId) ||
  (key[0] === 'clinic' && key[2] === 'device' && key[3] === userId);

/**
 * Only the branch changed: the same page, drawn afresh for the new one, or home when the page is a record
 * of the old branch or is not open in the new one.
 */
export function changeBranch({
  router,
  queryClient,
  keepHash,
  previous,
  session,
}: {
  router: AnyRouter;
  queryClient: QueryClient;
  /** The session's own query. */
  keepHash: string;
  previous: SignedIn;
  session: SessionView;
}): void {
  const { pathname, search } = router.latestLocation as {
    pathname: string;
    search: Record<string, unknown>;
  };
  const at = router.getMatchedRoutes(pathname)[2]?.id as string | undefined;
  const next = afterBranchChange(at, search, session);
  // Another tab changed it: what is typed here for the old branch is never saved in the new one.
  const typedHere = !isSwitchingHere() && holdsUnsaved();
  const saved = holdsSavedDraft();
  const stays = next.to === 'stay' && !typedHere;
  const why = next.to === 'home' ? next.why : null;
  const onward = takeOnward(session.branchId ?? null);
  void rebuildPage(stays && onward === null, () => {
    const { userId } = session;
    queryClient.removeQueries({
      predicate: ({ queryHash, queryKey }) =>
        queryHash !== keepHash && !ofNoBranch(queryKey, userId),
    });
    dropPlaceFilters({ tenantId: session.tenantId ?? '', userId, support: false });
    const branchId = previous.session.branchId ?? null;
    setBranchNotice(why?.kind === 'left' ? { ...why, branchId, saved } : why);
    if (onward !== null && !typedHere) return onward.go(router);
    return stays
      ? router.navigate({
          to: '.',
          search: next.search,
          replace: true,
          ignoreBlocker: true,
        } as never)
      : router.navigate({ to: '/', ignoreBlocker: true });
  });
}

/** The notice is said on the home page, and gone with it. */
export const endNoticeAway = (router: AnyRouter): (() => void) =>
  router.subscribe('onResolved', ({ toLocation }) => {
    if (toLocation.pathname !== '/') setBranchNotice(null);
  });
