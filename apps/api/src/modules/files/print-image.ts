// A picture that is printed: a logo, a signature or a stamp (spec A-08 criteria 28, 30, 53; slice
// A-08-02). The bytes that came are never kept: the server decodes them (inspect.ts has passed them
// first: three formats, one page, bounded pixels) and stores a PNG of its own, small enough for a
// page, turned as the camera says and without the original's metadata.
// A signature or a stamp is also cleaned: the paper's colour goes, also under a shadow, and the
// picture is cropped to its ink. The doctor chooses which of the two is printed.
import { setImmediate } from 'node:timers/promises';
import type { ImageContrast, SigningPreviews } from '@shifa/contracts';
import sharp from 'sharp';
// Only its three decoders are open, in this process and so here.
import { IMAGE_OPTIONS } from './inspect.ts';

/** The longer side of what is stored: 300 dots an inch over ten centimetres. */
const STORED_PX = 1200;
const PREVIEW_PX = 480;
const DECODE_SECONDS = 20;

/** The page's light is taken from blocks this size, wider than a stroke. */
const BLOCK_PX = 24;
/** Ink that fills a block, as a stamp's emblem does, is filled in with the paper around it: up to ten blocks across. */
const FILLED_BLOCKS = 5;
/** Dots looked at between two breaths: the process serves every clinic. */
const DOTS_AT_ONCE = 60_000;
/** How much darker than its paper a dot is where ink begins, and where it is wholly ink. */
const INK_FROM = 0.14;
const INK_FULL = 0.38;
/** The darkest ink of a clear picture is at least this much darker than its paper. */
const FAINT_BELOW = 0.42;
/** Ink is looked for in cells; one with fewer dots is dust. */
const CELL_PX = 8;
const CELL_DOTS = 6;
const MARGIN_PX = 10;

const png = (bytes: Buffer, px: number) =>
  sharp(bytes, IMAGE_OPTIONS)
    .timeout({ seconds: DECODE_SECONDS })
    .autoOrient()
    .resize({ width: px, height: px, fit: 'inside', withoutEnlargement: true })
    .toColourspace('srgb')
    .png({ compressionLevel: 9 })
    .toBuffer({ resolveWithObject: true });

export interface PrintImage {
  readonly bytes: Buffer;
  readonly width: number;
  readonly height: number;
}

/** `bytes` as the platform keeps them, or null when they do not decode. */
export async function printImage(bytes: Buffer): Promise<PrintImage | null> {
  try {
    const { data, info } = await png(bytes, STORED_PX);
    return { bytes: data, width: info.width, height: info.height };
  } catch {
    return null;
  }
}

interface Pixels {
  /** Red, green, blue of each dot. */
  readonly rgb: Buffer;
  readonly width: number;
  readonly height: number;
}

const luminance = ({ rgb }: Pixels, dot: number) =>
  0.299 * (rgb[dot * 3] ?? 0) + 0.587 * (rgb[dot * 3 + 1] ?? 0) + 0.114 * (rgb[dot * 3 + 2] ?? 0);

/** Each block's brightest or darkest within FILLED_BLOCKS of it. */
function around(
  blocks: Buffer,
  columns: number,
  rows: number,
  pick: (...values: number[]) => number,
): Buffer {
  const out = Buffer.alloc(blocks.length);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      let held = blocks[row * columns + column] ?? 0;
      for (let r = row - FILLED_BLOCKS; r <= row + FILLED_BLOCKS; r += 1) {
        for (let c = column - FILLED_BLOCKS; c <= column + FILLED_BLOCKS; c += 1) {
          if (r < 0 || c < 0 || r >= rows || c >= columns) continue;
          held = pick(held, blocks[r * columns + c] ?? 0);
        }
      }
      out[row * columns + column] = held;
    }
  }
  return out;
}

/** The paper's light at every block: its bright dots, whatever is written on it. */
async function paperLight(image: Pixels): Promise<Buffer> {
  const { width, height } = image;
  const columns = Math.ceil(width / BLOCK_PX);
  const rows = Math.ceil(height / BLOCK_PX);
  const blocks = Buffer.alloc(columns * rows);
  for (let row = 0; row < rows; row += 1) {
    await setImmediate();
    for (let column = 0; column < columns; column += 1) {
      const lights: number[] = [];
      for (let y = row * BLOCK_PX; y < Math.min(height, (row + 1) * BLOCK_PX); y += 2) {
        for (let x = column * BLOCK_PX; x < Math.min(width, (column + 1) * BLOCK_PX); x += 2) {
          lights.push(luminance(image, y * width + x));
        }
      }
      lights.sort((a, b) => a - b);
      blocks[row * columns + column] = Math.round(lights[Math.floor(lights.length * 0.9)] ?? 255);
    }
  }
  // Dark holes no wider than FILLED_BLOCKS either way are ink on paper and take the light around
  // them; a shadow, which goes on to an edge, stays as it is.
  const wide = around(blocks, columns, rows, Math.max);
  const paper = around(wide, columns, rows, Math.min);
  return sharp(paper, { raw: { width: columns, height: rows, channels: 1 } })
    .resize({ width, height, fit: 'fill', kernel: 'cubic' })
    .extractChannel(0)
    .raw()
    .toBuffer();
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Around the cells that hold ink; null when none does. */
function inkBox(alpha: Uint8Array, { width, height }: Pixels): Box | null {
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y += CELL_PX) {
    for (let x = 0; x < width; x += CELL_PX) {
      const [endX, endY] = [Math.min(width, x + CELL_PX), Math.min(height, y + CELL_PX)];
      let dots = 0;
      for (let cy = y; cy < endY; cy += 1) {
        for (let cx = x; cx < endX; cx += 1) if ((alpha[cy * width + cx] ?? 0) > 96) dots += 1;
      }
      if (dots < CELL_DOTS) continue;
      [left, top] = [Math.min(left, x), Math.min(top, y)];
      [right, bottom] = [Math.max(right, endX), Math.max(bottom, endY)];
    }
  }
  if (right < 0) return null;
  left = Math.max(0, left - MARGIN_PX);
  top = Math.max(0, top - MARGIN_PX);
  return {
    left,
    top,
    width: Math.min(width, right + MARGIN_PX) - left,
    height: Math.min(height, bottom + MARGIN_PX) - top,
  };
}

