// Tier 1 of the waiting-room screen (spec A-05 criterion 18; contract row "Tier 1"; slice
// A-05-12): the reception opens `/tv?local=<branch>` as a second window on its own PC. The
// reception builds the screen from its own day (`GET /queue/today`, or offline the device store,
// A-05-16) with numbers and labels only (the doctor's name by the branch's label setting), and posts it on the branch's BroadcastChannel; the window
// says hello on opening and every 10 s, draws what it receives, and needs no network, so it keeps
// working offline. The reception counts the window open while its hellos keep coming (the screens
// strip's «مغلقة», G12) and can send «اختبار» (I9).
//
// Reception side: `<LocalScreenHost branchId screen={screenFromToday(today, place)} />` where the
// board holds today's answer; `openLocalScreen(branchId)`; `useLocalScreenOpen(branchId)`;
// `postLocalScreenTest(branchId)`.
import type {
  QueueCard,
  QueueToday,
  ScreenCall,
  ScreenColumn,
  ScreenState,
} from '@shifa/contracts';
import { useEffect, useRef, useState } from 'react';
import { isScreenState, TV_RULES } from './tv/tv-model.ts';

export const localChannelName = (branchId: string) => `shifa-tv:${branchId}`;

type Message = { type: 'hello' } | { type: 'state'; screen: ScreenState } | { type: 'test' };

function parse(data: unknown): Message | null {
  if (typeof data !== 'object' || data === null) return null;
  const type = (data as { type?: unknown }).type;
  if (type === 'hello' || type === 'test') return { type };
  if (type === 'state') {
    const screen = (data as { screen?: unknown }).screen;
    return isScreenState(screen) ? { type, screen } : null;
  }
  return null;
}

function channel(branchId: string): BroadcastChannel | null {
  return typeof BroadcastChannel === 'undefined'
    ? null
    : new BroadcastChannel(localChannelName(branchId));
}

/** The place shown on the screen's top line (the board knows the clinic and branch names). */
export interface ScreenPlace {
  clinicName: string;
  branchName: string;
}

const labelOf = (card: QueueCard) => card.room?.name ?? card.doctor.name;

/**
 * A column as the paired screens draw it (A-05-06): the room, else the doctor; the doctor's name
 * under the room only when the branch's label is `doctor_and_room` (A-05-16; the setting's
 * default when an older answer lacks it).
 */
function columnOf(card: QueueCard, named: boolean): ScreenColumn {
  return {
    label: labelOf(card),
    doctorName: named && card.room ? card.doctor.name : null,
    state: card.state,
    startsAt: card.state === 'before' ? card.occurrence.start : null,
    nowNumber: card.inRoom?.ticketNumber ?? null,
    next: card.waiting
      .flatMap((e) => (e.ticketNumber === null ? [] : [e.ticketNumber]))
      .slice(0, 3),
    delayMinutes: card.delay ? (card.delay.started ? 0 : (card.delay.minutes ?? 0)) : null,
    waitingCount: card.counts.waiting,
  };
}

/**
 * The screen of a branch's day as the reception holds it: a column per doctor (the room's name,
 * else the doctor's), each doctor's last call newest first (by the call's own id), and the
 * soonest start when nobody is working. Nothing of a patient leaves this function. `now` is the
 * server's: the answer's `now` plus the time since it was received (`receivedAt`, this browser's
 * `Date.now()` then; the query's `dataUpdatedAt`), so a reception PC whose clock is off neither
 * hides fresh calls nor flashes old ones (the 60 s rule, criterion 17).
 */
