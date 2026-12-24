// Renders one page of a doctor's paper sent as a PDF (spec A-11a criterion 1, gap 20), in a worker
// thread of its own: PDFium is WebAssembly, so a hostile file reaches neither the process's memory
// nor its files, and the parent ends a worker that takes too long. `page` 0 opens the file only and
// answers how many pages it has. An encrypted or broken file answers `null`, and so does one that
// needs more memory than MAX_MEMORY: a file of 2 KB can unpack to gigabytes, and the thread's own
// limits count JavaScript's memory only.
import { parentPort, workerData } from 'node:worker_threads';
import { PDFiumLibrary } from '@hyzyla/pdfium';

export interface PdfJob {
  readonly bytes: Uint8Array;
  readonly page: number;
}
export interface PdfPage {
  readonly pages: number;
  readonly width: number;
  readonly height: number;
  /** RGBA. */
  readonly data: Uint8Array;
}

/** 216 dpi, and less for a sheet larger than this. */
const SCALE = 3;
const MAX_SIDE_PX = 2400;

const MAX_MEMORY = 256 * 1024 * 1024;
const PAGE_BYTES = 65_536;

/** PDFium asks for memory through this alone; refused, its work ends as a file that does not open. */
function capMemory(): void {
  const { Memory } = (globalThis as unknown as { WebAssembly: { Memory: { prototype: Memory } } })
    .WebAssembly;
  const grow = Reflect.get(Memory.prototype, 'grow') as Memory['grow'];
  Memory.prototype.grow = function (this: Memory, pages: number) {
    if (this.buffer.byteLength + pages * PAGE_BYTES > MAX_MEMORY) throw new RangeError();
    return Reflect.apply(grow, this, [pages]);
  };
}
/** What is used of `WebAssembly.Memory`, which Node's own types leave out. */
interface Memory {
  readonly buffer: ArrayBuffer;
  grow(pages: number): number;
}

async function run({ bytes, page }: PdfJob): Promise<PdfPage | null> {
  capMemory();
  const library = await PDFiumLibrary.init();
  try {
    const document = await library.loadDocument(bytes);
    const pages = document.getPageCount();
    if (page === 0) return { pages, width: 0, height: 0, data: new Uint8Array() };
    if (page > pages) return null;
    const sheet = document.getPage(page - 1);
    const { originalWidth, originalHeight } = sheet.getOriginalSize();
    const scale = Math.min(SCALE, MAX_SIDE_PX / Math.max(originalWidth, originalHeight, 1));
    const { width, height, data } = await sheet.render({ scale, render: 'bitmap' });
    return { pages, width, height, data };
  } catch {
    // PDFium's words may quote the file: only that it does not open is said.
    return null;
  }
}

parentPort?.postMessage(await run(workerData as PdfJob));
