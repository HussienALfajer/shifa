// A consent to treatment as the pinned PDF service makes it (spec B-02c criteria 8 to 10; slice
// B-02-09), compared with goldens a person has looked at.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { documentHtml } from '../src/index.ts';
import { convertToPdf, fontAssets, SERVER_FONT_CSS } from '../src/node.ts';
import { readPdf, startPdfService, type TestPdfService } from '../test-harness/index.ts';
import { blank, consentPage, drawn, long } from './consent-fixtures.ts';
import { IMAGES, LOGO_ONLY } from './fixtures.ts';
import { grey, matchesGolden, UPDATE } from './golden.ts';

let service: TestPdfService;
beforeAll(async () => {
  service = await startPdfService();
});
afterAll(async () => {
  await service.stop();
});

const BACK = {
  kind: 'withdrawn',
  printedAt: null,
  cancelledAt: null,
  withdrawnOn: '2027-01-10',
} as const;
const mother = { name: 'أم المريض التجريبية', relation: 'mother', whyNotPatient: null } as const;
const PAPERS: readonly [string, () => ReturnType<typeof consentPage>, typeof IMAGES][] = [
  ['a4-consent', () => consentPage(drawn()), IMAGES],
  ['a4-consent-blank', () => consentPage(blank()), LOGO_ONLY],
  ['a4-consent-withdrawn', () => consentPage(drawn({ signedBy: mother }), { mark: BACK }), IMAGES],
  [
    'a4-consent-refused',
    () => consentPage(drawn({ how: 'refused', reason: 'أريد أن أستشير طبيبًا آخر.' })),
    IMAGES,
  ],
  ['a4-consent-long', () => consentPage(long()), IMAGES],
];

describe('a consent on paper', () => {
  it.each(PAPERS)('%s', async (name, pageOf, images) => {
    const html = documentHtml(pageOf(), images, { fontCss: SERVER_FONT_CSS });
    const pages = await readPdf(
      await convertToPdf(service.config, html, fontAssets(), { timeoutMs: 60_000 }),
    );
    if (name !== 'a4-consent-long') expect(pages).toHaveLength(1);
    else if (!UPDATE) expect(pages).toHaveLength(5);
    for (const p of pages) expect([p.widthMm, p.heightMm]).toEqual([210, 297]);
    matchesGolden(name, pages);
    if (name === 'a4-consent-withdrawn') matchesGolden(`${name}-grey`, pages.map(grey));
  });
});
