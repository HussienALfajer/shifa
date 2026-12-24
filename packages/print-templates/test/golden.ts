// Comparing a paper with the picture of it a person has looked at (ADR-0034). `pnpm goldens` writes
// the pictures; a difference is kept under .verify/print-goldens.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { expect } from 'vitest';
import type { PdfPage } from '../test-harness/index.ts';

const GOLDENS = join(import.meta.dirname, 'goldens');
const DIFFS = join(import.meta.dirname, '..', '..', '..', '.verify', 'print-goldens');
export const UPDATE = process.env['UPDATE_GOLDENS'] === '1';
/** Dots that may differ: another processor smooths an edge differently (spike S3). */
export const DIFFERENT_SHARE = 0.005;

export function different(a: PNG, b: PNG, name: string): number {
  if (a.width !== b.width || a.height !== b.height) return 1;
  const diff = new PNG({ width: a.width, height: a.height });
  const dots = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1 });
  const share = dots / (a.width * a.height);
  if (share > DIFFERENT_SHARE) {
    mkdirSync(DIFFS, { recursive: true });
    writeFileSync(join(DIFFS, `${name}.diff.png`), PNG.sync.write(diff));
    writeFileSync(join(DIFFS, `${name}.actual.png`), PNG.sync.write(b));
  }
  return share;
}

export function matchesGolden(name: string, pages: readonly PdfPage[]): void {
  pages.forEach(({ png }, i) => {
    const file = `${name}-${String(i + 1)}`;
    const path = join(GOLDENS, `${file}.png`);
    if (UPDATE) {
      mkdirSync(GOLDENS, { recursive: true });
      writeFileSync(path, PNG.sync.write(png));
      return;
    }
    expect(existsSync(path), `${file}: no golden; run pnpm goldens and look at it`).toBe(true);
    expect(different(PNG.sync.read(readFileSync(path)), png, file), file).toBeLessThanOrEqual(
      DIFFERENT_SHARE,
    );
  });
}
