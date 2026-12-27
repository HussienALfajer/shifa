// «أنت الآن في …» (A-01-08, improvement c): said by the tab that switched, and by every other tab
// that leaves the previous clinic because of it, so nobody wonders why their page moved.
import { useToast } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { type MyClinic, useMyClinics } from '../account/data.ts';
import { exportsOnly } from '../chooser/chooser-cards.tsx';
import { useShell } from '../providers.tsx';
import { type SessionView, useSession } from '../session.ts';
import { onOtherTabSwitch } from '../tabs.ts';
import { useText } from '../text.ts';

/**
 * The branch a session in `c` works in, in words: none for a solo clinic (PLT-03), whose sessions
 * still carry its one branch's id (review finding 2); «كل الفروع» for a tenant-wide role with none
 * chosen; the one branch a person holds when the server chose it for them.
 */
export function useBranchName(): (c: MyClinic, id: string | null) => string {
  const text = useText();
  return (c, id) => {
    if (c.solo) return '';
    if (id !== null) return c.branches.find((b) => b.id === id)?.name ?? '';
    if (c.tenantWide) return text('switcherAllBranches');
    return c.branches.length === 1 ? (c.branches[0]?.name ?? '') : '';
  };
}

/** Shows the toast that names the clinic, and its branch when there is one to name. */
export function useNowIn(): (
  to: MyClinic,
  branchId: string | null,
  /** Only the branch changed: it is what is said. */
  sameClinic?: boolean,
) => void {
  const text = useText();
  const toast = useToast();
  const branchName = useBranchName();
  return (to, branchId, sameClinic = false) => {
    const branch = exportsOnly(to) ? '' : branchName(to, branchId);
    toast.show({
      type: 'success',
      ...(sameClinic && branch !== ''
        ? { title: text('switcherNowIn', { clinic: branch }) }
        : {
            title: text('switcherNowIn', { clinic: to.name }),
            ...(branch === '' ? {} : { description: branch }),
          }),
    });
  };
}

const placeOf = (s: SessionView) => `${s.userId}|${s.tenantId ?? ''}|${s.branchId ?? ''}`;

/** How long after another tab's word a change of clinic here still comes from it. */
const HEARD_MS = 15_000;

/** The toast in a tab that heard another one's switch, once the server put this one there too. */
export function HeardSwitch() {
  const { shell } = useShell();
  const state = useSession(shell);
  const session = state?.kind === 'signed-in' ? state.session : undefined;
  const nowIn = useNowIn();
  const [from, setFrom] = useState<string | null>(null);
  const here = useRef<string | null>(null);
  here.current = session ? placeOf(session) : null;
  useEffect(
    () =>
      onOtherTabSwitch(() => {
        setFrom(here.current);
      }),
    [],
  );
  useEffect(() => {
    if (from === null) return undefined;
    const timer = setTimeout(() => {
      setFrom(null);
    }, HEARD_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [from]);
  const moved = from !== null && session !== undefined && placeOf(session) !== from;
  const { data } = useMyClinics(moved ? session : undefined);
  const to = moved ? data?.clinics.find((c) => c.tenantId === session.tenantId) : undefined;
  useEffect(() => {
    if (to === undefined || session === undefined) return;
    setFrom(null);
    nowIn(to, session.branchId ?? null, from?.split('|')[1] === session.tenantId);
  });
  return null;
}
