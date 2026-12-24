// The generator with a fake engine and a fake encoder: tones, no speech and no ffmpeg (spec A-10
// criterion 7; the wrong clips of criterion 44).
import { VOICE_CLIPS } from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { readPack } from '../src/archive.ts';
import { generatePack } from '../src/generate/generate.ts';
import type { TtsProvider } from '../src/generate/provider.ts';
import { chime, levelled, trimmed } from '../src/generate/sound.ts';
import { readWav, type Sound } from '../src/generate/wav.ts';
import { loudness } from '../src/loudness.ts';
import { toneClip } from './tones.ts';

const RATE = 24_000;
const sine = (ms: number, amplitude: number, quietMs = 0): Sound => {
  const quiet = (quietMs * RATE) / 1000;
  const length = (ms * RATE) / 1000;
  return {
    rate: RATE,
    samples: Float32Array.from({ length: length + quiet * 2 }, (_, i) =>
      i < quiet || i >= quiet + length ? 0 : amplitude * Math.sin((2 * Math.PI * 440 * i) / RATE),
    ),
  };
};

function fake(takes: (text: string, seed: number) => Sound = () => sine(700, 0.2)) {
  const asked: { text: string; seed: number }[] = [];
  const provider: TtsProvider = {
    engine: 'fake 1',
    weights: 'none',
    synthesize: (text, seed) => {
      asked.push({ text, seed });
      return Promise.resolve(takes(text, seed));
    },
  };
  // Every encoding is another recording of a tone of the right length; the first is the chime.
  let n = 0;
  const encode = (sound: Sound) =>
    Promise.resolve(toneClip(sound.samples.length === RATE ? 'chime' : 'look', (n += 1)).bytes);
  return { provider, encode, asked };
}

describe('the sound', () => {
  it('loses its silence and keeps a breath', () => {
    const out = trimmed(sine(700, 0.3, 500));
    expect(out.samples.length / RATE).toBeCloseTo(0.82, 2);
    expect(trimmed({ rate: RATE, samples: new Float32Array(RATE) }).samples).toHaveLength(0);
  });

  it.each([0.01, 0.2, 0.9])('is levelled from %s', (amplitude) => {
    const { samples } = levelled(sine(700, amplitude));
    expect(loudness(samples, RATE)).toBeCloseTo(-20, 1);
  });

  it('is never levelled past the ceiling', () => {
    const click = new Float32Array(RATE);
    click[100] = 0.5;
    const peak = Math.max(...levelled({ rate: RATE, samples: click }).samples);
    expect(peak).toBeLessThanOrEqual(0.842);
  });

  it('has a chime that never clips', () => {
    expect(chime().samples).toHaveLength(RATE);
    expect(Math.max(...chime().samples)).toBeLessThan(0.6);
  });

  it('is read from a mono 16-bit WAV only', () => {
    const wav = Buffer.alloc(48);
    wav.write('RIFF', 0);
    wav.write('WAVEfmt ', 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(RATE, 24);
    wav.writeUInt16LE(16, 34);
    wav.write('data', 36);
    wav.writeUInt32LE(4, 40);
    wav.writeInt16LE(-16384, 46);
    expect(readWav(wav)).toEqual({ rate: RATE, samples: Float32Array.of(0, -0.5) });
    wav.writeUInt16LE(2, 22);
    expect(() => readWav(wav)).toThrow('mono');
    expect(() => readWav(Buffer.from('no'))).toThrow('not a WAV');
  });
});

describe('the generator', () => {
  it('makes a pack the API accepts, and later only what was wrong', async () => {
    const first = fake();
    const pack = readPack((await generatePack({ version: '2026.1', ...first })).archive);
    expect(pack.problems).toEqual([]);
    expect(pack.clips).toHaveLength(VOICE_CLIPS.length);
    expect(pack.manifest).toMatchObject({ version: '2026.1', engine: 'fake 1', weights: 'none' });
    expect(first.asked).toHaveLength(VOICE_CLIPS.length - 1);
    expect(first.asked).toContainEqual({ text: 'الرقم مئة وثلاثة', seed: 0 });

    const again = fake();
    // The fake encoder starts over: skip the takes the first pack used.
    for (let i = 0; i < 2000; i += 1) await again.encode(sine(700, 0.2));
    const second = readPack(
      (
        await generatePack({
          version: '2026.2',
          ...again,
          earlier: { pack, wrong: new Set(['n.103', 'd.room.2']) },
          spellings: { 'n.103': 'الرَّقْمُ مِئَةٌ وَثَلَاثَةٌ' },
        })
      ).archive,
    );
    expect(again.asked.map((a) => a.text)).toEqual(['إلى الغرفة رقم اثنان', 'الرَّقْمُ مِئَةٌ وَثَلَاثَةٌ']);
    expect(again.asked.every((a) => a.seed > 4)).toBe(true);
    const hashes = new Map(pack.clips.map((c) => [c.key, c.sha256]));
    expect(second.clips.filter((c) => hashes.get(c.key) !== c.sha256).map((c) => c.key)).toEqual([
      'd.room.2',
      'n.103',
    ]);
    // The manifest keeps the pack's words, whatever the engine was given.
    expect(second.clips.find((c) => c.key === 'n.103')?.text).toBe('الرقم مئة وثلاثة');
  });

  it('speaks a clipped clip again and goes on without one that never passes', async () => {
    const square = { rate: RATE, samples: new Float32Array(RATE).fill(1) };
    const stubborn = fake((text) => (text === 'الرقم واحد' ? square : sine(700, 0.2)));
    const { archive, bad } = await generatePack({ version: '2026.1', ...stubborn });
    expect(bad).toEqual([{ key: 'n.1', problem: 'clipping' }]);
    const pack = readPack(archive);
    expect(pack.problems).toEqual([{ key: 'n.1', problem: 'missing' }]);
    const seeds = stubborn.asked.filter((a) => a.text === 'الرقم واحد').map((a) => a.seed);
    expect(seeds).toEqual([0, 1, 2, 3, 4]);

    // Made alone afterwards, the rest copied.
    const again = fake();
    const whole = await generatePack({
      version: '2026.1',
      ...again,
      earlier: { pack, wrong: new Set() },
    });
    expect(again.asked.map((a) => a.text)).toEqual(['الرقم واحد']);
    expect([whole.bad, readPack(whole.archive).problems]).toEqual([[], []]);
  });
});