export function screenFromToday(
  today: QueueToday,
  place: ScreenPlace,
  receivedAt: number = Date.now(),
): ScreenState {
  const named = (today.ticketLabel as QueueToday['ticketLabel'] | undefined) !== 'room';
  const columns = today.cards.map((card) => columnOf(card, named));
  const lastCalls: ScreenCall[] = today.cards
    .flatMap((card) =>
      card.lastCall
        ? [
            {
              callId: card.lastCall.callId,
              ticketNumber: card.lastCall.number,
              label: labelOf(card),
              at: card.lastCall.at,
              recall: false,
              phraseKey: card.lastCall.phraseKey,
              undone: false,
              reported: false,
            },
          ]
        : [],
    )
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 5);
  const working = columns.some((c) => c.state === 'live' || c.nowNumber !== null);
  const starts = working
    ? []
    : today.cards
        .flatMap((card) => [
          ...(card.state === 'before' ? [{ at: card.occurrence.start, card }] : []),
          ...(card.nextOccurrence ? [{ at: card.nextOccurrence.start, card }] : []),
        ])
        .filter((s) => Date.parse(s.at) >= Date.parse(today.now))
        .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const first = starts[0];
  return {
    clinicName: place.clinicName,
    branchName: place.branchName,
    timeZone: today.timeZone,
    now: new Date(Date.parse(today.now) + Math.max(0, Date.now() - receivedAt)).toISOString(),
    columns,
    lastCalls,
    nextShift: first ? { startsAt: first.at, label: labelOf(first.card) } : null,
    voice: (today.voice as QueueToday['voice'] | undefined)?.window ?? null,
  };
}

/** The reception side: posts `screen` now, on every change, and to each window that says hello. */
export function LocalScreenHost({
  branchId,
  screen,
}: {
  branchId: string;
  screen: ScreenState | null;
}) {
  const latest = useRef(screen);
  latest.current = screen;
  const [bus, setBus] = useState<BroadcastChannel | null>(null);

  useEffect(() => {
    const opened = channel(branchId);
    if (!opened) return undefined;
    opened.onmessage = (event: MessageEvent) => {
      const message = parse(event.data);
      if (message?.type === 'hello' && latest.current) {
        opened.postMessage({ type: 'state', screen: latest.current });
      }
    };
    setBus(opened);
    return () => {
      opened.close();
      setBus(null);
    };
  }, [branchId]);

  useEffect(() => {
    if (bus && screen) bus.postMessage({ type: 'state', screen });
  }, [bus, screen]);
  return null;
}

/** «اختبار الشاشة» on the reception's own window (I9). */
export function postLocalScreenTest(branchId: string): void {
  const bus = channel(branchId);
  bus?.postMessage({ type: 'test' });
  bus?.close();
}

/** Opens (or brings back) the branch's screen window. */
export function openLocalScreen(branchId: string): void {
  window.open(`/tv?local=${branchId}`, `shifa-tv-${branchId}`, 'popup');
}

/** Whether the branch's screen window said hello within `staleMs` (25 s by default). */
export function useLocalScreenOpen(branchId: string, staleMs = TV_RULES.helloMs * 2.5): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const bus = channel(branchId);
    if (!bus) return undefined;
    let last = 0;
    bus.onmessage = (event: MessageEvent) => {
      if (parse(event.data)?.type === 'hello') {
        last = Date.now();
        setOpen(true);
      }
    };
    const timer = setInterval(
      () => {
        setOpen(last > 0 && Date.now() - last <= staleMs);
      },
      Math.max(50, staleMs / 2),
    );
    return () => {
      clearInterval(timer);
      bus.close();
    };
  }, [branchId, staleMs]);
  return open;
}

/** The window side: says hello, keeps the last screen received, shows «اختبار» for 3 s. */
export function useLocalScreen(branchId: string): { screen: ScreenState | null; test: boolean } {
  const [screen, setScreen] = useState<ScreenState | null>(null);
  const [test, setTest] = useState(false);
  useEffect(() => {
    const bus = channel(branchId);
    if (!bus) return undefined;
    let testTimer: ReturnType<typeof setTimeout> | undefined;
    bus.onmessage = (event: MessageEvent) => {
      const message = parse(event.data);
      if (message?.type === 'state') setScreen(message.screen);
      else if (message?.type === 'test') {
        setTest(true);
        clearTimeout(testTimer);
        testTimer = setTimeout(() => {
          setTest(false);
        }, TV_RULES.testMs);
      }
    };
    const hello = () => {
      bus.postMessage({ type: 'hello' });
    };
    hello();
    const timer = setInterval(hello, TV_RULES.helloMs);
    return () => {
      clearInterval(timer);
      clearTimeout(testTimer);
      bus.close();
    };
  }, [branchId]);
  return { screen, test };
}
