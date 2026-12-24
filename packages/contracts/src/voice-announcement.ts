// The clips of one call, in order (spec A-10 criteria 1, 3, 5, 6, 10, 16): the one function the
// screen, the reception's window and «استمع» compose a call with. A recall says the same. A number
// is never spoken alone, because numbers repeat between doctors: without its destination it goes
// with «انظر إلى الشاشة», and without either only the chime is heard.
import { CHIME_KEY, LOOK_KEY, numberKey } from './voice-phrases.ts';

export const VOICE_TIMING = {
  /** Between the two times of a call said twice. */
  repeatGapMs: 1000,
  /** Between two calls. */
  callGapMs: 1500,
} as const;

export interface AnnouncedCall {
  /** As the screen shows it, a provisional offline number too. */
  readonly ticketNumber: number;
  /** The room's phrase; null for a room without one, or no room. */
  readonly phraseKey: string | null;
  /** Once or twice. */
  readonly times: number;
}

export interface CallAnnouncement {
  /** Played back to back, each after `afterMs` of silence. */
  readonly clips: readonly { readonly key: string; readonly afterMs: number }[];
  /** `partial`: something of it is missing; `silent`: nothing to play, the flash alone. */
  readonly result: 'voice' | 'partial' | 'chime' | 'silent';
}

/** What to play for `call` with the clips the device has (`has`: stored, whole and usable). */
export function announcement(call: AnnouncedCall, has: (key: string) => boolean): CallAnnouncement {
  const number = numberKey(call.ticketNumber);
  const wanted = call.phraseKey ?? LOOK_KEY;
  const where = [wanted, LOOK_KEY].find((key) => has(key));
  const chime = has(CHIME_KEY) ? [CHIME_KEY] : [];
  if (!has(number) || where === undefined) {
    return {
      clips: chime.map((key) => ({ key, afterMs: 0 })),
      result: chime.length > 0 ? 'chime' : 'silent',
    };
  }
  const once = [...chime, number, where];
  return {
    clips: Array.from({ length: call.times }, (_, time) =>
      once.map((key, i) => ({
        key,
        afterMs: time > 0 && i === 0 ? VOICE_TIMING.repeatGapMs : 0,
      })),
    ).flat(),
    result: where === wanted && chime.length > 0 ? 'voice' : 'partial',
  };
}
