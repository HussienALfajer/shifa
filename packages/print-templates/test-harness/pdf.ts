// What a PDF looks like and says, read with PDFium (the engine Chrome shows PDFs with), so no tool
// has to be installed: each page as pixels at 96 dots an inch and as text.
import { PDFiumLibrary } from '@hyzyla/pdfium';
import { PNG } from 'pngjs';

/** 72 points an inch at scale 1. */
const SCALE = 96 / 72;

export interface PdfPage {
  readonly widthMm: number;
  readonly heightMm: number;
  readonly text: string;
  readonly png: PNG;
}

export async function readPdf(pdf: Uint8Array): Promise<PdfPage[]> {
  const library = await PDFiumLibrary.init();
  try {
    const document = await library.loadDocument(pdf);
    const pages: PdfPage[] = [];
    for (const page of document.pages()) {
      const { originalWidth, originalHeight } = page.getOriginalSize();
      const drawn = await page.render({ scale: SCALE });
      const png = new PNG({ width: drawn.width, height: drawn.height });
      png.data = Buffer.from(drawn.data);
      const mm = (points: number) => Math.round((points / 72) * 25.4);
      pages.push({
        widthMm: mm(originalWidth),
        heightMm: mm(originalHeight),
        text: page.getText(),
        png,
      });
    }
    document.destroy();
    return pages;
  } finally {
    library.destroy();
  }
}

/**
 * Text to look for in a PDF: the marks that isolate a run, the spaces and the ligatures' joined
 * forms are how a PDF writes it, not what it says.
 */
export const squash = (text: string): string =>
  text
    .normalize('NFKC')
    .replace(/\p{Cf}|\p{Mn}|\s/gu, '')
    .replace(/ـ/gu, '');
