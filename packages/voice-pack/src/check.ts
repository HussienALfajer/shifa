// What the machine asks of a clip before a person hears it (spec A-10 criterion 8): that it is one
// of our files, has a sensible length, is neither empty nor clipped, and is as loud as the rest.
// The generator asks it of what it made, and the API again of what was uploaded.
import { CHIME_KEY, type VoiceClipProblem } from '@shifa/contracts';
import { OpusDecoder } from 'opus-decoder';
import { loudness } from './loudness.ts';
import { OggError, readOpus, TooLongError } from './ogg.ts';

/** Opus decodes to this rate whatever went in. */
export const DECODED_RATE = 48_000;

export const CLIP_LEVEL = {
  /** Every clip is levelled to this. */
  targetLufs: -20,
  toleranceLu: 2,
  /** The generator's ceiling (−1.5 dBFS); the codec may go a little past it. */
  peak: 0.841,
  /** Below this there is nothing to hear. */
  silentLufs: -50,
} as const;

/** Milliseconds: a chime of about 1 s, a phrase of a few words. */
const LENGTHS = { chime: [300, 2500], phrase: [400, 6000] } as const;
/** The manifest may round. */
const LENGTH_SLACK_MS = 40;
/** This many samples in a row at full scale is a cut-off wave. */
const CLIPPED_RUN = 4;
const FULL_SCALE = 0.995;

export interface CheckedClip {
  readonly ms: number;
  readonly problem: VoiceClipProblem | null;
}

export function isClipped(samples: Float32Array): boolean {
  let run = 0;
  for (const sample of samples) {
    run = Math.abs(sample) >= FULL_SCALE ? run + 1 : 0;
    if (run >= CLIPPED_RUN) return true;
  }
  return false;
}

/** Decodes and measures clips one after another; `close` it when done. */
export class ClipChecker {
  readonly #decoder: OpusDecoder;

  private constructor(decoder: OpusDecoder) {
    this.#decoder = decoder;
  }

  static async open(): Promise<ClipChecker> {
    const decoder = new OpusDecoder({
      channels: 1,
      streamCount: 1,
      coupledStreamCount: 0,
      channelMappingTable: [0],
      preSkip: 0,
    });
    await decoder.ready;
    return new ClipChecker(decoder);
  }

  close(): void {
    this.#decoder.free();
  }

  /** The sound of an Ogg Opus file; throws OggError when it is not one of ours. */
  async decode(bytes: Uint8Array): Promise<Float32Array> {
    const limit = (LENGTHS.phrase[1] * DECODED_RATE) / 1000;
    const { packets, preSkip, samples } = readOpus(bytes, limit);
    await this.#decoder.reset();
    const parts = packets.map((packet) => this.#packet(packet));
    const sound = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0));
    let at = 0;
    for (const part of parts) {
      sound.set(part, at);
      at += part.length;
    }
    if (sound.length < preSkip + samples) throw new OggError('it does not decode');
    return sound.subarray(preSkip, preSkip + samples);
  }

  /** One at a time: a hostile clip stops at its first bad packet, whatever the decoder throws. */
  #packet(packet: Uint8Array): Float32Array {
    try {
      const { channelData, errors } = this.#decoder.decodeFrame(packet);
      if (errors.length === 0 && channelData[0]) return channelData[0];
    } catch {
      // Told below.
    }
    throw new OggError('it does not decode');
  }

  /** The first problem of the clip `key`, if any; `ms` is the manifest's word for its length. */
  async check(key: string, bytes: Uint8Array, ms?: number): Promise<CheckedClip> {
    let sound: Float32Array;
    try {
      sound = await this.decode(bytes);
    } catch (err) {
      if (err instanceof TooLongError) return { ms: 0, problem: 'length' };
      if (err instanceof OggError) return { ms: 0, problem: 'format' };
      throw err;
    }
    const real = Math.max(1, Math.round((sound.length * 1000) / DECODED_RATE));
    return { ms: real, problem: problemOf(key, sound, real, ms ?? real) };
  }
}

function problemOf(
  key: string,
  sound: Float32Array,
  real: number,
  said: number,
): VoiceClipProblem | null {
  const [least, most] = LENGTHS[key === CHIME_KEY ? 'chime' : 'phrase'];
  const lufs = loudness(sound, DECODED_RATE);
  if (!(lufs > CLIP_LEVEL.silentLufs)) return 'silent';
  if (real < least || real > most || Math.abs(real - said) > LENGTH_SLACK_MS) return 'length';
  if (isClipped(sound)) return 'clipping';
  return Math.abs(lufs - CLIP_LEVEL.targetLufs) > CLIP_LEVEL.toleranceLu ? 'loudness' : null;
}
