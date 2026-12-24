// What a paper is and how the platform looks at it (spec A-11a criterion 1, gap 20): the type by its
// content, a PDF opened to count its pages, and one page as a JPEG made here, so the reviewer's
// browser never opens the doctor's own bytes. PDFs are read in a worker thread (pdf-worker.ts).
import { Worker } from 'node:worker_threads';
import { type FileType, VERIFICATION_RULES } from '@shifa/contracts';
import sharp from 'sharp';
import { IMAGE_OPTIONS, inspect, sniff } from '../files/index.ts';
import type { PdfJob, PdfPage } from './pdf-worker.ts';

const PDF_SECONDS = 20;
const VIEW_PX = 2400;
/** The bundle's worker stands beside main.js; from source it is the .ts file. */
const WORKER = new URL(
  import.meta.url.endsWith('.ts') ? './pdf-worker.ts' : './pdf-worker.js',
  import.meta.url,
);

function readPdf(bytes: Buffer, page: number): Promise<PdfPage | null> {
  return new Promise((resolve) => {
    const job: PdfJob = { bytes: new Uint8Array(bytes), page };
    const worker = new Worker(WORKER, {
      workerData: job,
      // Nothing of the process is handed over, and what the library prints is not logged.
      env: {},
      execArgv: [],
      stdout: true,
      stderr: true,
      resourceLimits: { maxOldGenerationSizeMb: 256 },
    });
    const done = (answer: PdfPage | null) => {
      clearTimeout(timer);
      resolve(answer);
      void worker.terminate();
    };
    const timer = setTimeout(() => {
      done(null);
    }, PDF_SECONDS * 1000);
    worker.once('message', (answer: PdfPage | null) => {
      done(answer);
    });
    worker.once('error', () => {
      done(null);
    });
    worker.once('exit', () => {
      done(null);
    });
  });
}

/** The type and pages of `bytes`, or null when they are no paper the platform can look at. */
export async function paperOf(bytes: Buffer): Promise<{ mime: FileType; pages: number } | null> {
  if (sniff(bytes) !== 'application/pdf') {
    const found = await inspect(bytes);
    return found && { mime: found.mime, pages: 1 };
  }
  const read = await readPdf(bytes, 0);
  const pages = read?.pages ?? 0;
  if (pages < 1 || pages > VERIFICATION_RULES.paperMaxPages) return null;
  return { mime: 'application/pdf', pages };
}

/** Page `page` of a kept paper as a JPEG without metadata, or null when it does not render. */
export async function paperPage(
  bytes: Buffer,
  mime: FileType,
  page: number,
): Promise<Buffer | null> {
  const sheet = mime === 'application/pdf' ? await readPdf(bytes, page) : null;
  if (mime === 'application/pdf' && !sheet) return null;
  const image = sheet
    ? sharp(sheet.data, { raw: { width: sheet.width, height: sheet.height, channels: 4 } })
    : sharp(bytes, IMAGE_OPTIONS).autoOrient();
  try {
    return await image
      .resize({ width: VIEW_PX, height: VIEW_PX, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 85 })
      .toBuffer();
  } catch {
    return null;
  }
}
