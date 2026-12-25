// The follow-up a doctor means, kept in the visit whether or not it is booked (slice A-09-06; spec
// A-09 criteria 9, 39), so that reception finds who was never booked. The last pick wins: while one is
// on its way the next waits for it. The answer goes into the visit shown; the visit is not read
// again, because each read of it is audited.
import type { FollowUpInterval } from '@shifa/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { type Visit, visitKey } from '../data.ts';

/** `null` keeps nothing. */
export type FollowUpPick = { interval: FollowUpInterval; date: string } | null;

export function useFollowUpPlan(tenantId: string, visitId: string) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const [state, setState] = useState<'idle' | 'saving' | 'failed'>('idle');
  const next = useRef<{ pick: FollowUpPick; commandId: string } | null>(null);
  const running = useRef(false);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  async function run() {
    if (running.current) return;
    running.current = true;
    setState('saving');
    let failed = false;
    while (next.current !== null) {
      const asked: { pick: FollowUpPick; commandId: string } = next.current;
      const { pick, commandId } = asked;
      failed = false;
      try {
        const { data } = await shell.api.PUT('/clinical/visits/{id}/follow-up', {
          params: { path: { id: visitId } },
          body: {
            commandId,
            interval: pick?.interval ?? null,
            ...(pick?.interval === 'other' ? { date: pick.date } : {}),
          },
        });
        if (data) {
          queryClient.setQueryData<Visit>(visitKey(tenantId, visitId), (visit) =>
            visit ? { ...visit, plannedFollowUp: data.plannedFollowUp } : visit,
          );
        } else failed = true;
      } catch {
        failed = true;
      }
      // A newer pick replaced this one; else it is done, or stays for «أعد المحاولة».
      if (next.current === asked) {
        if (!failed) next.current = null;
        break;
      }
    }
    running.current = false;
    if (here.current) setState(failed ? 'failed' : 'idle');
  }

  return {
    state,
    keep: (pick: FollowUpPick) => {
      next.current = { pick, commandId: crypto.randomUUID() };
      void run();
    },
    retry: () => void run(),
  };
}
