// Tier 1 of the waiting-room screen (spec A-05 criterion 18; contract row "Tier 1"; slice
// A-05-12): the reception opens `/tv?local=<branch>` as a second window on its own PC. The
// reception builds the screen from its own day (`GET /queue/today`, or offline the device store,
// A-05-16) with numbers and labels only (the doctor's name by the branch's label setting), and
// posts it on the branch's BroadcastChannel (`local-channel.ts`); the window says hello on opening
// and every 10 s, draws what it receives, and needs no network, so it keeps working offline. The
// reception counts the window open while its hellos keep coming (the screens strip's «مغلقة», G12)
// and can send «اختبار» (I9). A-10-04: the window speaks. It gets what it may play from here, and
// what it did with the calls goes to the server from here (`queue/window-voice.ts`).
//
// Reception side: `<LocalScreenHost branchId screen={screenFromToday(today, place)} />` where the
// board holds today's answer; `openLocalScreen(branchId)`; `useLocalScreenOpen(branchId)`;
// `postLocalScreenTest(branchId)`. The window's side is `tv/local-window.ts`.
import type {
  PlayList,
  QueueCard,
  QueueToday,
  ScreenCall,
  ScreenColumn,
  ScreenState,
} from '@shifa/contracts';
import { useEffect, useRef, useState } from 'react';
import { LocalBus, type WindowReport } from './local-channel.ts';
import { TV_RULES } from './tv/tv-model.ts';

export { localChannelName } from './local-channel.ts';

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

/** A card's last call as a screen reads it. */
function callOf(card: QueueCard): ScreenCall | null {
  const last = card.lastCall;
  if (!last) return null;
  const { inRoom } = card;
  return {
    callId: last.callId,
    ticketNumber: last.number,
    label: labelOf(card),
    at: last.at,
    recall: inRoom !== null && inRoom.ticketNumber === last.number && inRoom.recallCount > 0,
    phraseKey: last.phraseKey,
    undone: false,
    // The window (no id of a screen) already answered for it.
    reported: last.confirm?.results.some((r) => r.screenId === null) ?? false,
  };
}

/** A call and the version of its card when it was read. */
interface HeldCall {
  call: ScreenCall;
  version: number;
}

const newestFirst = (a: ScreenCall, b: ScreenCall) => Date.parse(b.at) - Date.parse(a.at);

/**
 * The calls of the last minute, as a paired screen reads them from the server: the day the
 * reception holds has only each doctor's last call, so two pressed in a row would lose the first,
 * and one taken back would still be said. A call is taken as undone only by a newer version of its
 * card: just after the outbox was sent the day last read does not know the calls made offline.
 */
export class CallMemory {
  #calls = new Map<string, HeldCall[]>();

