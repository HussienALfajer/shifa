// A document printed from a page of its own (A-05's ticket print path, shared with A-06-12's
// receipts, invoice and Z report; gap 34): a hidden iframe holding the app's stylesheets,
// Vazirmatn (ADR-0034; the print family's first font, loaded here only) and the paper's `@page`,
// so the app's own print rules never meet it. On a roll the page is as long as the document,
// measured once its styles and fonts have loaded. With Chrome started with `--kiosk-printing` it
// prints at once to the default printer (docs/process/ticket-printing.md), and the printer driver
// rasterizes the joined Arabic letters; otherwise the print dialog opens, sized to the paper. The
// page is removed once printing returns.

import arabic400 from '@fontsource/vazirmatn/files/vazirmatn-arabic-400-normal.woff2?url';
import arabic600 from '@fontsource/vazirmatn/files/vazirmatn-arabic-600-normal.woff2?url';
import arabic700 from '@fontsource/vazirmatn/files/vazirmatn-arabic-700-normal.woff2?url';
import latin400 from '@fontsource/vazirmatn/files/vazirmatn-latin-400-normal.woff2?url';
import latin600 from '@fontsource/vazirmatn/files/vazirmatn-latin-600-normal.woff2?url';
import latin700 from '@fontsource/vazirmatn/files/vazirmatn-latin-700-normal.woff2?url';
import { ticketHeightMm } from '@shifa/ui';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

/** How long the page waits for its stylesheets and fonts before printing anyway. */
const LOAD_WAIT_MS = 1500;

const LATIN =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';
const ARABIC =
  'U+0600-06FF, U+0750-077F, U+0870-088E, U+0890-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC';

/** Vazirmatn's faces (OFL-1.1, `@fontsource/vazirmatn`), Arabic and Latin, 400/600/700. */
function vazirmatnCss(): string {
  const faces: [string, number, string][] = [
    [arabic400, 400, ARABIC],
    [arabic600, 600, ARABIC],
    [arabic700, 700, ARABIC],
    [latin400, 400, LATIN],
    [latin600, 600, LATIN],
    [latin700, 700, LATIN],
  ];
  return faces
    .map(
      ([url, weight, range]) =>
        `@font-face { font-family: 'Vazirmatn'; font-style: normal; font-weight: ${String(weight)}; font-display: block; src: url(${url}) format('woff2'); unicode-range: ${range}; }`,
    )
    .join('\n');
}

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/** Resolves once every stylesheet link of `doc` has loaded (or failed), or after `ms`. */
function stylesLoaded(doc: Document, ms: number): Promise<unknown> {
  const links = [...doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')];
  const each = links.map(
    (link) =>
      new Promise<void>((resolve) => {
        if (link.sheet) {
          resolve();
          return;
        }
        link.addEventListener('load', () => {
          resolve();
        });
        link.addEventListener('error', () => {
          resolve();
        });
      }),
  );
  return Promise.race([Promise.all(each), wait(ms)]);
}

/** Resolves once every picture of `doc` can be drawn (or failed), or after `ms`. */
function picturesReady(doc: Document, ms: number): Promise<unknown> {
  const pictures = [...doc.querySelectorAll('img')];
  if (pictures.length === 0) return Promise.resolve();
  const each = pictures.map((picture) => picture.decode().catch(() => undefined));
  return Promise.race([Promise.all(each), wait(ms)]);
}

export interface PrintOptions {
  /** Prints the page's window; `win.print()` by default (tests pass their own). */
  print?: (win: Window) => void;
  /** Asked once the page is laid out, which takes a moment: false when who asked has left. */
  stillHere?: () => boolean;
}

export interface PrintDocument {
  /** The page's title (the print job's name). */
  title: string;
  node: ReactNode;
  /** The drawn document's `data-slot`, measured for a roll's length. */
  slot: string;
  /** The shortest page on a roll, in millimetres: a document measured before layout is never cut. */
  minMm: number;
  /** The `@page` stylesheet for the measured length in millimetres. */
  css: (lengthMm: number) => string;
  /** The frame's width while laid out off screen (wide enough for the paper). */
  frameWidth?: string;
}

/** Prints one document from its own page; resolves when printing returned, or who asked has left. */
export async function printPage(
  { title, node, slot, minMm, css, frameWidth = '120mm' }: PrintDocument,
  {
    print = (win) => {
      win.print();
    },
    stillHere = () => true,
  }: PrintOptions = {},
): Promise<void> {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  // Off screen but laid out, so the document has a height to measure.
  frame.style.position = 'fixed';
  frame.style.insetInlineStart = '-10000px';
  frame.style.top = '0';
  frame.style.width = frameWidth;
  frame.style.height = '400mm';
  frame.style.border = '0';
  document.body.append(frame);
  try {
    const win = frame.contentWindow;
    const doc = frame.contentDocument;
    if (!win || !doc) throw new Error('the print page did not open');
    doc.documentElement.lang = 'ar';
    doc.documentElement.dir = 'rtl';
    doc.title = title;
    for (const sheet of document.querySelectorAll('link[rel="stylesheet"], style')) {
      doc.head.append(doc.importNode(sheet, true));
    }
    const fonts = doc.createElement('style');
    fonts.textContent = vazirmatnCss();
    doc.head.append(fonts);
    const host = doc.createElement('div');
    doc.body.append(host);
    const root = createRoot(host);
    flushSync(() => {
      root.render(node);
    });
    try {
      await stylesLoaded(doc, LOAD_WAIT_MS);
      if ('fonts' in doc) {
        // Ask for the faces outright: `fonts.ready` can settle before layout has requested them,
        // and the document would then be measured and printed in the fallback font.
        const faces = Promise.all(
          ['400', '600', '700'].map((weight) => doc.fonts.load(`${weight} 1em Vazirmatn`, 'رقم 0')),
        ).then(() => doc.fonts.ready);
        await Promise.race([faces.catch(() => undefined), wait(LOAD_WAIT_MS)]);
      }
      await picturesReady(doc, LOAD_WAIT_MS);
      const drawn = doc.querySelector(`[data-slot="${slot}"]`);
      const length = Math.max(minMm, drawn ? ticketHeightMm(drawn) : 0);
      const page = doc.createElement('style');
      page.textContent = css(length);
      doc.head.append(page);
      if (!stillHere()) return;
      win.focus();
      print(win);
    } finally {
      root.unmount();
    }
  } finally {
    frame.remove();
  }
}
