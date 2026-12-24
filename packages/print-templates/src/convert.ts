// One page to PDF through the internal PDF service (Gotenberg 8, ADR-0034): the page and the font's
// files go in the request, nothing is fetched by address, and the service keeps nothing. Errors
// name a status and never what was sent.
import type { PageAsset } from './node.ts';
import { READY_EXPRESSION } from './pages-script.ts';

export interface PdfServiceConfig {
  /** Internal address of the service. */
  readonly url: string;
  readonly username: string;
  readonly password: string;
}

export class PdfServiceError extends Error {
  override name = 'PdfServiceError';
}

/** More than any paper of ours; a broken page must not fill the memory. */
const MAX_BYTES = 10 * 1024 * 1024;
const PDF_START = Buffer.from('%PDF-');

export async function convertToPdf(
  { url, username, password }: PdfServiceConfig,
  html: string,
  assets: readonly PageAsset[],
  { timeoutMs }: { timeoutMs: number },
): Promise<Buffer> {
  const body = new FormData();
  body.append('files', new Blob([html], { type: 'text/html' }), 'index.html');
  for (const { name, bytes } of assets) {
    body.append('files', new Blob([new Uint8Array(bytes)], { type: 'font/woff2' }), name);
  }
  body.append('waitForExpression', READY_EXPRESSION);
  body.append('printBackground', 'true');
  body.append('preferCssPageSize', 'true');
  let response: Response;
  let pdf: Buffer;
  try {
    response = await fetch(new URL('/forms/chromium/convert/html', url), {
      method: 'POST',
      body,
      headers: {
        authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`,
      },
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
    // Counted as it comes: an answer without a length must not fill the memory either.
    const parts: Uint8Array[] = [];
    let size = 0;
    const answered = response.body as AsyncIterable<Uint8Array> | null;
    for await (const part of answered ?? []) {
      size += part.length;
      if (size > MAX_BYTES) throw new PdfServiceError('the PDF is too large');
      parts.push(part);
    }
    pdf = Buffer.concat(parts);
  } catch (err) {
    if (err instanceof PdfServiceError) throw err;
    throw new PdfServiceError('the PDF service did not answer');
  }
  // Its error text may quote the page: the status alone is told.
  if (!response.ok)
    throw new PdfServiceError(`the PDF service answered ${String(response.status)}`);
  if (!pdf.subarray(0, PDF_START.length).equals(PDF_START)) {
    throw new PdfServiceError('the PDF service answered no PDF');
  }
  return pdf;
}
