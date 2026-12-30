// An issued document or a preview as one HTML page: the same for the browser that prints it and for
// the PDF kept on the server (ADR-0034, ADR-0058; spec A-08 criteria 22, 23).
import type { PageData, PageImages } from '@shifa/contracts';
import { consentSheet } from './consent-page.ts';
import { mouthSheet } from './mouth-page.ts';
import { offerSheet } from './offer-page.ts';
import { type PageOptions, pageHtml, type Sheet } from './parts.ts';
import { prescriptionSheet } from './prescription.ts';
import { reportSheet } from './report.ts';
import { KIND_TEXT } from './text.ts';

export interface PrintedPage {
  readonly page: PageData;
  /** Null: the pictures could not be read, and the page is drawn without them. */
  readonly images: PageImages | null;
}

function sheetOf({ page, images }: PrintedPage): Sheet {
  if (page.kind === 'prescription') return prescriptionSheet(page, images);
  if (page.kind === 'dental_chart') {
    if (page.mouth === null) throw new Error('a dental_chart without its mouth');
    return mouthSheet(page, page.mouth, images);
  }
  if (page.kind === 'dental_offer') {
    if (page.offer === null) throw new Error('a dental_offer without its plan');
    return offerSheet(page, page.offer, images);
  }
  if (page.kind === 'dental_consent') {
    if (page.consent === null) throw new Error('a dental_consent without its text');
    return consentSheet(page, page.consent, images);
  }
  // A paper of a report without its words would print as a true one.
  if (page.report === null) throw new Error(`a ${page.kind} without its content`);
  return reportSheet(page, page.kind, page.report, images);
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
