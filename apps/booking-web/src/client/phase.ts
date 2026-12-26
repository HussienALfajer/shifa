'use client';
// How a held time stands on the clock (slice A-11a-05): held, its last minute, over.
import type { Hold } from '@shifa/contracts';
import { useEffect, useState } from 'react';
import { deviceTime } from './call.ts';

export const isLive = (hold: Hold | null): hold is Hold =>
  hold?.state === 'held' && deviceTime(hold.until) > Date.now();

export type Phase = 'held' | 'soon' | 'ended';

/** How a hold stands on the clock; null without one. */
export function usePhase(until: string | undefined): Phase | null {
  const [phase, setPhase] = useState<{ until: string; phase: Phase } | null>(null);
  useEffect(() => {
    if (until === undefined) return;
    const read = () => {
      const left = deviceTime(until) - Date.now();
      const next = left <= 0 ? 'ended' : left < 60_000 ? 'soon' : 'held';
      setPhase((old) =>
        old?.until === until && old.phase === next ? old : { until, phase: next },
      );
    };
    read();
    const timer = setInterval(read, 1000);
    document.addEventListener('visibilitychange', read);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', read);
    };
  }, [until]);
  return until !== undefined && phase?.until === until ? phase.phase : null;
}
