// Slice A-05-12 (spec A-05 criterion 47; owner 2026-12-01): the waiting-room screen `/tv` and the
// public page `/q/<token>` live in clinic web as their own chunks, loaded by path, and neither
// loads session code: the main entry holds neither page, and nothing the two chunks import
// (statically, transitively) reads the session, the realtime staff token or the router.

import { buildForCheck } from '@shifa/web-shell/vite';
import { describe, expect, it } from 'vitest';

const APP_DIR = new URL('..', import.meta.url);

/** Strings only session code holds (the session read, the staff realtime token, sign-in). */
const SESSION_MARKERS = ['/auth/session', '/realtime/token', '/auth/sign-in'];
/**
 * Strings only the two pages hold (the shell bundles the contracts, route paths included, so a
 * path is no marker): the TV's device-token key and the QR page's robots value.
 */
const TV_MARKER = 'shifa.tv.deviceToken';
const QR_MARKER = 'noindex, nofollow';

/** A string only three.js holds (B-01-04: the solid mouth is loaded when a mouth is shown). */
const THREE_MARKER = 'THREE.WebGLRenderer';

const IMPORT = /(?:from|import)\s*["']\.\/([^"']+\.js)["']/g;

/** The chunk and every chunk it imports statically, by file name in `assets/`. */
function closure(scripts: Map<string, string>, start: string): Set<string> {
  const seen = new Set<string>();
  const queue = [start];
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    if (seen.has(file)) continue;
    seen.add(file);
    const text = scripts.get(file) ?? '';
    // Static imports only: `import("./x.js")` is a lazy chunk, not loaded with this one.
    const statics = text.replace(/import\(\s*["'][^"']+["']\s*\)/g, '');
    for (const match of statics.matchAll(IMPORT)) queue.push(`assets/${match[1] ?? ''}`);
  }
  return seen;
}

describe('clinic web entry chunks', () => {
  it('loads /tv and /q/<token> as their own chunks without session code', async () => {
    const built = await buildForCheck(APP_DIR);
    try {
      const scripts = new Map(
        built.scripts.map(([file, text]) => [file.replace(/\\/g, '/'), text]),
      );
      const entry = /src="\/(assets\/[^"]+\.js)"/.exec(built.indexHtml)?.[1] ?? '';
      expect(entry).not.toBe('');
      const main = scripts.get(entry) ?? '';
      expect(main).not.toContain(TV_MARKER);
      expect(main).not.toContain(QR_MARKER);
      for (const marker of SESSION_MARKERS) expect(main).not.toContain(marker);

      const withThree = [...scripts].filter(([, text]) => text.includes(THREE_MARKER));
      expect(withThree.filter(([file]) => !file.includes('mouth-stage'))).toEqual([]);

      const owner = (marker: string) =>
        [...scripts].filter(([, text]) => text.includes(marker)).map(([file]) => file);
      const tv = owner(TV_MARKER)[0] ?? '';
      const qr = owner(QR_MARKER)[0] ?? '';
      expect(tv).not.toBe('');
      expect(qr).not.toBe('');
      expect(tv).not.toBe(entry);
      expect(qr).not.toBe(entry);
      for (const page of [tv, qr]) {
        for (const file of closure(scripts, page)) {
          const text = scripts.get(file) ?? '';
          for (const marker of SESSION_MARKERS)
            expect(text, `${file} (${marker})`).not.toContain(marker);
        }
      }
    } finally {
      await built.remove();
    }
  }, 180_000);
});
