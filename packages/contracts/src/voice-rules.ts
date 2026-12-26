// The rules of a branch's voice that the settings page, the screens and the API share (spec A-10
// criteria 2, 25, 26, 38; slice A-10-03): which periods are allowed, what volume applies at a minute
// of the day, and which ready phrase a room's name matches. Pure and free of the schemas.
import { foldArabic } from './fold-arabic.ts';
import { VOICE_PHRASES } from './voice-phrases.ts';

export const VOICE_RULES = {
  volumeMin: 10,
  volumeMax: 100,
  /** Before the first save. */
  defaultVolume: 70,
  correctionMax: 50,
  /** Of volumes and corrections. */
  step: 10,
  periodsMax: 4,
  /** Minutes reception may mute for, beside the rest of the day. */
  muteMinutes: [15, 30, 60],
} as const;

/** `HH:mm` in the branch's zone, `to` not included; a period may cross midnight. */
export interface VoicePeriodRule {
  readonly from: string;
  readonly to: string;
  /** Null: «صامت». */
  readonly volume: number | null;
}

export type VoicePeriodProblem = 'period_empty' | 'periods_overlap' | 'too_many_periods';
export interface VoicePeriodIssue {
  readonly index: number;
  readonly reason: VoicePeriodProblem;
}

const DAY = 1440;
const minuteOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

function holds(period: VoicePeriodRule, minute: number): boolean {
  const from = minuteOf(period.from);
  const to = minuteOf(period.to);
  return from < to ? minute >= from && minute < to : minute >= from || minute < to;
}

/** What is wrong with the periods, by index; both of two that overlap are named. */
export function voicePeriods(periods: readonly VoicePeriodRule[]): VoicePeriodIssue[] {
  return periods.flatMap((period, index): VoicePeriodIssue[] => {
    if (index >= VOICE_RULES.periodsMax) return [{ index, reason: 'too_many_periods' }];
    if (period.from === period.to) return [{ index, reason: 'period_empty' }];
    // Two periods meet exactly when one begins inside the other.
    const meets = periods.some(
      (other, i) =>
        i !== index &&
        other.from !== other.to &&
        (holds(other, minuteOf(period.from)) || holds(period, minuteOf(other.from))),
    );
    return meets ? [{ index, reason: 'periods_overlap' }] : [];
  });
}

export interface VoiceAt {
  /** Null: silent. */
  readonly volume: number | null;
  readonly source: 'general' | 'period';
  /** Minutes until another volume applies; null when it never does. */
  readonly minutesLeft: number | null;
}

/** The volume at `minute` (0–1439 of the branch's day) and how long it stays. */
export function voiceAt(
  settings: { readonly volume: number; readonly periods: readonly VoicePeriodRule[] },
  minute: number,
): VoiceAt {
  const at = (m: number) => {
    const period = settings.periods.find((p) => holds(p, m % DAY));
    return period
      ? { volume: period.volume, source: 'period' as const }
      : { volume: settings.volume, source: 'general' as const };
  };
  const now = at(minute);
  const edges = settings.periods
    .flatMap((p) => [minuteOf(p.from), minuteOf(p.to)])
    .map((edge) => (edge - minute + DAY) % DAY)
    .filter((left) => left > 0)
    .sort((a, b) => a - b);
  const next = edges.find((left) => at(minute + left).volume !== now.volume);
  return { ...now, minutesLeft: next ?? null };
}

/** A volume with a screen's correction, held between 10 and 100; silence stays silence. */
export function correctedVolume(volume: number, correction: number): number;
export function correctedVolume(volume: number | null, correction: number): number | null;
export function correctedVolume(volume: number | null, correction: number): number | null {
  if (volume === null) return null;
  return Math.min(VOICE_RULES.volumeMax, Math.max(VOICE_RULES.volumeMin, volume + correction));
}

/** A name as compared: folded, digits one form, the word «رقم», its own «ال» and extra spaces gone. */
const matchKey = (name: string) =>
  foldArabic(name)
    .split(/\s+/u)
    .filter((word) => word !== '' && word !== 'رقم')
    .join(' ')
    .replace(/^ال/u, '');

const BY_NAME = new Map(VOICE_PHRASES.map((phrase) => [matchKey(phrase.text), phrase.key]));
const KEYS = new Set(VOICE_PHRASES.map((phrase) => phrase.key));

/** The ready phrase a room's name says exactly (criterion 2), or null. */
export const suggestedPhrase = (roomName: string): string | null =>
  BY_NAME.get(matchKey(roomName)) ?? null;

export const isVoicePhrase = (key: string): boolean => KEYS.has(key);
