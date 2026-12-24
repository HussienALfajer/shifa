// Loudness as broadcasters measure it (ITU-R BS.1770-5): the K-weighted, gated level of mono sound
// in LUFS. A clip shorter than one 400 ms block counts as one block.

interface Biquad {
  readonly b: readonly [number, number, number];
  readonly a: readonly [number, number];
}

/** The head's shelf, then the high-pass, for any sample rate. */
function kWeighting(rate: number): readonly Biquad[] {
  const shelf = () => {
    const k = Math.tan((Math.PI * 1681.974450955533) / rate);
    const q = 0.7071752369554196;
    const vh = 10 ** (3.999843853973347 / 20);
    const vb = vh ** 0.4996667741545416;
    const a0 = 1 + k / q + k * k;
    return {
      b: [
        (vh + (vb * k) / q + k * k) / a0,
        (2 * (k * k - vh)) / a0,
        (vh - (vb * k) / q + k * k) / a0,
      ],
      a: [(2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0],
    } as const;
  };
  const highPass = () => {
    const k = Math.tan((Math.PI * 38.13547087602444) / rate);
    const q = 0.5003270373238773;
    const a0 = 1 + k / q + k * k;
    return { b: [1, -2, 1], a: [(2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0] } as const;
  };
  return [shelf(), highPass()];
}

function filtered(samples: Float32Array, { b, a }: Biquad): Float32Array {
  const out = new Float32Array(samples.length);
  const [b0, b1, b2] = b;
  const [a1, a2] = a;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const x = samples[i] ?? 0;
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}

const level = (power: number) => -0.691 + 10 * Math.log10(power);
const mean = (values: readonly number[]) =>
  values.length === 0 ? 0 : values.reduce((sum, v) => sum + v, 0) / values.length;

/** Integrated loudness in LUFS; −Infinity for silence. */
export function loudness(samples: Float32Array, rate: number): number {
  const weighted = kWeighting(rate).reduce(filtered, samples);
  const block = Math.min(weighted.length, Math.round(rate * 0.4));
  const step = Math.max(1, Math.round(rate * 0.1));
  const powers: number[] = [];
  for (let at = 0; block > 0 && at + block <= weighted.length; at += step) {
    let sum = 0;
    for (let i = at; i < at + block; i += 1) sum += (weighted[i] ?? 0) ** 2;
    powers.push(sum / block);
  }
  const heard = powers.filter((p) => p > 0 && level(p) > -70);
  const gate = level(mean(heard)) - 10;
  return level(mean(heard.filter((p) => level(p) > gate)));
}
