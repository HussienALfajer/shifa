// What a file is, by its content only (spec A-07 criterion 23; OD-231): neither the name nor the
// declared type is believed. JPEG, PNG, WebP and PDF pass; everything else, HEIC too, is null.
// * An image is decoded whole by libvips, limited to those three formats, one page and MAX_PIXELS,
//   so a damaged one or a decompression bomb is refused, and its thumbnail is made from it, turned
//   as the camera says and without the original's metadata.
// * A PDF is never rendered or parsed: its pages are read only where the file states them plainly.
import type { FileType } from '@shifa/contracts';
import sharp, { type Metadata } from 'sharp';
import { pdfPages } from './pdf-pages.ts';

/** Six times what the browser resizes a photo to (2560 px); most are decoded a strip at a time. */
const MAX_PIXELS = 30_000_000;
/** Of an image held whole while it is decoded (`heldBytes`). */
const MAX_HELD_BYTES = 128 * 1024 * 1024;
/** How every image is opened: bounded, one page, and refused only when it is really damaged. */
export const IMAGE_OPTIONS = { limitInputPixels: MAX_PIXELS, failOn: 'error', pages: 1 } as const;
const THUMBNAIL_PX = 320;
const DECODE_SECONDS = 20;

// Only these three decoders of libvips: no SVG, TIFF, GIF, HEIF or ImageMagick path is reachable.
sharp.block({ operation: ['VipsForeignLoad'] });
sharp.unblock({
  operation: ['VipsForeignLoadJpegBuffer', 'VipsForeignLoadPngBuffer', 'VipsForeignLoadWebpBuffer'],
});
// Each file is decoded once: nothing of a patient's file stays in libvips' cache.
sharp.cache(false);

export interface Inspected {
  mime: FileType;
  pages: number | null;
  width: number | null;
  height: number | null;
  /** JPEG, images only. */
  thumbnail: Buffer | null;
}

const startsWith = (bytes: Buffer, at: number, magic: string) =>
  bytes.toString('latin1', at, at + magic.length) === magic;

/** The type by the first bytes, or null. */
export function sniff(bytes: Buffer): FileType | null {
  if (startsWith(bytes, 0, '\xff\xd8\xff')) return 'image/jpeg';
  if (startsWith(bytes, 0, '\x89PNG\r\n\x1a\n')) return 'image/png';
  if (startsWith(bytes, 0, 'RIFF') && startsWith(bytes, 8, 'WEBP')) return 'image/webp';
  if (startsWith(bytes, 0, '%PDF-')) return 'application/pdf';
  return null;
}

/**
 * The memory libvips needs for an image it cannot decode a strip at a time (an interlaced PNG, a
 * progressive JPEG, whose coefficients take twice the pixels, or a WebP); 0 for the others.
 */
function heldBytes({ format, isProgressive, depth, channels, width, height }: Metadata): number {
  if (format !== 'webp' && !isProgressive) return 0;
  const perSample = depth === 'ushort' || format === 'jpeg' ? 2 : 1;
  return width * height * channels * perSample;
}

/** What `bytes` are, or null when they are none of the accepted types or do not decode. */
export async function inspect(bytes: Buffer): Promise<Inspected | null> {
  const mime = sniff(bytes);
  if (mime === null) return null;
  if (mime === 'application/pdf') {
    return { mime, pages: pdfPages(bytes), width: null, height: null, thumbnail: null };
  }
  try {
    const about = await sharp(bytes, IMAGE_OPTIONS).metadata();
    if (heldBytes(about) > MAX_HELD_BYTES) return null;
    const thumbnail = await sharp(bytes, IMAGE_OPTIONS)
      .timeout({ seconds: DECODE_SECONDS })
      .autoOrient()
      .resize({
        width: THUMBNAIL_PX,
        height: THUMBNAIL_PX,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 78 })
      .toBuffer();
    const { width, height } = about.autoOrient;
    return { mime, pages: null, width, height, thumbnail };
  } catch {
    return null;
  }
}
