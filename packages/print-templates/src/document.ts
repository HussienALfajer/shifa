// An issued document or a preview as one HTML page: the same for the browser that prints it and for
// the PDF kept on the server (ADR-0034, ADR-0058; spec A-08 criteria 22, 23).
import type { PageData, PageImages } from '@shifa/contracts';
import { type PageOptions, pageHtml, type Sheet } from './parts.ts';
import { prescriptionSheet } from './prescription.ts';
import { KIND_TEXT } from './text.ts';

export interface PrintedPage {
  readonly page: PageData;
  /** Null: the pictures could not be read, and the page is drawn without them. */
  readonly images: PageImages | null;
}

function sheetOf({ page, images }: PrintedPage): Sheet {
  // The reports' papers come with A-08-05.
  if (page.kind !== 'prescription') throw new Error(`no print template for ${page.kind}`);
  return prescriptionSheet(page, images);
}

/** «وصفة 2026-000123»: never a name, a drug or a diagnosis. */
const titleOf = ({ kind, number }: PageData): string =>
  number === null ? KIND_TEXT[kind] : `${KIND_TEXT[kind]} ${number}`;

/** One document, or a patient's papers printed together (improvement 18). */
export function documentsHtml(
  pages: readonly [PrintedPage, ...PrintedPage[]],
  options: PageOptions,
): string {
  const title = pages.length === 1 ? titleOf(pages[0].page) : 'أوراق';
  return pageHtml(title, pages.map(sheetOf), options);
}

export const documentHtml = (page: PageData, images: PageImages | null, options: PageOptions) =>
  documentsHtml([{ page, images }], options);
