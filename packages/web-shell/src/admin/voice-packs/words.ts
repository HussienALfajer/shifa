// How a clip, a date and a size are said on «حزم الصوت» (slice A-10-05).
import {
  CHIME_KEY,
  DEFAULT_TIME_ZONE,
  numberKey,
  VOICE_PHRASES,
  type VoiceClipProblem,
} from '@shifa/contracts';
import type { VoicePacksKey } from '@shifa/i18n';
import { dayIn, fullDate } from '../../appointments/time.ts';
import type { PacksText } from './data.ts';

const PHRASES = new Map(VOICE_PHRASES.map((p) => [p.key, p.text]));
const NUMBER = new RegExp(`^${numberKey(0).replace('.', '\\.').slice(0, -1)}(\\d+)$`);

/** «47», «العيادة رقم 3», «الجرس»: what the listener looks for; `said` are the recorded words. */
export function clipName(text: PacksText, { key, text: said }: { key: string; text: string }) {
  const number = NUMBER.exec(key)?.[1];
  if (number !== undefined) return number;
  return key === CHIME_KEY ? text('chimeName') : (PHRASES.get(key) ?? said);
}

/** «04/01/2027» on Damascus's calendar: a pack belongs to no clinic. */
export const dateSaid = (instant: string) => fullDate(dayIn(instant, DEFAULT_TIME_ZONE));

export const megabytes = (bytes: number) => (bytes / (1024 * 1024)).toFixed(1);

export const PROBLEM_WORD = {
  missing: 'problemMissing',
  hash: 'problemHash',
  format: 'problemFormat',
  length: 'problemLength',
  clipping: 'problemClipping',
  silent: 'problemSilent',
  loudness: 'problemLoudness',
} as const satisfies Record<VoiceClipProblem, VoicePacksKey>;
