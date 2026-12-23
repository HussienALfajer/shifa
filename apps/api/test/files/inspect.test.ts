// A-07 criterion 23 (slice A-07-08): what a file is, by its content only; a damaged image, a
// decompression bomb and every other type are refused; the thumbnail is upright, small and carries
// none of the original's metadata.
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { inspect, sniff } from '../../src/modules/files/inspect.ts';
import { pdfPages } from '../../src/modules/files/pdf-pages.ts';
import { largePng, pdf, png, turnedJpeg, webp } from './support.ts';

const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>');
const HEIC = Buffer.concat([
  Buffer.from([0, 0, 0, 24]),
  Buffer.from('ftypheic\0\0\0\0mif1heic', 'latin1'),
  Buffer.alloc(64),
]);

describe('the type by content', () => {
  it('knows the four accepted types', async () => {
    expect(sniff(await png())).toBe('image/png');
    expect(sniff(await webp())).toBe('image/webp');
    expect(sniff(await turnedJpeg())).toBe('image/jpeg');
    expect(sniff(pdf())).toBe('application/pdf');
  });

  it('refuses everything else: HEIC, SVG, HTML, GIF, a program, a PDF not at the start', async () => {
    const others = [
      HEIC,
      SVG,
      Buffer.from('<!doctype html><script>1</script>'),
      Buffer.from('GIF89a........'),
      Buffer.from('MZ........'),
      Buffer.from(' %PDF-1.4'),
      Buffer.from('RIFF....WAVEfmt '),
      Buffer.from([0xff]),
    ];
    for (const bytes of others) expect(await inspect(bytes)).toBeNull();
  });
});

describe('images', () => {
  it('a turned photo keeps its shown size; its thumbnail is upright and bare', async () => {
    const found = await inspect(await turnedJpeg());
    expect(found).toMatchObject({ mime: 'image/jpeg', width: 40, height: 90, pages: null });
    const thumbnail = await sharp(found?.thumbnail ?? Buffer.alloc(0)).metadata();
    expect(thumbnail).toMatchObject({ format: 'jpeg', width: 40, height: 90 });
    expect(thumbnail.orientation).toBeUndefined();
    expect(thumbnail.exif).toBeUndefined();
  });

  it('a large one gets a thumbnail of 320 px at most', async () => {
    const found = await inspect(await largePng());
    expect(found).toMatchObject({ width: 1000, height: 900 });
    expect(await sharp(found?.thumbnail ?? Buffer.alloc(0)).metadata()).toMatchObject({
      width: 320,
      height: 288,
    });
  });

  it('one cut short, or of too many pixels, is refused', async () => {
    const whole = await largePng();
    expect(await inspect(whole.subarray(0, whole.length / 2))).toBeNull();
    expect(await inspect(await png(6000, 5100))).toBeNull();
  });

  it('one that must be held whole to be decoded is refused sooner', async () => {
    const wide = sharp({ create: { width: 5400, height: 5400, channels: 3, background: '#357' } });
    const plain = await wide.clone().jpeg().toBuffer();
    const progressive = await wide.clone().jpeg({ progressive: true }).toBuffer();
    expect(await inspect(plain)).toMatchObject({ width: 5400 });
    expect(await inspect(progressive)).toBeNull();
    const small = await sharp(plain).resize(2560).jpeg({ progressive: true }).toBuffer();
    expect(await inspect(small)).toMatchObject({ width: 2560 });
  });
});

const file = (...objects: string[]) => Buffer.from(['%PDF-1.5', ...objects, '%%EOF'].join('\n'));

describe('PDF pages', () => {
  it('reads the count the file states plainly', () => {
    expect(pdfPages(pdf(12))).toBe(12);
    const linearised = (length: number) =>
      file(`1 0 obj << /Linearized 1 /L ${String(length).padStart(4, '0')} /N 7 >> endobj`);
    const { length } = linearised(0);
    expect(pdfPages(linearised(length))).toBe(7);
    // Changed since: its first dictionary no longer speaks for it.
    expect(pdfPages(linearised(length - 1))).toBeNull();
  });

  it('believes the root of the page tree only, whatever it holds', () => {
    const child = '4 0 obj << /Type /Pages /Parent 2 0 R /Count 10 /Kids [5 0 R] >> endobj';
    const root = '2 0 obj << /Type /Pages /Resources << /F <</A <3e3e>>> >> /Count 120 >> endobj';
    expect(pdfPages(file(child, root))).toBe(120);
    expect(pdfPages(file(root, child))).toBe(120);
    expect(pdfPages(file(child))).toBeNull();
  });

  it('says nothing where there is a doubt: two roots that disagree, no count, nonsense', () => {
    const root = (count: number) => `<< /Type /Pages /Count ${String(count)} >>`;
    expect(pdfPages(file(root(12), root(12)))).toBe(12);
    expect(pdfPages(file(root(12), root(3)))).toBeNull();
    expect(pdfPages(file('/Type /Pages /Count 4'))).toBeNull();
    expect(pdfPages(file('<< /Type /Pages /Resources << /Count 4 >> >>'))).toBeNull();
    expect(pdfPages(Buffer.from('%PDF-1.7\nstream'))).toBeNull();
    expect(pdfPages(pdf(0))).toBeNull();
    expect(pdfPages(pdf(999_999))).toBeNull();
  });

  it('stays fast on 20 MB made to slow it down', () => {
    const hostile = [
      '<<>>'.repeat(5_000_000),
      '<</Type/Pages>>'.repeat(1_300_000),
      `${'<<'.repeat(5000)}/Type/Pages${'>'.repeat(5000)}`.repeat(1_000),
      `/Type/Pages${'<'.repeat(30_000)}`.repeat(600),
      '<<'.repeat(5_000_000),
      '/Linearized'.repeat(900_000),
      `<< /Type /Pages ${'/Count  '.repeat(1_200_000)}>>`,
      `<<${'/Type '.repeat(1_600_000)}>>`,
    ];
    for (const body of hostile) {
      const from = performance.now();
      expect(pdfPages(Buffer.from(`%PDF-1.4\n${body}`))).toBeNull();
      expect(performance.now() - from).toBeLessThan(1000);
    }
  });
});
