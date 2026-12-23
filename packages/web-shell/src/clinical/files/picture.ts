// A chosen picture made ready to send (slice A-07-14; spec A-07 criteria 22, 52): its long side at
// most 2560 px, turned by quarter turns when asked, upright as the camera meant it. One that needs
// neither, is small already and carries nothing but its picture goes as it is. Drawing it again drops
// what the camera wrote into it (the place, the device). The browser does the work; `Draw` is its part, for the tests.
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

const ascii = (bytes: Uint8Array, at: number, length: number) =>
  String.fromCharCode(...bytes.subarray(at, at + length));

/** A JPEG's parts before its picture: only the frame, the colours and the tables are plain. */
function jpegSaysMore(bytes: Uint8Array): boolean {
  let at = 2;
  while (at + 4 <= bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1] ?? 0;
    if (marker === 0xda) return false;
    // APP0 is the frame, APP2 the colour profile, APP14 the colour space; the rest is told by the
    // device or a program (Exif and XMP in APP1), and so is a comment.
    const plain = marker === 0xe0 || marker === 0xe2 || marker === 0xee;
    if (marker === 0xfe || (marker >= 0xe0 && marker <= 0xef && !plain)) return true;
    at += 2 + (((bytes[at + 2] ?? 0) << 8) | (bytes[at + 3] ?? 0));
  }
  return false;
}

const PNG_TOLD = new Set(['eXIf', 'iTXt', 'tEXt', 'zTXt']);
const WEBP_TOLD = new Set(['EXIF', 'XMP ']);

/** The named parts of a PNG or a WebP. */
function partSaysMore(bytes: Uint8Array, png: boolean): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = png ? 8 : 12;
  while (at + 8 <= bytes.length) {
    const size = view.getUint32(png ? at : at + 4, !png);
    if ((png ? PNG_TOLD : WEBP_TOLD).has(ascii(bytes, png ? at + 4 : at, 4))) return true;
    at += png ? size + 12 : 8 + size + (size % 2);
  }
  return false;
}

/** Whether the file carries more than its picture: the place it was taken, the device, words. */
export function saysMore(bytes: Uint8Array): boolean {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return jpegSaysMore(bytes);
  if (ascii(bytes, 1, 3) === 'PNG') return partSaysMore(bytes, true);
  if (ascii(bytes, 8, 4) === 'WEBP') return partSaysMore(bytes, false);
  return false;
}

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
    const asIs = mime !== null && turn === 0 && within && file.size <= KEEP_BYTES;
    if (asIs && !saysMore(new Uint8Array(await file.arrayBuffer())))
      return { blob: file.slice(0, file.size, mime), mime, size, original, changed: false };
    const blob = await draw.jpeg(source, size, turn, QUALITY);
    return { blob, mime: 'image/jpeg', size, original, changed: true };
  } finally {
    source.close();
  }
}