/** The darkness nine tenths of the ink stay under, from how many of its dots have each of 0 to 100. */
function inkDarkness(shades: readonly number[]): number {
  let left = shades.reduce((sum, n) => sum + n, 0) * 0.9;
  const at = shades.findIndex((n) => {
    left -= n;
    return left <= 0;
  });
  return at / 100;
}

/**
 * A stored picture without its paper. With no ink to find, the picture itself: a doctor may still
 * print it, and is told it is faint.
 */
export async function cleaned(stored: Buffer): Promise<{ bytes: Buffer; contrast: ImageContrast }> {
  const { data, info } = await sharp(stored)
    .flatten({ background: '#ffffff' })
    .toColourspace('srgb')
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const image: Pixels = { rgb: data, width: info.width, height: info.height };
  const paper = await paperLight(image);
  const dots = image.width * image.height;
  const shades = Array.from({ length: 101 }, () => 0);
  const alpha = new Uint8Array(dots);
  const out = Buffer.alloc(dots * 4);
  for (let i = 0; i < dots; i += 1) {
    if (i % DOTS_AT_ONCE === 0) await setImmediate();
    const light = Math.max(1, paper[i] ?? 255);
    const dark = Math.max(0, 1 - luminance(image, i) / light);
    const share = Math.min(1, Math.max(0, (dark - INK_FROM) / (INK_FULL - INK_FROM)));
    if (share === 0) continue;
    const shade = Math.round(dark * 100);
    shades[shade] = (shades[shade] ?? 0) + 1;
    alpha[i] = Math.round(share * 255);
    for (let c = 0; c < 3; c += 1) {
      // The ink alone, without the paper it was mixed with at the edge of a stroke.
      const seen = image.rgb[i * 3 + c] ?? 0;
      const ink = (seen - (1 - share) * light) / share;
      out[i * 4 + c] = Math.min(255, Math.max(0, Math.round(ink)));
    }
    out[i * 4 + 3] = alpha[i] ?? 0;
  }
  const box = inkBox(alpha, image);
  if (!box) return { bytes: stored, contrast: 'faint' };
  const bytes = await sharp(out, {
    raw: { width: image.width, height: image.height, channels: 4 },
  })
    .extract(box)
    .png({ compressionLevel: 9 })
    .toBuffer();
  return { bytes, contrast: inkDarkness(shades) < FAINT_BELOW ? 'faint' : 'ok' };
}

const dataUrl = (bytes: Buffer) => `data:image/png;base64,${bytes.toString('base64')}`;

/**
 * A stored logo, signature or stamp as a printed page takes it (A-08-04): no larger than `px`, in at
 * most 256 colours, inside the page's own answer.
 */
export async function pageImage(stored: Buffer, px: number): Promise<string> {
  const { data } = await sharp(stored, IMAGE_OPTIONS)
    .timeout({ seconds: DECODE_SECONDS })
    .resize({ width: px, height: px, fit: 'inside', withoutEnlargement: true })
    .png({ palette: true, compressionLevel: 9 })
    .toBuffer({ resolveWithObject: true });
  return dataUrl(data);
}

/** A stored signature or stamp for a screen: small, and on white, so it cannot be laid on a paper. */
export async function screenImage(stored: Buffer, px: number): Promise<string> {
  const bytes = await sharp(stored, IMAGE_OPTIONS)
    .timeout({ seconds: DECODE_SECONDS })
    .resize({ width: px, height: px, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .png({ palette: true, compressionLevel: 9 })
    .toBuffer();
  return dataUrl(bytes);
}

/** A stored signature or stamp cleaned, and both ways it can be printed, small, to choose from. */
export async function signingImage(
  stored: Buffer,
): Promise<{ cleaned: Buffer; previews: SigningPreviews }> {
  const { bytes, contrast } = await cleaned(stored);
  const [original, after] = await Promise.all([png(stored, PREVIEW_PX), png(bytes, PREVIEW_PX)]);
  return {
    cleaned: bytes,
    previews: { original: dataUrl(original.data), cleaned: dataUrl(after.data), contrast },
  };
}
