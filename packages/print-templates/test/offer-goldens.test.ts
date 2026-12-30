// «عرض خطة علاج» as the pinned PDF service makes it (spec B-02a criterion 14; slice B-02-02), compared
// with goldens a person has looked at.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { documentHtml } from '../src/index.ts';
import { convertToPdf, fontAssets, SERVER_FONT_CSS } from '../src/node.ts';
import { readPdf, startPdfService, type TestPdfService } from '../test-harness/index.ts';
import { LOGO_ONLY } from './fixtures.ts';
import { grey, matchesGolden, UPDATE } from './golden.ts';
import { drawn, long, offerPage } from './offer-fixtures.ts';

let service: TestPdfService;
beforeAll(async () => {
  service = await startPdfService();
});
afterAll(async () => {
  await service.stop();
});

const OVER = { kind: 'over', printedAt: null, cancelledAt: null, withdrawnOn: null } as const;
const PAPERS: readonly [string, () => ReturnType<typeof offerPage>, number][] = [
  ['a4-offer', () => offerPage(drawn()), 1],
  ['a4-offer-over', () => offerPage(drawn(), { mark: OVER }), 1],
  ['a4-offer-long', () => offerPage(long()), 2],
];

describe('the offer of a plan on paper', () => {
  it.each(PAPERS)('%s', async (name, pageOf, count) => {
    const html = documentHtml(pageOf(), LOGO_ONLY, { fontCss: SERVER_FONT_CSS });
    const pages = await readPdf(
      await convertToPdf(service.config, html, fontAssets(), { timeoutMs: 60_000 }),
    );
    if (!UPDATE) expect(pages).toHaveLength(count);
    for (const p of pages) expect([p.widthMm, p.heightMm]).toEqual([210, 297]);
    matchesGolden(name, pages);
    if (name === 'a4-offer') matchesGolden('a4-offer-grey', pages.map(grey));
  });
});
