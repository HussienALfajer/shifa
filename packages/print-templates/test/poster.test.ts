// Spec A-09 criteria 15, 50 (slice A-09-05): the opt-in poster in both sizes against goldens a person
// has looked at; its code is the link it was given; a clinic's name never becomes HTML.
import { encode } from 'uqr';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { posterHtml } from '../src/index.ts';
import { convertToPdf, fontAssets, SERVER_FONT_CSS } from '../src/node.ts';
import { readPdf, squash, startPdfService, type TestPdfService } from '../test-harness/index.ts';
import { matchesGolden } from './golden.ts';

const server = { fontCss: SERVER_FONT_CSS };
const POSTER = {
  clinicName: 'مجمع النجار الطبي',
  link: `https://wa.me/963930000418?text=${encodeURIComponent('اشتراك')}`,
  phone: '0930 000 418',
  keyword: 'اشتراك',
};

let service: TestPdfService;
beforeAll(async () => {
  service = await startPdfService();
});
afterAll(async () => {
  await service.stop();
});

describe('the opt-in poster', () => {
  it.each([
    ['a4', 210, 297],
    ['a5', 148, 210],
  ] as const)('%s is one page with the code, the word and the number', async (paper, w, h) => {
    const html = posterHtml(POSTER, 'إيقاف', paper, server);
    const pdf = await convertToPdf(service.config, html, fontAssets(), { timeoutMs: 30_000 });
    const made = await readPdf(pdf);
    expect(made.map((p) => [p.widthMm, p.heightMm])).toEqual([[w, h]]);
    expect(squash(made[0]?.text ?? '')).toContain(squash(POSTER.phone));
    matchesGolden(`${paper}-poster`, made);
  });

  it('keeps a long clinic name on its one page', async () => {
    const clinicName =
      'مجمع الشهباء التخصصي لطب الأسنان وجراحة الوجه والفكين وتقويم الأسنان والتجميل';
    const html = posterHtml({ ...POSTER, clinicName }, 'إيقاف', 'a5', server);
    const pdf = await convertToPdf(service.config, html, fontAssets(), { timeoutMs: 30_000 });
    expect(await readPdf(pdf)).toHaveLength(1);
  });

  it('escapes what the clinic typed', () => {
    const html = posterHtml({ ...POSTER, clinicName: '<img src=x>' }, 'إيقاف', 'a4', server);
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x&gt;');
  });

  it('draws the link, module for module, and nothing else', () => {
    const drawn = / d="([^"]+)"/.exec(posterHtml(POSTER, 'إيقاف', 'a4', server))?.[1] ?? '';
    const dark = new Set(drawn.match(/(?<=M)\d+ \d+/g));
    const { data } = encode(POSTER.link, { ecc: 'M', border: 4 });
    const wanted = new Set(
      data.flatMap((row, y) => row.flatMap((on, x) => (on ? [`${String(x)} ${String(y)}`] : []))),
    );
    expect(wanted.size).toBeGreaterThan(300);
    expect(dark).toEqual(wanted);
  });
});
