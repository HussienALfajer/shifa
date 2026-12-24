// Spec A-08 criteria 23–25, 27, 29, 44, 52 (slice A-08-04; ADR-0034): the papers as the pinned PDF
// service makes them, compared with goldens a person has looked at, and what they say as text; the
// same page printed by a browser is the same paper; nothing is ever loaded by address.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import type { PageData } from '@shifa/contracts';
import pixelmatch from 'pixelmatch';
import { type Browser, chromium } from 'playwright';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  blankSheetHtml,
  documentHtml,
  documentsHtml,
  fontCss,
  measuringSheetHtml,
  READY_EXPRESSION,
} from '../src/index.ts';
import { convertToPdf, fontAssets, PdfServiceError, SERVER_FONT_CSS } from '../src/node.ts';
import {
  type PdfPage,
  readPdf,
  squash,
  startPdfService,
  type TestPdfService,
} from '../test-harness/index.ts';
import {
  FIFTEEN,
  free,
  HISTORY,
  IMAGES,
  LEAVE,
  LOGO_ONLY,
  LONG_HISTORY,
  LONG_LINES,
  LONG_NAME,
  page,
  report,
  THREE,
} from './fixtures.ts';

const GOLDENS = join(import.meta.dirname, 'goldens');
const DIFFS = join(import.meta.dirname, '..', '..', '..', '.verify', 'print-goldens');
const UPDATE = process.env['UPDATE_GOLDENS'] === '1';
/** Dots that may differ: another processor smooths an edge differently (spike S3). */
const DIFFERENT_SHARE = 0.005;
const server = { fontCss: SERVER_FONT_CSS };

let service: TestPdfService;
beforeAll(async () => {
  service = await startPdfService();
});
afterAll(async () => {
  await service.stop();
});

const pdfOf = (html: string) =>
  convertToPdf(service.config, html, fontAssets(), { timeoutMs: 30_000 });
const pagesOf = async (html: string) => readPdf(await pdfOf(html));

