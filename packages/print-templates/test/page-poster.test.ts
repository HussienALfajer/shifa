// Spec A-11a criterion 13 (slice A-11a-03, drawing `A11Poster`): the poster at A4 and A5, of the
// clinic and of one doctor, compared with goldens a person has looked at; the code holds the page's
// address and nothing else; a typed name stays text.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fontCss, type PagePoster, pagePosterHtml } from '../src/index.ts';
import { convertToPdf, fontAssets, SERVER_FONT_CSS } from '../src/node.ts';
import { readPdf, squash, startPdfService, type TestPdfService } from '../test-harness/index.ts';
import { matchesGolden } from './golden.ts';

const poster = (extra: Partial<PagePoster> = {}): PagePoster => ({
  paper: 'a4',
  clinicName: 'مجمع الياسمين التجريبي',
  url: 'https://yasmin.shifa.example',
  phone: '021 000 1234',
  doctor: null,
  ...extra,
});
const DOCTOR = { name: 'د. يوسف عثمان', specialty: 'طب عام' };

let service: TestPdfService;
beforeAll(async () => {
  service = await startPdfService();
});
afterAll(async () => {
  await service.stop();
});
const printed = async (data: PagePoster) =>
  readPdf(
    await convertToPdf(
      service.config,
      pagePosterHtml(data, { fontCss: SERVER_FONT_CSS }),
      fontAssets(),
      { timeoutMs: 30_000 },
    ),
  );

describe('the poster', () => {
  it.each([
    ['a4-page-poster', poster()],
    ['a5-page-poster', poster({ paper: 'a5' })],
    ['a4-page-poster-doctor', poster({ url: 'https://yasmin.shifa.example/dr-2', doctor: DOCTOR })],
    [
      'a5-page-poster-long',
      poster({
        paper: 'a5',
        clinicName: 'مجمع الياسمين التجريبي للجراحة العامة وطب الأسنان وتقويم العظام',
        url: 'https://yasmin-medical-centre-aleppo-1.shifa.example/dr-12',
        doctor: { name: 'د. عبد الرحمن محمد خير الدين العثمان', specialty: 'جراحة عظمية' },
        phone: null,
      }),
    ],
  ])('%s is one page', async (name, data) => {
    const made = await printed(data);
    expect(made).toHaveLength(1);
    const [only] = made;
    expect([only?.widthMm, only?.heightMm]).toEqual(data.paper === 'a4' ? [210, 297] : [148, 210]);
    if (data.phone !== null) expect(squash(only?.text ?? '')).toContain(squash(data.phone));
    matchesGolden(name, made);
  });

  it('keeps a typed name as text and loads nothing', () => {
    const html = pagePosterHtml(poster({ clinicName: '"><img src=x onerror=alert(1)>' }), {
      fontCss: fontCss((n) => n),
    });
    expect(html).not.toContain('<img');
    expect(html.match(/<script/g)).toHaveLength(1);
  });
});
