// Pictures drawn here for the A-08-02 tests: waves on paper, nobody's signature.
import sharp from 'sharp';

const [WIDTH, HEIGHT] = [800, 400];

interface Paper {
  /** The paper's grey on the left and on the right: a shadow falls between them. */
  from?: number;
  to?: number;
  ink?: readonly [number, number, number];
  /** The pen's width; 0: nothing is written. */
  width?: number;
}

/**
 * A pen's wave in the middle of an 800 × 400 photo of a paper, from 150 to 650 and 120 to 280. Drawn
 * dot by dot: the app's `sharp` opens no drawing format.
 */
export function signed({ from = 235, to = 235, ink = [27, 42, 107], width = 9 }: Paper = {}) {
  const covered = new Float32Array(WIDTH * HEIGHT);
  const radius = width / 2;
  for (let step = 0; width > 0 && step <= 2000; step += 1) {
    const cx = 150 + step / 4;
    const cy = 200 + 80 * Math.sin(step / 160);
    for (let y = Math.floor(cy - radius - 1); y <= cy + radius + 1; y += 1) {
      for (let x = Math.floor(cx - radius - 1); x <= cx + radius + 1; x += 1) {
        const inside = Math.min(1, Math.max(0, radius + 0.5 - Math.hypot(x - cx, y - cy)));
        covered[y * WIDTH + x] = Math.max(covered[y * WIDTH + x] ?? 0, inside);
      }
    }
  }
  const rgb = Buffer.alloc(WIDTH * HEIGHT * 3);
  for (let i = 0; i < covered.length; i += 1) {
    const paper = from + ((to - from) * (i % WIDTH)) / WIDTH;
    const light = paper / 255;
    const share = covered[i] ?? 0;
    for (let c = 0; c < 3; c += 1) {
      const full = from === to ? (ink[c] ?? 0) : (ink[c] ?? 0) * light;
      rgb[i * 3 + c] = Math.round(paper * (1 - share) + full * share);
    }
  }
  return sharp(rgb, { raw: { width: WIDTH, height: HEIGHT, channels: 3 } });
}

/** The same, as a phone would send it: a JPEG that says where and with what it was taken. */
export const photographed = (paper: Paper = {}) =>
  signed(paper)
    .jpeg({ quality: 88 })
    .withExif({ IFD0: { Make: 'TEST-CAMERA', Copyright: 'test-owner' } })
    .toBuffer();

export const blank = () => signed({ width: 0 }).png().toBuffer();

export async function pixels(bytes: Buffer) {
  const { data, info } = await sharp(bytes)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const at = (x: number, y: number) => [
    ...data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4),
  ];
  let clear = 0;
  let solid = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] === 0) clear += 1;
    if ((data[i] ?? 0) > 200) solid += 1;
  }
  return { ...info, at, clear: clear / (data.length / 4), solid: solid / (data.length / 4) };
}
