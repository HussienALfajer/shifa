// A doctor's statement as Chromium prints it (spec A-12 criterion 19; slice A-12-06), compared with
// goldens a person has looked at. The clinic's own browser prints it; the pinned PDF service stands
// in for that browser here.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { statementHtml } from '../src/index.ts';
import { convertToPdf, fontAssets, SERVER_FONT_CSS } from '../src/node.ts';
import { readPdf, squash, startPdfService, type TestPdfService } from '../test-harness/index.ts';
import { matchesGolden, UPDATE } from './golden.ts';
import { linesOf, paperOf } from './statement-fixtures.ts';

let service: TestPdfService;
beforeAll(async () => {
  service = await startPdfService();
});
afterAll(async () => {
  await service.stop();
});

describe('a doctor’s statement on paper', () => {
  it('several pages of lines, then the payouts and the signatures', async () => {
    const html = statementHtml(paperOf({ lines: linesOf(45), lineCount: 45 }), {
      fontCss: SERVER_FONT_CSS,
    });
    const pages = await readPdf(
      await convertToPdf(service.config, html, fontAssets(), { timeoutMs: 60_000 }),
    );
    if (!UPDATE) expect(pages).toHaveLength(3);
    pages.forEach(({ widthMm, heightMm, text }, i) => {
      expect([widthMm, heightMm]).toEqual([210, 297]);
      const [n, count] = [String(i + 1), String(pages.length)];
      expect(squash(text)).toMatch(new RegExp(`${n}من${count}|${count}نم${n}`));
    });
    matchesGolden('a4-statement', pages);
  });
});
