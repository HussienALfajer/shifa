// Makes a pack (spec A-10 criterion 7): every clip spoken, trimmed, levelled, encoded and checked
// as the API will check it; a clip that fails is spoken again, and one that never passes is named
// at the end, so hours of work are not lost for it. With an earlier pack only the clips
// a listener marked wrong are made anew and the rest are copied byte for byte, so their review
// stays (criterion 44).
import {
  CHIME_KEY,
  VOICE_CLIPS,
  type VoiceClipEntry,
  type VoiceClipProblem,
  type VoicePackCheck,
} from '@shifa/contracts';
import { type PackClip, type ReadPack, sha256, writePack } from '../archive.ts';
import { ClipChecker, isClipped } from '../check.ts';
import type { Encoder } from './encoder.ts';
import type { TtsProvider } from './provider.ts';
import { chime, levelled, trimmed } from './sound.ts';

const TAKES = 5;

export interface GenerateOptions {
  readonly version: string;
  readonly provider: TtsProvider;
  readonly encode: Encoder;
  /** The earlier pack, and the clips of it to make again. */
  readonly earlier?: { readonly pack: ReadPack; readonly wrong: ReadonlySet<string> };
  /** What to give the engine instead of a clip's words, by key: the same words with tashkeel. */
  readonly spellings?: Readonly<Record<string, string>>;
  readonly onClip?: (key: string, done: number, all: number) => void;
}

export interface GeneratedPack {
  readonly archive: Buffer;
  /** The clips no take of which passed. They are not in the archive, which holds all the others. */
  readonly bad: readonly VoicePackCheck[];
}

export async function generatePack(options: GenerateOptions): Promise<GeneratedPack> {
  const { version, provider, encode, earlier, spellings = {}, onClip } = options;
  const kept = new Map(
    earlier?.pack.clips.filter((c) => !earlier.wrong.has(c.key)).map((c) => [c.key, c]),
  );
  const used = new Map(earlier?.pack.clips.map((c) => [c.key, c.sha256]));
  const checker = await ClipChecker.open();

  async function take(clip: VoiceClipEntry, seed: number): Promise<PackClip | VoiceClipProblem> {
    const source =
      clip.key === CHIME_KEY
        ? chime()
        : await provider.synthesize(spellings[clip.key] ?? clip.text, seed);
    if (isClipped(source.samples)) return 'clipping';
    const bytes = await encode(levelled(trimmed(source)));
    const { ms, problem } = await checker.check(clip.key, bytes);
    if (problem) return problem;
    return { key: clip.key, text: clip.text, sha256: sha256(bytes), ms, bytes };
  }

  async function make(clip: VoiceClipEntry): Promise<PackClip | VoiceClipProblem> {
    // A wrong clip needs a take its listener has not refused: other seeds than the first pack's.
    const base = earlier ? Number(version.replace('.', '')) * TAKES : 0;
    let problem: VoiceClipProblem = 'silent';
    for (let n = 0; n < TAKES; n += 1) {
      const made = await take(clip, base + n);
      if (typeof made === 'string') problem = made;
      else if (made.sha256 !== used.get(clip.key) || clip.key === CHIME_KEY) return made;
    }
    return problem;
  }

  try {
    const clips: PackClip[] = [];
    const bad: VoicePackCheck[] = [];
    for (const clip of VOICE_CLIPS) {
      const made = kept.get(clip.key) ?? (await make(clip));
      if (typeof made === 'string') bad.push({ key: clip.key, problem: made });
      else clips.push(made);
      onClip?.(clip.key, clips.length + bad.length, VOICE_CLIPS.length);
    }
    const { engine, weights } = provider;
    return { archive: writePack({ version, engine, weights }, clips), bad };
  } finally {
    checker.close();
  }
}