  /** The calls of `cards` now, with those before them still under a minute old. Same in, same out. */
  read(cards: readonly QueueCard[], now: number): ScreenCall[] {
    const next = new Map<string, HeldCall[]>();
    for (const card of cards) {
      const last = callOf(card);
      const { version } = card;
      const before = (this.#calls.get(card.queueId) ?? [])
        .filter(({ call }) => call.callId !== last?.callId)
        .filter(({ call }) => now - Date.parse(call.at) <= TV_RULES.callMaxAgeMs)
        // The doctor's last call is an older one, or none: the newer were taken back.
        .map((held) => {
          const newer = last === null || Date.parse(held.call.at) > Date.parse(last.at);
          return newer && version > held.version
            ? { ...held, call: { ...held.call, undone: true } }
            : held;
        });
      next.set(card.queueId, last ? [{ call: last, version }, ...before] : before);
    }
    this.#calls = next;
    return [...next.values()]
      .flat()
      .map(({ call }) => call)
      .sort(newestFirst);
  }
}

export interface ScreenOptions {
  /** The calls of the last minute; without it only each doctor's last one is known. */
  memory?: CallMemory;
  /**
   * The calls made on this device and not yet sent (their command's id): they carry this device's
   * clock, and are moved to the server's, which the screen counts a call's age by.
   */
  unsent?: ReadonlySet<string>;
  /** Without internet the window speaks, whatever its switch says (criterion 31). */
  offline?: boolean;
}

/**
 * The screen of a branch's day as the reception holds it: a column per doctor (the room's name,
 * else the doctor's), the calls newest first (by the call's own id), and the soonest start when
 * nobody is working. Nothing of a patient leaves this function. `now` is the server's: the
 * answer's `now` plus the time since it was received (`receivedAt`, this browser's `Date.now()`
 * then; the query's `dataUpdatedAt`), so a reception PC whose clock is off neither hides fresh
 * calls nor flashes old ones (the 60 s rule, criterion 17).
 */
export function screenFromToday(
  today: QueueToday,
  place: ScreenPlace,
  receivedAt: number = Date.now(),
  { memory, unsent, offline = false }: ScreenOptions = {},
): ScreenState {
  const named = (today.ticketLabel as QueueToday['ticketLabel'] | undefined) !== 'room';
  const offset = Date.parse(today.now) - receivedAt;
  const now = Date.parse(today.now) + Math.max(0, Date.now() - receivedAt);
  const cards = today.cards.map((card) =>
    card.lastCall && unsent?.has(card.lastCall.callId)
      ? {
          ...card,
          lastCall: {
            ...card.lastCall,
            at: new Date(Date.parse(card.lastCall.at) + offset).toISOString(),
          },
        }
      : card,
  );
  const columns = cards.map((card) => columnOf(card, named));
  const lastCalls = (memory ?? new CallMemory()).read(cards, now);
  const working = columns.some((c) => c.state === 'live' || c.nowNumber !== null);
  const starts = working
    ? []
    : cards
        .flatMap((card) => [
          ...(card.state === 'before' ? [{ at: card.occurrence.start, card }] : []),
          ...(card.nextOccurrence ? [{ at: card.nextOccurrence.start, card }] : []),
        ])
        .filter((s) => Date.parse(s.at) >= Date.parse(today.now))
        .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const first = starts[0];
  const voice = (today.voice as QueueToday['voice'] | undefined)?.window ?? null;
  return {
    clinicName: place.clinicName,
    branchName: place.branchName,
    timeZone: today.timeZone,
    now: new Date(now).toISOString(),
    columns,
    lastCalls,
    nextShift: first ? { startsAt: first.at, label: labelOf(first.card) } : null,
    voice: voice && offline ? { ...voice, speaks: true } : voice,
    // The code of the day is the paired screen's; this window has none.
    checkIn: null,
  };
}

/** What the window needs of the reception to speak. */
export interface HostVoice {
  /** What it may play; null until it is known (the window plays from what it holds). */
  clips: PlayList | null;
  /** Sends what the window did; answers the calls that need not be sent again. */
  onReport: (report: WindowReport) => Promise<readonly string[]>;
  /** The server takes reports now; turning true asks the window for what it kept. */
  ready: boolean;
}

/** The reception side: posts `screen` now, on every change, and to each window that says hello. */
export function LocalScreenHost({
  branchId,
  screen,
  voice,
}: {
  branchId: string;
  screen: ScreenState | null;
  voice?: HostVoice | undefined;
}) {
  // When this screen was made: its `now` moves on for a window that opens later.
  const latest = useRef({ screen, at: Date.now() });
  if (latest.current.screen !== screen) latest.current = { screen, at: Date.now() };
  const speaking = useRef(voice);
  speaking.current = voice;
  const [bus, setBus] = useState<LocalBus | null>(null);

  useEffect(() => {
    const opened = LocalBus.open(branchId, (message) => {
      const { screen: held, at } = latest.current;
      const host = speaking.current;
      if (message.type === 'hello' && held) {
        const now = new Date(Date.parse(held.now) + Date.now() - at).toISOString();
        opened?.post({ type: 'state', screen: { ...held, now } });
      } else if (message.type === 'want-clips' && host?.clips) {
        opened?.post({ type: 'clips', list: host.clips });
      } else if (message.type === 'report' && host) {
        const { results, sound } = message;
        void host.onReport({ results, sound }).then((callIds) => {
          if (callIds.length > 0) opened?.post({ type: 'reported', callIds: [...callIds] });
        });
      }
    });
    if (!opened) return undefined;
    setBus(opened);
    return () => {
      opened.close();
      setBus(null);
    };
  }, [branchId]);

  useEffect(() => {
    if (bus && screen) bus.post({ type: 'state', screen });
  }, [bus, screen]);

  const clips = voice?.clips ?? null;
  useEffect(() => {
    if (bus && clips) bus.post({ type: 'clips', list: clips });
  }, [bus, clips]);

  const ready = voice?.ready ?? false;
  useEffect(() => {
    if (bus && ready) bus.post({ type: 'ask' });
  }, [bus, ready]);
  return null;
}

/** «اختبار الشاشة» on the reception's own window (I9); with `sound`, «اختبار الصوت». */
export function postLocalScreenTest(branchId: string, sound = false): void {
  const bus = LocalBus.open(branchId);
  bus?.post({ type: 'test', sound });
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
    let last = 0;
    const bus = LocalBus.open(branchId, (message) => {
      if (message.type !== 'hello') return;
      last = Date.now();
      setOpen(true);
    });
    if (!bus) return undefined;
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
