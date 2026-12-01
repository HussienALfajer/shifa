// CallFlash «النداء» (A-05-01), as the owner approved the sheet on 2026-12-01 ("Shifa Screens ·
// Clinic web", page "Proposals", A05SheetTv): a called number fills the waiting-room display for
// 8 s, on the brand colour inside a gold frame: «الرقم», the number (448 px on 1080p), «← العيادة 3»,
// and the calls queued behind it («بعده: 7 ← العيادة 1 · 4 ← العيادة 2»). An alert, so a screen
// reader says it at once. The frame breathes twice; never under reduced motion.
//
// Each call has an id and is shown once: the same id again (a reconnect replaying the last call)
// is reported done at once and never shown. The screen holds the queue of calls and drops those
// older than 60 s; this component shows one and says when it is done. It covers its positioned
// parent (the screen).
import { useEffect, useRef, useState } from 'react';
import { cn } from '../lib/cn.ts';
import { toWesternDigits } from '../lib/digits.ts';
import { TvDark } from '../lib/tv-dark.tsx';
import { useDirection } from '../providers/direction-provider.tsx';

export interface TvCall {
  id: string;
  number: string | number;
  /** Where to go («العيادة 3»). */
  to: string;
}

export interface CallFlashProps {
  /** The call to show; null shows nothing. */
  call: TvCall | null;
  /** The calls waiting behind it, named at the bottom. */
  queued?: readonly Omit<TvCall, 'id'>[] | undefined;
  /** How long it stays, in milliseconds (default 8000). */
  duration?: number | undefined;
  /** Runs with the call's id when it is done (or was already shown). */
  onDone?: ((id: string) => void) | undefined;
  className?: string | undefined;
}

const WORDS = {
  // The arrow points the way the eye reads: to the room's name.
  rtl: { number: 'الرقم', arrow: '←', then: 'بعده' },
  ltr: { number: 'Number', arrow: '→', then: 'Then' },
} as const;

export function CallFlash({
  call,
  queued = [],
  duration = 8000,
  onDone,
  className,
}: CallFlashProps) {
  const words = WORDS[useDirection()];
  const seen = useRef(new Set<string>());
  const done = useRef(onDone);
  done.current = onDone;
  const [shownId, setShownId] = useState<string | null>(null);
  // The call on screen, kept across renders: a new object of the same call (the screen
  // re-rendering) must not restart or end it.
  const showing = useRef<string | null>(null);

  // The timer belongs to the call on screen: it restarts only when that call changes, and its
  // own cleanup (an unmount, React's StrictMode check) never leaves a call without one.
  useEffect(() => {
    if (shownId === null) return undefined;
    const id = shownId;
    const timer = window.setTimeout(() => {
      showing.current = null;
      setShownId(null);
      done.current?.(id);
    }, duration);
    return () => {
      window.clearTimeout(timer);
    };
  }, [shownId, duration]);

  useEffect(() => {
    if (call === null) return;
    const id = call.id;
    if (seen.current.has(id)) {
      // Already shown (a replay): reported at once, never shown twice.
      if (showing.current !== id) done.current?.(id);
      return;
    }
    seen.current.add(id);
    // A newer call replaces the one on screen; that one is done.
    const before = showing.current;
    if (before !== null) done.current?.(before);
    showing.current = id;
    setShownId(id);
  }, [call]);

  if (shownId === null || shownId !== call?.id) return null;
  const line = (c: Omit<TvCall, 'id'>) =>
    `${toWesternDigits(String(c.number))} ${words.arrow} ${c.to}`;
  return (
    <TvDark>
      <div
        data-slot="call-flash"
        role="alert"
        className={cn(
          'tv absolute inset-0 z-10 flex flex-col items-center justify-center tv-gap-4 bg-brand-primary font-ui text-brand-on-primary tv-frame-4',
          'animate-call-pulse motion-reduce:animate-none',
          className,
        )}
      >
        <span className="tv-text-16 font-semibold">{words.number}</span>
        <span data-slot="call-number" className="tv-text-112 leading-none font-bold tabular-nums">
          {toWesternDigits(String(call.number))}
        </span>
        <span className="tv-text-30 font-bold">
          {words.arrow} {call.to}
        </span>
        {queued.length > 0 && (
          <span className="absolute tv-bottom-8 tv-text-10">
            {words.then}: {queued.map(line).join(' · ')}
          </span>
        )}
      </div>
    </TvDark>
  );
}
