// Whether the last call of a card was heard, as the staff see it (slice A-10-04; spec A-10 criteria
// 22, 32; drawings `A10Board`, `A10MyQueue`): the server says `waiting` with the moment it ends,
// and the page turns it to «لم يؤكَّد» by itself then, by the server's clock, and reads again. The
// cause names the remedy, and the screen at fault when it is one screen for certain.
import { useEffect, useRef, useState } from 'react';
import type { QueueCard, QueueToday } from './data.ts';

type LastCall = NonNullable<QueueCard['lastCall']>;
export type Confirm = NonNullable<LastCall['confirm']>;
type Sound = QueueToday['voice']['windowSound'];

/** What the server says at the end of the wait has this long to arrive before the page speaks. */
const GRACE_MS = 2000;
/** The server's own clock is asked just after the moment, never just before. */
const AFTER_MS = 300;

export interface Unheard {
  number: number;
  /** When it was called, or called again. */
  at: string;
  cause: Confirm['cause'];
  /** The patient in the room was called again, and that was not heard either. */
  again: boolean;
}

/** A card kept from an older version of the server says nothing of it. */
const confirmOf = (card: QueueCard): Confirm | null => card.lastCall?.confirm ?? null;

/** The card's call when nobody confirmed it. */
export function unheardOf(card: QueueCard, now: number): Unheard | null {
  const confirm = confirmOf(card);
  if (!card.lastCall || !confirm) return null;
  const late =
    confirm.state === 'waiting' && now >= Date.parse(confirm.confirmBy) + GRACE_MS - AFTER_MS;
  if (confirm.state !== 'unconfirmed' && !late) return null;
  return {
    number: card.lastCall.number,
    at: card.lastCall.at,
    cause: confirm.cause,
    again: (card.inRoom?.recallCount ?? 0) > 0,
  };
}

/** The call was heard: when it was called, and whether it took a recall. */
export function heardOf(card: QueueCard): { at: string; again: boolean } | null {
  if (card.lastCall === null || confirmOf(card)?.state !== 'heard') return null;
  return { at: card.lastCall.at, again: (card.inRoom?.recallCount ?? 0) > 0 };
}

export interface Fault {
  /** Null: the reception's own window. */
  name: string | null;
  since: string | null;
}

const ought = (sound: Sound) => sound.state !== 'show_only' && sound.state !== 'off';

/**
 * The one screen at fault. A screen that missed a call it ought to have said comes first; with
 * several, none is named, since the card does not know which screens show it.
 */
export function faultOf(
  day: Pick<QueueToday, 'screens' | 'voice'>,
  cause: Confirm['cause'],
): Fault | null {
  const found: (Fault & { silent: boolean })[] = [];
  if (cause === 'offline') {
    for (const s of day.screens) {
      if (s.status !== 'offline' || !ought(s.sound)) continue;
      found.push({ name: s.name, since: s.lastSeenAt, silent: s.sound.silentSince !== null });
    }
  } else {
    const all = [
      ...day.screens.filter((s) => s.status !== 'offline'),
      { name: null, sound: day.voice.windowSound },
    ];
    for (const { name, sound } of all) {
      const silent = sound.silentSince !== null;
      if (cause === 'blocked' ? sound.state === 'blocked' : silent) {
        found.push({ name, since: sound.silentSince, silent });
      }
    }
  }
  const silent = found.filter((f) => f.silent);
  const [first, ...rest] = silent.length > 0 ? silent : found;
  return first && rest.length === 0 ? { name: first.name, since: first.since } : null;
}

/** The moments at which these cards change by themselves. */
export function confirmMoments(cards: readonly QueueCard[]): number[] {
  return cards.flatMap((card) => {
    const confirm = confirmOf(card);
    if (confirm?.state !== 'waiting') return [];
    const end = Date.parse(confirm.confirmBy);
    return [end, end + GRACE_MS];
  });
}

/** When the branch's silence ends: a mute, a quiet time. */
export function soundMoments(day: Pick<QueueToday, 'screens' | 'voice'>): number[] {
  const { mutedUntil, windowSound } = day.voice;
  return [mutedUntil, windowSound.until, ...day.screens.map((s) => s.sound.until)]
    .filter((at) => at !== null)
    .map((at) => Date.parse(at));
}

/**
 * Draws the page again at each of `moments` (server time) and reads: nothing signals that time has
 * passed. `read` is what they come from: when the server answered, and when that arrived here.
 */
export function useMoments(
  read: { now: string; receivedAt: number } | null,
  moments: readonly number[],
  onMoment: () => void,
): void {
  const [tick, setTick] = useState(0);
  const latest = useRef(onMoment);
  latest.current = onMoment;
  const offset = read ? Date.parse(read.now) - read.receivedAt : 0;
  const now = Date.now() + offset;
  const next = Math.min(...moments.map((m) => m + AFTER_MS).filter((m) => m > now));
  useEffect(() => {
    if (!Number.isFinite(next)) return undefined;
    const timer = setTimeout(
      () => {
        setTick((n) => n + 1);
        latest.current();
      },
      Math.max(0, next - offset - Date.now()),
    );
    return () => {
      clearTimeout(timer);
    };
  }, [next, offset, tick]);
}
