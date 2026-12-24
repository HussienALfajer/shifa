// An issued document printed from the browser (slice A-08-06; ADR-0034, ADR-0058; spec A-08 criteria
// 21, 23, 44): the paper of `@shifa/print-templates`, the same HTML the server's PDF is made from, in
// a page of its own. The page lays itself out (its pages, «يتبع في الصفحة 2») and says when it is
// ready; a page that never says so is not printed: a cut paper must not leave the printer.
import arabic400 from '@fontsource/vazirmatn/files/vazirmatn-arabic-400-normal.woff2?url';
import arabic700 from '@fontsource/vazirmatn/files/vazirmatn-arabic-700-normal.woff2?url';
import latin400 from '@fontsource/vazirmatn/files/vazirmatn-latin-400-normal.woff2?url';
import latin700 from '@fontsource/vazirmatn/files/vazirmatn-latin-700-normal.woff2?url';
import latinExt400 from '@fontsource/vazirmatn/files/vazirmatn-latin-ext-400-normal.woff2?url';
import latinExt700 from '@fontsource/vazirmatn/files/vazirmatn-latin-ext-700-normal.woff2?url';
import type { Schemas } from '@shifa/api-client-ts';
import { documentHtml, fontCss } from '@shifa/print-templates';

export type PageData = Schemas['PageData'];
export type PageImages = Schemas['PageImages'];

const FONTS: Readonly<Record<string, string>> = {
  'vazirmatn-arabic-400-normal.woff2': arabic400,
  'vazirmatn-arabic-700-normal.woff2': arabic700,
  'vazirmatn-latin-400-normal.woff2': latin400,
  'vazirmatn-latin-700-normal.woff2': latin700,
  'vazirmatn-latin-ext-400-normal.woff2': latinExt400,
  'vazirmatn-latin-ext-700-normal.woff2': latinExt700,
};
/** Whole addresses: the page has none of its own to start from. */
const fontUrl = (name: string): string =>
  new URL(FONTS[name] ?? '', globalThis.document.baseURI).href;

/** The paper as one HTML page; throws for a kind that has no template yet. */
export const paperHtml = (page: PageData, images: PageImages | null): string =>
  documentHtml(page, images, { fontCss: fontCss(fontUrl) });

/** How long a page may take to lay itself out, its fonts loaded for the first time. */
export const LAYOUT_WAIT_MS = 15_000;
const LOOK_MS = 50;

/** The document in `frame` once its pages are laid out. */
export async function laidOut(
  frame: HTMLIFrameElement,
  signal?: AbortSignal,
  waitMs = LAYOUT_WAIT_MS,
): Promise<Document> {
  const until = Date.now() + waitMs;
  for (;;) {
    const doc = frame.contentWindow?.document;
    if (doc?.documentElement.dataset['ready'] === 'true') return doc;
    if (signal?.aborted === true || Date.now() >= until) throw new Error('paper not laid out');
    await new Promise((resolve) => {
      setTimeout(resolve, LOOK_MS);
    });
  }
}

/** Prints the paper from a hidden page, which is then removed; throws when it was not printed. */
export async function printDocument(page: PageData, images: PageImages | null): Promise<void> {
  const html = paperHtml(page, images);
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  // Off the screen but laid out: the page measures itself.
  Object.assign(frame.style, {
    position: 'fixed',
    insetInlineStart: '-10000px',
    top: '0',
    width: '240mm',
    height: '320mm',
    border: '0',
  });
  frame.srcdoc = html;
  document.body.append(frame);
  try {
    await laidOut(frame);
    const win = frame.contentWindow;
    if (win === null) throw new Error('the print page did not open');
    win.focus();
    win.print();
  } finally {
    frame.remove();
  }
}
