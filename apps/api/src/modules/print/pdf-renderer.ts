// A page as a PDF, made by the internal service from the templates the browser prints with (ADR-0034,
// ADR-0058; slice A-08-04). The font's files are read at the start, so a build without them does not
// run. Nothing of a page is logged or kept here.
import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { PageData, PageImages } from '@shifa/contracts';
import { documentHtml, type ReportPaper, reportHtml } from '@shifa/print-templates';
import {
  convertToPdf,
  fontAssets,
  type PdfServiceConfig,
  PdfServiceError,
  SERVER_FONT_CSS,
} from '@shifa/print-templates/node';

export const PDF_SERVICE = Symbol('PDF_SERVICE');
/** `{}`: no service is configured. */
export interface PdfService {
  readonly config?: PdfServiceConfig | undefined;
}

/** Below the 30 s a request may take. */
const TIMEOUT_MS = 20_000;

@Injectable()
export class PdfRenderer {
  readonly #config: PdfServiceConfig | undefined;
  readonly #fonts = fontAssets();

  constructor(@Inject(PDF_SERVICE) { config }: PdfService) {
    this.#config = config;
  }

  get configured(): boolean {
    return this.#config !== undefined;
  }

  /** 503 while there is no service, or it does not answer. */
  render(page: PageData, images: PageImages): Promise<Buffer> {
    return this.#pdf(documentHtml(page, images, { fontCss: SERVER_FONT_CSS }));
  }

  /** A report on the clinic's letterhead (A-12-03); the same 503. */
  report(paper: ReportPaper, logo: string | null): Promise<Buffer> {
    return this.#pdf(reportHtml(paper, logo, { fontCss: SERVER_FONT_CSS }));
  }

  async #pdf(html: string): Promise<Buffer> {
    if (!this.#config) throw new ServiceUnavailableException();
    try {
      return await convertToPdf(this.#config, html, this.#fonts, { timeoutMs: TIMEOUT_MS });
    } catch (err) {
      if (err instanceof PdfServiceError) {
        throw new ServiceUnavailableException(undefined, { cause: err });
      }
      throw err;
    }
  }
}
