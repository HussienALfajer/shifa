// What the screen's settings let it say now (slice A-10-04; spec A-10 criteria 25, 26, 31, 33, 41):
// the volume of the hour, or why it says nothing; and the state it shows and reports. By the server's
// clock in the branch's zone. Pure.
import type { CallOutcomeReason, ScreenVoice, SoundReport } from '@shifa/contracts';
import { voiceAt } from '@shifa/contracts/voice';
import type { PackState } from './pack.ts';

export type Hearing =
  | { speaks: true; volume: number }
  | {
      speaks: false;
      reason: Extract<CallOutcomeReason, 'voice_off' | 'show_only' | 'muted' | 'quiet'>;
      /** When it speaks again (ms), for `muted` and `quiet`. */
      until: number | null;
    };

const MINUTE = 60_000;

/** The minute of the day (0–1439) in the zone. */
export function minuteIn(timeZone: string, at: number): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const read = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return read('hour') * 60 + read('minute');
}

export function hearingAt(voice: ScreenVoice | null, timeZone: string, now: number): Hearing {
  if (voice === null) return { speaks: false, reason: 'voice_off', until: null };
  if (!voice.speaks) return { speaks: false, reason: 'show_only', until: null };
  const muted = voice.mutedUntil === null ? 0 : Date.parse(voice.mutedUntil);
  if (muted > now) return { speaks: false, reason: 'muted', until: muted };
  const { volume, minutesLeft } = voiceAt(voice, minuteIn(timeZone, now));
  if (volume !== null) return { speaks: true, volume };
  const until =
    minutesLeft === null ? null : Math.floor(now / MINUTE) * MINUTE + minutesLeft * MINUTE;
  return { speaks: false, reason: 'quiet', until };
}

export interface ScreenSound {
  state: SoundReport['state'];
  percent: number | null;
  packVersion: string | null;
  /** When it speaks again (ms), for `muted` and `quiet`. */
  until: number | null;
}

/**
 * How the screen sounds: somebody must press it first of all, since only that needs a hand; then the
 * first download; then the silence that was asked for.
 */
export function soundNow(hearing: Hearing, blocked: boolean, pack: PackState): ScreenSound {
  const base = { percent: null, packVersion: pack.version, until: null };
  if (!hearing.speaks && hearing.reason === 'voice_off') return { ...base, state: 'off' };
  if (!hearing.speaks && hearing.reason === 'show_only') return { ...base, state: 'show_only' };
  if (blocked) return { ...base, state: 'blocked' };
  if (pack.version === null) return { ...base, state: 'downloading', percent: pack.percent ?? 0 };
  if (!hearing.speaks) {
    const state = hearing.reason === 'muted' ? 'muted' : 'quiet';
    return { ...base, state, until: hearing.until };
  }
  return { ...base, state: 'on' };
}
