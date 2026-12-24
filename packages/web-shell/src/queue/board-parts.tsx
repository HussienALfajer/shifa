// The board's small parts (slice A-05-11; split out in A-05-13): the loading cards, the clock
// moved on from the server's answer, the screens strip's own signal, the day's summary line, and
// a patient's name on a card.
import { Skeleton, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useQueueSignals } from '../realtime/index.ts';
import { type QueueCard, type TodayRead, todayKey } from './data.ts';
import { useQueueText } from './text.ts';

const TICK_MS = 30_000;

export function Loading() {
  const text = useQueueText();
  return (
    <div data-testid="queue-loading" className="grid gap-4 md:grid-cols-2">
      {[0, 1].map((card) => (
        <SkeletonGroup
          key={card}
          label={text('loading')}
          className="rounded-surface border border-border-default bg-bg-surface p-4"
        >
          <Skeleton shape="circle" className="size-10" />
          <SkeletonText lines={8} />
        </SkeletonGroup>
      ))}
    </div>
  );
}

/** The server's clock moved on by the time since the answer, ticking every 30 s. */
export function useClock(read: TodayRead | undefined): number {
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setTick((t) => t + 1);
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return read ? Date.parse(read.day.now) + (Date.now() - read.receivedAt) : Date.now();
}

/**
 * What changes without a queue signal: the strip's screens (added, paired, renamed, revoked, heard
 * or silent, the branch muted), and what a screen did with a call (A-10-03).
 */
export function useScreensSignal(tenantId: string, branchId: string) {
  const queryClient = useQueryClient();
  useQueueSignals((signal) => {
    if (signal.kind === 'screens' || signal.kind === 'call_result') {
      void queryClient.invalidateQueries({ queryKey: todayKey(tenantId, branchId) });
    }
  });
}

export function nameIn(card: QueueCard, id: string): string {
  return (
    [...card.notArrived, ...card.exits, ...card.waiting].find((e) => e.appointmentId === id)
      ?.patient.displayName ?? ''
  );
}

export function Summary({ day }: { day: TodayRead['day'] }) {
  const text = useQueueText();
  const s = day.summary;
  return (
    <p data-testid="queue-summary" className="m-0 flex flex-wrap gap-x-3 text-data text-text-muted">
      <span>
        {text('summaryCounts', {
          waiting: s.waiting,
          inRoom: s.inRoom,
          done: s.done,
          noShow: s.noShow,
        })}
      </span>
      <span aria-hidden="true">·</span>
      <span>
        {s.avgWaitMinutes === null
          ? text('summaryAvgNone')
          : text('summaryAvg', { minutes: s.avgWaitMinutes })}
      </span>
    </p>
  );
}
