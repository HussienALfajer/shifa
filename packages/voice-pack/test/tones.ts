// A synthetic pack of tones for tests: no voice, no engine, no ffmpeg.
import { CHIME_KEY, VOICE_CLIPS } from '@shifa/contracts';
import { type PackClip, sha256, writePack } from '../src/archive.ts';
import { pageCrc } from '../src/ogg.ts';
import { CHIME, TONE } from './tones-data.ts';
import { SPOILT_DATA } from './tones-spoilt.ts';

const tone = Buffer.from(TONE, 'base64');
const chime = Buffer.from(CHIME, 'base64');
const MS = { tone: 700, chime: 1000 } as const;

/** One recording for each thing the machine hears wrong, by its problem. */
export const SPOILT = {
  silent: Buffer.from(SPOILT_DATA.silent, 'base64'),
  clipping: Buffer.from(SPOILT_DATA.clipping, 'base64'),
  loudness: Buffer.from(SPOILT_DATA.loudness, 'base64'),
  length: Buffer.from(SPOILT_DATA.length, 'base64'),
} as const;

/** The same sound under another serial number: other bytes, so another hash. */
export function renumbered(file: Buffer, serial: number): Buffer {
  const out = Buffer.from(file);
  for (let at = 0; at < out.length; ) {
    const lacing = out.subarray(at + 27, at + 27 + (out[at + 26] ?? 0));
    const end = at + 27 + lacing.length + lacing.reduce((sum, n) => sum + n, 0);
    out.writeUInt32LE(serial, at + 14);
    out.writeUInt32LE(pageCrc(out.subarray(at, end)), at + 22);
    at = end;
  }
  return out;
}

/** The clip `key` as tone; another `take` is another recording of it. */
export function toneClip(key: string, take = 0): PackClip {
  const n = VOICE_CLIPS.findIndex((clip) => clip.key === key);
  const isChime = key === CHIME_KEY;
  const bytes = renumbered(isChime ? chime : tone, take * 10_000 + n + 1);
  const ms = isChime ? MS.chime : MS.tone;
  return { key, text: VOICE_CLIPS[n]?.text ?? '', sha256: sha256(bytes), ms, bytes };
}

/** A whole pack; `takes` says which clips differ from every other pack's, `edit` spoils it. */
export function tonePack(
  version: string,
  takes: Readonly<Record<string, number>> = {},
  edit: (clips: PackClip[]) => PackClip[] = (clips) => clips,
): Buffer {
  const clips = VOICE_CLIPS.map(({ key }) => toneClip(key, takes[key]));
  return writePack({ version, engine: 'tones 1', weights: 'none' }, edit(clips));
}
