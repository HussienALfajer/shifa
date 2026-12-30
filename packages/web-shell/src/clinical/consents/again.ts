// When the consents of an open patient are read again (slice B-02-10; the B-02 screen contract's rows of the
// consents): nothing tells live that one was signed or taken back on another device, and each read is
// audited, so only when their list comes to the front again, when what is planned there changed, or when
// the window was away for long.
import { useEffect, useRef } from 'react';
import type { PatientPlans } from '../plans/data.ts';

const AWAY_MS = 60_000;

/** What of the plans decides which consents are needed. */
export const plannedIn = (plans: PatientPlans | undefined): string | null =>
  plans === undefined
    ? null
    : [
        ...plans.plans.flatMap((p) => p.items.map((i) => `${i.id}:${i.state}`)),
        ...plans.plans.flatMap((p) => (p.draftOf?.items ?? []).map((i) => i.id)),
        ...plans.free.flatMap((f) => f.recordIds),
      ].join();

export function useConsentsAgain({
  active,
  planned,
  isRead,
  reread,
}: {
  /** Their list is in front. */
  active: boolean;
  /** `plannedIn`. */
  planned: string | null;
  /** They were read once. */
  isRead: boolean;
  reread: () => Promise<unknown>;
}): void {
  const now = useRef({ isRead, reread });
  useEffect(() => {
    now.current = { isRead, reread };
  }, [isRead, reread]);
  const again = useRef(() => {
    if (now.current.isRead) void now.current.reread();
  });

  const wasActive = useRef(active);
  useEffect(() => {
    if (active && !wasActive.current) again.current();
    wasActive.current = active;
  }, [active]);

  const last = useRef<string | null>(null);
  useEffect(() => {
    if (planned === null || planned === last.current) return;
    if (last.current !== null && active) again.current();
    last.current = planned;
  }, [planned, active]);

  const away = useRef<number | null>(null);
  useEffect(() => {
    if (!active) return undefined;
    const turn = () => {
      if (document.visibilityState === 'hidden') away.current = Date.now();
      else if (away.current !== null) {
        const isLong = Date.now() - away.current > AWAY_MS;
        away.current = null;
        if (isLong) again.current();
      }
    };
    document.addEventListener('visibilitychange', turn);
    return () => {
      document.removeEventListener('visibilitychange', turn);
    };
  }, [active]);
}
