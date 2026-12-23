// A chosen picture made ready to send (slice A-07-14; spec A-07 criteria 22, 52): its long side at
// most 2560 px, turned by quarter turns when asked, upright as the camera meant it. One that needs
// neither, and is small already, goes as it is. Drawing it again also drops what the camera wrote
// into it (the place, the device). The browser does the work; `Draw` is its part, for the tests.
import type { Mime } from './formats.ts';

export const LONG_SIDE = 2560;
/** A picture not turned and within the long side is sent untouched up to this size. */
const KEEP_BYTES = 2 * 1024 * 1024;
const QUALITY = 0.85;

export interface Size {
  width: number;
  height: number;
}

/** The size it is sent at: the long side cut to `LONG_SIDE`, the sides swapped by an odd turn. */
export function fitted({ width, height }: Size, turns: number): Size {
  const scale = Math.min(1, LONG_SIDE / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  return turns % 2 === 0 ? { width: w, height: h } : { width: h, height: w };
}

export interface Picture {
  blob: Blob;
  mime: Mime;
  size: Size;
  /** As chosen, upright. */
  original: Size;
  /** Drawn again: smaller, turned or converted. */
  changed: boolean;
}

export interface Draw {
  open: (file: Blob) => Promise<Size & { close: () => void }>;
  /** A JPEG of `out`'s size, `turns` quarter turns clockwise. */
  jpeg: (source: Size, out: Size, turns: number, quality: number) => Promise<Blob>;
}

export const browserDraw: Draw = {
  open: (file) => createImageBitmap(file, { imageOrientation: 'from-image' }),
  jpeg: (source, out, turns, quality) =>
    new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      canvas.width = out.width;
      canvas.height = out.height;
      const context = canvas.getContext('2d');
      if (!context) {
        reject(new Error('no canvas'));
        return;
      }
      // JPEG has no transparency: paper is white, not black.
      context.fillStyle = 'white';
      context.fillRect(0, 0, out.width, out.height);
      const odd = turns % 2 !== 0;
      const width = odd ? out.height : out.width;
      const height = odd ? out.width : out.height;
      context.translate(out.width / 2, out.height / 2);
      context.rotate((turns * Math.PI) / 2);
      context.imageSmoothingQuality = 'high';
      context.drawImage(source as ImageBitmap, -width / 2, -height / 2, width, height);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('no picture'));
        },
        'image/jpeg',
        quality,
      );
    }),
};

/** Throws when this browser cannot read the picture. `mime` is null for one to be converted. */
export async function preparePicture(
  file: Blob,
  mime: Mime | null,
  turns: number,
  draw: Draw = browserDraw,
): Promise<Picture> {
  const source = await draw.open(file);
  try {
    const original = { width: source.width, height: source.height };
    const turn = ((turns % 4) + 4) % 4;
    const size = fitted(original, turn);
    const within = Math.max(original.width, original.height) <= LONG_SIDE;
    if (mime !== null && turn === 0 && within && file.size <= KEEP_BYTES)
      return { blob: file.slice(0, file.size, mime), mime, size, original, changed: false };
    const blob = await draw.jpeg(source, size, turn, QUALITY);
    return { blob, mime: 'image/jpeg', size, original, changed: true };
  } finally {
    source.close();
  }
}
