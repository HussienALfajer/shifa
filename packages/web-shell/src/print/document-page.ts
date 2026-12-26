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
import {
  blankSheetHtml,
  documentHtml,
  documentsHtml,
  fontCss,
  measuringSheetHtml,
  type PageOptions,
  type PagePoster,
  type PrintedPage,
  pagePosterHtml,
  posterHtml,
  type ReportPaper,
  reportHtml,
  type StatementPaper,
  statementHtml,
} from '@shifa/print-templates';

type BlankSheet = Schemas['BlankSheet'];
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

const options = (): PageOptions => ({ fontCss: fontCss(fontUrl) });

/** The paper as one HTML page; throws for a kind that has no template yet. */
export const paperHtml = (page: PageData, images: PageImages | null): string =>
  documentHtml(page, images, options());
/** Several papers one after another: one press of the printer's window for all (A-08-08). */
export const papersHtml = (papers: readonly [PrintedPage, ...PrintedPage[]]): string =>
  documentsHtml(papers, options());
/** «ورقة وصفة فارغة», as many as asked for. */
export const blankHtml = (sheet: BlankSheet, copies = 1): string =>
  blankSheetHtml(sheet, options(), copies);
/** A report of the clinic as the server's PDF lays it out, without the logo (A-12-05). */
export const reportPaperHtml = (paper: ReportPaper): string => reportHtml(paper, null, options());
/** A doctor's monthly statement (A-12-06). */
export const statementPaperHtml = (paper: StatementPaper): string =>
  statementHtml(paper, options());

/** The poster by which patients turn the clinic's messages on (A-09-05), its phone as it is read. */
export const posterPaperHtml = (
  invite: Schemas['OptInPoster'],
  stopWord: string,
  paper: 'a5' | 'a4',
): string => posterHtml(invite, stopWord, paper, options());
/** The measuring sheet for paper printed beforehand. */
export const measureHtml = (paper: 'a5' | 'a4'): string => measuringSheetHtml(paper, options());
/** The poster whose code opens the clinic's page or one doctor's (A-11a-03). */
export const posterPaper = (poster: PagePoster): string => pagePosterHtml(poster, options());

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
    // Between two documents a frame has one without its root yet.
    const root = doc?.documentElement as HTMLElement | null | undefined;
    if (doc !== undefined && root?.dataset['ready'] === 'true') return doc;
    if (signal?.aborted === true || Date.now() >= until) throw new Error('paper not laid out');
    await new Promise((resolve) => {
      setTimeout(resolve, LOOK_MS);
    });
  }
}

/**
 * Prints a paper from a hidden page, which is then removed; throws when it was not printed. Laying
 * it out takes a moment: nothing opens once `stillHere` says that who asked has left.
 */
export async function printHtml(
  html: string,
  stillHere: () => boolean = () => true,
): Promise<void> {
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
    if (!stillHere()) return;
    win.focus();
    win.print();
  } finally {
    frame.remove();
  }
}

export const printDocument = async (
  page: PageData,
  images: PageImages | null,
  stillHere?: () => boolean,
): Promise<void> => printHtml(paperHtml(page, images), stillHere);
