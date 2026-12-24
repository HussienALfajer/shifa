// The font's files for the server, which sends them to the PDF service with every page (ADR-0034).
// Read once from the pinned package; the page names them beside itself.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { FONT_FILES, fontCss } from './fonts.ts';

export { convertToPdf, type PdfServiceConfig, PdfServiceError } from './convert.ts';

export interface PageAsset {
  readonly name: string;
  readonly bytes: Buffer;
}

let read: readonly PageAsset[] | undefined;

/** Resolved from the running application, which has the package as a dependency of its own. */
export function fontAssets(): readonly PageAsset[] {
  if (!read) {
    const root = dirname(
      createRequire(import.meta.url).resolve('@fontsource/vazirmatn/package.json'),
    );
    read = FONT_FILES.map(({ name }) => ({ name, bytes: readFileSync(join(root, 'files', name)) }));
  }
  return read;
}

/** The faces with each file beside the page. */
export const SERVER_FONT_CSS = fontCss((name) => name);