function different(a: PNG, b: PNG, name: string): number {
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

function matchesGolden(name: string, pages: readonly PdfPage[]): void {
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

const COPY = { kind: 'copy', printedAt: '2026-12-16T08:32:00.000Z', cancelledAt: null } as const;
const CANCELLED = {
  kind: 'cancelled',
  printedAt: null,
  cancelledAt: '2026-12-16T09:05:00.000Z',
} as const;
const two = { lines: FIFTEEN, advice: page().content.advice };

const PAPERS: readonly [string, PageData, typeof IMAGES, number][] = [
  ['a5-short', page(), LOGO_ONLY, 1],
  ['a4-short', page({}, { paper: 'a4' }), LOGO_ONLY, 1],
  ['a5-images', page({ signing: 'image', stamped: true }), IMAGES, 1],
  ['a5-fifteen-lines', page({ content: { lines: FIFTEEN, advice: null } }), LOGO_ONLY, 3],
  [
    'a4-two-pages',
    page({ content: two, mark: COPY }, { paper: 'a4', text: 'large' }),
    LOGO_ONLY,
    2,
  ],
  [
    'a5-long-names',
    page({
      content: { lines: LONG_LINES, advice: null },
      diagnosis: 'التهاب أذن وسطى (يمين، مبدئي)، التهاب جيوب أنفية',
      replacesNumber: '2026-000430',
    }),
    LOGO_ONLY,
    1,
  ],
  ['a5-copy-centre-logo', page({ mark: COPY }, { logo: 'centre' }), LOGO_ONLY, 1],
  ['a5-cancelled', page({ mark: CANCELLED }), LOGO_ONLY, 1],
  [
    'a5-preprinted',
    page({}, { header: 'preprinted', topMm: 45, bottomMm: 25, fileNumber: false }),
    LOGO_ONLY,
    2,
  ],
  ['a5-large-no-logo', page({}, { text: 'large', logo: 'none' }), LOGO_ONLY, 1],
];

describe('a prescription on paper', () => {
  it.each(PAPERS)('%s', async (name, data, images, pages) => {
    const made = await pagesOf(documentHtml(data, images, server));
    if (!UPDATE) expect(made).toHaveLength(pages);
    const { paper } = data.layout;
    const size = paper === 'a5' ? [148, 210] : [210, 297];
    for (const { widthMm, heightMm } of made) expect([widthMm, heightMm]).toEqual(size);
    // Every line is there, once, and no page is without the patient and its own number.
    const all = squash(made.map((p) => p.text).join(' '));
    for (const { drug } of data.content.lines) {
      if (drug?.nameLatin) expect(all).toContain(squash(drug.nameLatin));
    }
    for (const { text } of made) expect(text).toContain('2026-000431');
    matchesGolden(name, made);
  });

  it('says what goes on, what ended and how many there are', async () => {
    const made = await pagesOf(
      documentHtml(page({ content: { lines: FIFTEEN, advice: 'راحة' } }), LOGO_ONLY, server),
    );
    const said = [made[0]?.text ?? '', made.at(-1)?.text ?? ''].map(squash);
    // Either way round: a PDF may write a right-to-left word as it is seen, last letter first.
    const goesOn = /يتبع|عبتي/;
    const signed = /توقيع|عيقوت/;
    expect(said[0]).toMatch(goesOn);
    expect(said[0]).not.toMatch(signed);
    expect(said[1]).toMatch(signed);
    expect(said[1]).not.toMatch(goesOn);
    for (const text of said) expect(text).toContain('15');
  });
});

const FIELDS = [
  { label: 'جهة العمل', value: 'معمل تجريبي' },
  { label: 'رقم التأمين', value: 'A-1001' },
];
const REPORTS: readonly [string, PageData, typeof IMAGES, number][] = [
  [
    'a4-sick-leave',
    report(
      'sick_leave',
      { employer: 'مدرسة النور التجريبية', reason: 'التهاب قصبات حاد' },
      { leave: LEAVE },
      { customFields: FIELDS },
    ),
    LOGO_ONLY,
    1,
  ],
  [
    'a4-sick-leave-long',
    report(
      'sick_leave',
      { reason: LONG_HISTORY, closing: 'يرجى تفضلكم بالعلم.' },
      { leave: LEAVE, visitDay: null },
      { mark: CANCELLED },
    ),
    LOGO_ONLY,
    2,
  ],
  [
    'a4-medical-report',
    report(
      'medical_report',
      {
        addressee: 'من يهمّه الأمر',
        history: HISTORY,
        findings: 'الحرارة 38.2، الصدر سليم.',
        diagnosis: 'التهاب قصبات حاد (مؤكد)',
        recommendation: 'راحة وسوائل ومراجعة بعد أسبوع.',
        closing: 'أُعطي هذا التقرير بناءً على طلب المريضة.',
      },
      {},
      { signing: 'image', stamped: true, replacesNumber: '2026-000430' },
    ),
    IMAGES,
    1,
  ],
  [
    'a4-medical-report-long',
    report(
      'medical_report',
      { addressee: 'من يهمّه الأمر', history: LONG_HISTORY, recommendation: 'راحة.' },
      {},
      { mark: COPY },
    ),
    LOGO_ONLY,
    2,
  ],
  [
    'a4-referral',
    report('referral', {
      addressee: 'د. مثال، اختصاصي أمراض الصدر',
      reason: 'تقييم سعال مستمر',
      summary: HISTORY,
      medications: 'Paracetamol 500 mg: حبة واحدة · 3 مرات يوميًا',
      allergies: 'بنسلين: طفح جلدي (متوسط)',
    }),
    LOGO_ONLY,
    1,
  ],
  [
    'a4-referral-long',
    report('referral', {
      addressee: 'د. مثال، اختصاصي أمراض الصدر',
      reason: 'تقييم سعال مستمر',
      summary: LONG_HISTORY,
      allergies: 'لا حساسية معروفة',
    }),
    LOGO_ONLY,
    2,
  ],
];

describe('a report on paper (slice A-08-05)', () => {
  it.each(REPORTS)('%s', async (name, data, images, pages) => {
    const made = await pagesOf(documentHtml(data, images, server));
    if (!UPDATE) expect(made).toHaveLength(pages);
    for (const { widthMm, heightMm, text } of made) {
      expect([widthMm, heightMm]).toEqual([210, 297]);
      // No page is without its number and its patient.
      expect(text).toContain('2026-000431');
      expect(text).toContain('10233');
    }
    matchesGolden(name, made);
  });
});

describe('the other papers', () => {
  const { clinic, doctor, layout } = page();
  it('the blank sheet names no patient and prints no signature', async () => {
    for (const paper of ['a5', 'a4'] as const) {
      const sheet = { clinic, doctor, layout: { ...layout, paper }, logo: IMAGES.logo };
      const made = await pagesOf(blankSheetHtml(sheet, server));
      expect(made).toHaveLength(1);
      matchesGolden(`${paper}-blank`, made);
    }
  });
  it('the measuring sheet', async () => {
    const made = await pagesOf(measuringSheetHtml('a5', server));
    expect(made).toHaveLength(1);
    matchesGolden('a5-measuring', made);
  });
  it('several papers of two sizes in one print, each on its own', async () => {
    const pages = [
      { page: page(), images: LOGO_ONLY },
      { page: page({ number: '2026-000432' }, { paper: 'a4' }), images: LOGO_ONLY },
    ] as const;
    const made = await pagesOf(documentsHtml(pages, server));
    expect(made.map((p) => [p.widthMm, p.heightMm])).toEqual([
      [148, 210],
      [210, 297],
    ]);
  });
});

describe('the browser prints the same paper', () => {
  let browser: Browser;
  let files: Server;
  let origin: string;
  beforeAll(async () => {
    browser = await chromium.launch();
    files = createServer((req, res) => {
      const font = fontAssets().find((f) => req.url === `/fonts/${f.name}`);
      // The file of ş and ğ comes late, as on a slow line: the page must wait for it.
      const late = font?.name.includes('latin-ext') === true ? 1_500 : 0;
      if (font) {
        res.setHeader('content-type', 'font/woff2');
        setTimeout(() => res.end(font.bytes), late);
      } else res.setHeader('content-type', 'text/html').end('<!doctype html><title>app</title>');
    });
    await new Promise<void>((resolve) => files.listen(0, '127.0.0.1', resolve));
    origin = `http://127.0.0.1:${String((files.address() as AddressInfo).port)}`;
  });
  afterAll(async () => {
    await browser.close();
    files.close();
  });

  it.each([
    ['one page', page({ signing: 'image', stamped: true }), IMAGES],
    ['two pages', page({ content: { lines: FIFTEEN, advice: null } }), LOGO_ONLY],
    [
      'a Turkish name, its letters’ file late',
      page({ content: { lines: [free('Öksürük Şurubu ğış', 'مرة يوميًا')], advice: null } }),
      LOGO_ONLY,
    ],
  ] as const)('%s', async (_name, data, images) => {
    const html = documentHtml(data, images, { fontCss: fontCss((n) => `${origin}/fonts/${n}`) });
    const tab = await browser.newPage();
    await tab.goto(origin);
    await tab.setContent(html, { waitUntil: 'load' });
    await tab.waitForFunction(READY_EXPRESSION);
    const printed = await readPdf(
      await tab.pdf({ printBackground: true, preferCSSPageSize: true }),
    );
    const kept = await pagesOf(documentHtml(data, images, server));
    expect(printed.map((p) => squash(p.text))).toEqual(kept.map((p) => squash(p.text)));
    printed.forEach(({ png }, i) => {
      const other = kept[i]?.png;
      if (!other) throw new Error('a page less');
      expect(different(other, png, `parity-${String(i)}`)).toBeLessThanOrEqual(DIFFERENT_SHARE);
    });
    await tab.close();
  });
});

describe('the PDF service', () => {
  it('loads nothing by address, whatever the page asks for', async () => {
    let asked = 0;
    const canary = createServer((_req, res) => {
      asked += 1;
      res.end('x');
    });
    await new Promise<void>((resolve) => canary.listen(0, '0.0.0.0', resolve));
    const url = `http://canary.test:${String((canary.address() as AddressInfo).port)}`;
    // A page without our policy, as if a template had let one through.
    const made = await pagesOf(
      `<!doctype html><title>x</title><img src="${url}/a.png"><link rel="stylesheet" href="${url}/b.css"><iframe src="file:///etc/passwd"></iframe><p>نص</p><script>document.documentElement.dataset.ready='true';fetch('${url}/c').catch(()=>{})</script>`,
    );
    canary.close();
    expect(asked).toBe(0);
    // A paper came back, and nothing of the service's own files is on it.
    expect(made).toHaveLength(1);
    expect(made[0]?.text).not.toContain('root:');
  });

  it('refuses a caller without the password, and the error quotes nothing', async () => {
    const wrong = { ...service.config, password: 'wrong' };
    const html = documentHtml(
      page({ content: { lines: [free(LONG_NAME, 'سر')], advice: null } }),
      null,
      server,
    );
    const failed = convertToPdf(wrong, html, fontAssets(), { timeoutMs: 5000 });
    await expect(failed).rejects.toThrow(PdfServiceError);
    await expect(failed).rejects.toThrow(/^the PDF service answered 401$/);
  });

  it('keeps no name and no drug in the file’s metadata', async () => {
    const pdf = (
      await pdfOf(
        documentHtml(page({ content: { lines: THREE, advice: null } }), LOGO_ONLY, server),
      )
    ).toString('latin1');
    const info = /\/Title\s*(<[0-9A-Fa-f]*>|\((?:[^()\\]|\\.)*\))/.exec(pdf)?.[1] ?? '';
    const title = info.startsWith('<')
      ? Buffer.from(info.slice(5, -1), 'hex').swap16().toString('utf16le')
      : info;
    expect(title).toContain('2026-000431');
    expect(title).not.toContain('Paracetamol');
    expect(pdf).not.toContain('Paracetamol');
  });
});
