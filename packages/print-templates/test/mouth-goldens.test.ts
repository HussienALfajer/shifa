// «مخطط الأسنان» as the pinned PDF service makes it (spec B-01b criterion 6; slice B-01-06), compared
// with goldens a person has looked at: in colour, and as a black and white printer makes it, where
// no two marks may look the same.

import { Chart } from '@shifa/dental-chart/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { documentHtml } from '../src/index.ts';
import { convertToPdf, fontAssets, SERVER_FONT_CSS } from '../src/node.ts';
import { readPdf, squash, startPdfService, type TestPdfService } from '../test-harness/index.ts';
import { IMAGES, LOGO_ONLY } from './fixtures.ts';
import { grey, matchesGolden, UPDATE } from './golden.ts';
import { fullMouth, longMouth, mouthPage } from './mouth-fixtures.ts';

let service: TestPdfService;
beforeAll(async () => {
  service = await startPdfService();
});
afterAll(async () => {
  await service.stop();
});
const made = async (page: ReturnType<typeof mouthPage>, images = LOGO_ONLY) => {
  const html = documentHtml(page, images, { fontCss: SERVER_FONT_CSS });
  return readPdf(await convertToPdf(service.config, html, fontAssets(), { timeoutMs: 60_000 }));
};

const PAPERS: readonly [string, () => ReturnType<typeof mouthPage>, typeof IMAGES, number][] = [
  ['a4-mouth', () => mouthPage(fullMouth()), LOGO_ONLY, 2],
  [
    'a4-mouth-child',
    () =>
      mouthPage(
        new Chart(5).caries(54).add(61, 'extracted').plan(84, 'pulpotomy').plan(84, 'steel_crown'),
        {},
        'daughter',
      ),
    LOGO_ONLY,
    1,
  ],
  ['a4-mouth-empty', () => mouthPage(new Chart(), { number: null }), LOGO_ONLY, 1],
  ['a4-mouth-long', () => mouthPage(longMouth(), { signing: 'image' }), IMAGES, 3],
];

describe('the mouth on paper', () => {
  it.each(PAPERS)('%s', async (name, pageOf, images, count) => {
    const pages = await made(pageOf(), images);
    if (!UPDATE) expect(pages).toHaveLength(count);
    for (const p of pages) expect([p.widthMm, p.heightMm]).toEqual([210, 297]);
    matchesGolden(name, pages);
    if (name === 'a4-mouth') matchesGolden('a4-mouth-grey', pages.map(grey));
  });

  it('a cancelled one says so across it', async () => {
    const mark = {
      kind: 'cancelled',
      printedAt: null,
      cancelledAt: '2026-12-29T09:05:00.000Z',
      withdrawnOn: null,
    };
    const [sheet] = await made(mouthPage(fullMouth(), { mark: mark as never }));
    expect(squash(sheet?.text ?? '')).toMatch(/ملغى|ىغلم/u);
  });
});
