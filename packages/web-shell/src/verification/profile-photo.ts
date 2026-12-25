// A doctor's photo made ready on the device (slice A-11a-03; spec A-11a criteria 12, 51): the square at
// its top, small, drawn again so that nothing the camera wrote goes with it. A dark picture or more
// than one face is said, never refused; faces are looked for only by a browser that can, on the device.
import { PUBLIC_RULES } from '@shifa/contracts';
import { typeOf } from '../clinical/files/formats.ts';

/** The page shows it at 96 px at most; this is enough for three times that and a little more. */
export const SIDE = 640;
/** The mean brightness (0 to 255) below which a photo reads as dark at a small size. */
export const DARK = 70;

export interface Photo {
  blob: Blob;
  dark: boolean;
  /** More than one face. */
  crowded: boolean;
}

export interface Source {
  width: number;
  height: number;
  close: () => void;
}
export interface Square {
  x: number;
  y: number;
  side: number;
}

/** The largest square, in the middle across and at the top of a tall picture, where the face is. */
export function squareOf({ width, height }: Pick<Source, 'width' | 'height'>): Square {
  const side = Math.min(width, height);
  return { x: Math.round((width - side) / 2), y: 0, side };
}

export interface PhotoTools {
  open: (file: Blob) => Promise<Source>;
  /** The square as a JPEG of `out` pixels a side, with its mean brightness. */
  cut: (
    source: Source,
    square: Square,
    out: number,
    quality: number,
  ) => Promise<{ blob: Blob; brightness: number }>;
  /** How many faces, or null when this browser cannot say. */
  faces: (picture: Blob) => Promise<number | null>;
}

interface FaceDetectorLike {
  detect: (image: ImageBitmapSource) => Promise<readonly unknown[]>;
}

function meanBrightness(canvas: HTMLCanvasElement): number {
  const small = document.createElement('canvas');
  small.width = 32;
  small.height = 32;
  const context = small.getContext('2d');
  if (!context) return 255;
  context.drawImage(canvas, 0, 0, 32, 32);
  const { data } = context.getImageData(0, 0, 32, 32);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4)
    sum += 0.2126 * (data[i] ?? 0) + 0.7152 * (data[i + 1] ?? 0) + 0.0722 * (data[i + 2] ?? 0);
  return sum / (data.length / 4);
}

export const browserTools: PhotoTools = {
  open: (file) => createImageBitmap(file, { imageOrientation: 'from-image' }),
  cut: (source, square, out, quality) =>
    new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      canvas.width = out;
      canvas.height = out;
      const context = canvas.getContext('2d');
      if (!context) {
        reject(new Error('no canvas'));
        return;
      }
      context.fillStyle = 'white';
      context.fillRect(0, 0, out, out);
      context.imageSmoothingQuality = 'high';
      const { x, y, side } = square;
      context.drawImage(source, x, y, side, side, 0, 0, out, out);
      const brightness = meanBrightness(canvas);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve({ blob, brightness });
          else reject(new Error('no picture'));
        },
        'image/jpeg',
        quality,
      );
    }),
  faces: async (picture) => {
    const Detector = (globalThis as { FaceDetector?: new () => FaceDetectorLike }).FaceDetector;
    if (!Detector) return null;
    try {
      const bitmap = await createImageBitmap(picture);
      try {
        return (await new Detector().detect(bitmap)).length;
      } finally {
        bitmap.close();
      }
    } catch {
      return null;
    }
  },
};

/** Null: not a picture this browser opens. */
export async function preparePhoto(
  file: Blob,
  tools: PhotoTools = browserTools,
): Promise<Photo | null> {
  const type = await typeOf(file);
  if (type === null || type === 'application/pdf') return null;
  let source: Source;
  try {
    source = await tools.open(file);
  } catch {
    return null;
  }
  try {
    const square = squareOf(source);
    if (square.side < 1) return null;
    const out = Math.min(SIDE, square.side);
    let cut = await tools.cut(source, square, out, 0.88);
    if (cut.blob.size > PUBLIC_RULES.photoMaxBytes) cut = await tools.cut(source, square, out, 0.6);
    const faces = await tools.faces(cut.blob);
    return { blob: cut.blob, dark: cut.brightness < DARK, crowded: faces !== null && faces > 1 };
  } catch {
    return null;
  } finally {
    source.close();
  }
}
