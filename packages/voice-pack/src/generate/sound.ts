// What the generator does to a sound before it is encoded: silence off both ends, one loudness for
// every clip, and the chime, made by code and never downloaded.
import { CLIP_LEVEL } from '../check.ts';
import { loudness } from '../loudness.ts';
import type { Sound } from './wav.ts';

const QUIET = 10 ** (-45 / 20);
const LEAD_MS = 40;
const TAIL_MS = 80;
const FADE_MS = 8;

/** Without the silence at both ends, but for a breath of it, faded so that no edge clicks. */
export function trimmed({ samples, rate }: Sound): Sound {
  const loud = (sample: number) => Math.abs(sample) > QUIET;
  const first = samples.findIndex(loud);
  if (first < 0) return { samples: new Float32Array(0), rate };
  const last = samples.findLastIndex(loud);
  const ms = (value: number) => Math.round((value * rate) / 1000);
  const out = samples.slice(Math.max(0, first - ms(LEAD_MS)), last + 1 + ms(TAIL_MS));
  const fade = Math.min(ms(FADE_MS), out.length >> 1);
  for (let i = 0; i < fade; i += 1) {
    const end = out.length - 1 - i;
    out[i] = (out[i] ?? 0) * (i / fade);
    out[end] = (out[end] ?? 0) * (i / fade);
  }
  return { samples: out, rate };
}

/** At the loudness of every clip, or as near as its peaks allow. */
export function levelled({ samples, rate }: Sound): Sound {
  const now = loudness(samples, rate);
  if (now === -Infinity) return { samples, rate };
  const peak = samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
  const gain = Math.min(10 ** ((CLIP_LEVEL.targetLufs - now) / 20), CLIP_LEVEL.peak / peak);
  return { samples: samples.map((sample) => sample * gain), rate };
}

/** Two falling notes, E5 then C5, about a second together. */
export function chime(rate = 24_000): Sound {
  const note = Math.round(rate * 0.5);
  const attack = rate * 0.01;
  const samples = new Float32Array(note * 2);
  [659.25, 523.25].forEach((hz, n) => {
    for (let i = 0; i < note; i += 1) {
      const shape = Math.min(1, i / attack, (note - 1 - i) / attack);
      const decay = 0.3 + 0.7 * Math.exp((-3 * i) / note);
      samples[n * note + i] = 0.5 * shape * decay * Math.sin((2 * Math.PI * hz * i) / rate);
    }
  });
  return { samples, rate };
}
