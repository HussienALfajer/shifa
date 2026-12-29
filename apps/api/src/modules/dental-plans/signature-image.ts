// A patient's signature on the tablet as the picture that is kept (spec B-02a criterion 13; slice
// B-02-02). It travels as strokes and is drawn here, so nothing a browser made is ever decoded or
// stored: black lines on white, twice the size of the box they were drawn in.
import { setImmediate } from 'node:timers/promises';
import type { PlanSignature } from '@shifa/contracts';
import { isSignature, SIGNATURE_BOX } from '@shifa/dental-plans';
import sharp from 'sharp';

const SCALE = 2;
/** Half as wide as a line, in dots. */
const PEN = 2;
const WIDTH = SIGNATURE_BOX.width * SCALE + 1;
const HEIGHT = SIGNATURE_BOX.height * SCALE + 1;

type Point = readonly [number, number];
const pointsOf = ({ points }: PlanSignature['strokes'][number]): Point[] =>
  Array.from({ length: points.length / 2 }, (_, i) => [points[i * 2] ?? 0, points[i * 2 + 1] ?? 0]);

/** Whether it is more than a dot or a slip of the pen. */
export const isSigned = ({ strokes }: PlanSignature): boolean => isSignature(strokes.map(pointsOf));

export async function signatureImage({ strokes }: PlanSignature): Promise<Buffer> {
  const line = new Uint8Array(WIDTH * HEIGHT);
  for (const stroke of strokes) {
    // The process serves every clinic: a breath between two strokes, however long they are.
    await setImmediate();
    const points = pointsOf(stroke);
    points.forEach(([x, y], i) => {
      const [fromX, fromY] = points[i - 1] ?? [x, y];
      const [dx, dy] = [(x - fromX) * SCALE, (y - fromY) * SCALE];
      const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
      for (let s = 0; s <= steps; s += 1) {
        const atX = Math.round(fromX * SCALE + (dx * s) / steps);
        const atY = Math.round(fromY * SCALE + (dy * s) / steps);
        line[atY * WIDTH + atX] = 1;
      }
    });
  }
  const page = Buffer.alloc(WIDTH * HEIGHT, 255);
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) if (line[y * WIDTH + x] === 1) dot(page, x, y);
  }
  return sharp(page, { raw: { width: WIDTH, height: HEIGHT, channels: 1 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

function dot(page: Buffer, x: number, y: number): void {
  for (let dy = -PEN; dy <= PEN; dy += 1) {
    for (let dx = -PEN; dx <= PEN; dx += 1) {
      const [atX, atY] = [x + dx, y + dy];
      if (dx * dx + dy * dy > PEN * PEN || atX < 0 || atY < 0) continue;
      if (atX < WIDTH && atY < HEIGHT) page[atY * WIDTH + atX] = 0;
    }
  }
}
