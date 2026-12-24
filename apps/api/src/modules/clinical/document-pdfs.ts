// The PDF kept with every issued document (spec A-08 criterion 22; ADR-0058; slice A-08-04), made
// after the document is issued, from what was frozen, and stored encrypted as every file. Issuing
// and printing never wait for it. Each clinic's copies are made one after another, for that clinic
// alone: rows of others cannot be seen from here. One that fails is tried again later, by a timer
// and by the clinic's next issue, opening or print, whichever comes first, in any process. The page
// goes to nobody but the store, so no read row is written. Logs carry ids only.
import { type BeforeApplicationShutdown, Inject, Injectable, Logger } from '@nestjs/common';
import { PdfServiceError } from '@shifa/print-templates/node';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { describeError } from '../../platform/errors.ts';
import { StoredFiles } from '../files/index.ts';
import { PdfRenderer } from '../print/index.ts';
import { claimPdf, namePdf, nextPdfAt, type OwedPdf, putOffPdf } from './document-copies-store.ts';
import { DocumentPictures, pageOf, picturesOf } from './document-paper.ts';
import { findDocument } from './documents-store.ts';

const MINUTE = 60_000;
/** Longer than one copy can take: after it, the process that took it is gone. */
const LEASE_MS = 2 * MINUTE;
const LONGEST_WAIT_MS = 60 * MINUTE;
/** The least between two runs of a clinic after one failed. */
const PAUSE_MS = 30_000;

/** 1, 2, 4 … 60 minutes after the first, second, third … failure. */
export const waitAfter = (attempts: number): number =>
  Math.min(LONGEST_WAIT_MS, MINUTE * 2 ** Math.min(attempts - 1, 10));

@Injectable()
export class DocumentPdfs implements BeforeApplicationShutdown {
  readonly #log = new Logger('Documents');
  /** One run per clinic at a time in this process; one asked for meanwhile follows it. */
  readonly #running = new Map<string, Promise<void>>();
  readonly #again = new Set<string>();
  readonly #timers = new Map<string, NodeJS.Timeout>();
  #closed = false;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PdfRenderer) private readonly renderer: PdfRenderer,
    @Inject(StoredFiles) private readonly files: StoredFiles,
    @Inject(DocumentPictures) private readonly pictures: DocumentPictures,
  ) {}

  /** Starts a run for the clinic of `scope`; never fails its caller, and nothing in support. */
  nudge(scope: RequestScope): void {
    const { tenantId } = scope;
    if (this.#closed || scope.readOnly === true || !this.renderer.configured) return;
    if (this.#running.has(tenantId)) {
      this.#again.add(tenantId);
      return;
    }
    const run = this.#runs(scope).finally(() => {
      this.#running.delete(tenantId);
      // Asked for while the run was looking for its next time, which it then did not see.
      if (this.#again.delete(tenantId)) this.nudge(scope);
    });
    this.#running.set(tenantId, run);
  }

  /** The runs in progress have ended (shutdown, tests). */
  async settled(): Promise<void> {
    await Promise.all(this.#running.values());
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.#closed = true;
    for (const timer of this.#timers.values()) clearTimeout(timer);
    await this.settled();
  }

  async #runs(scope: RequestScope): Promise<void> {
    const { tenantId } = scope;
    clearTimeout(this.#timers.get(tenantId));
    this.#timers.delete(tenantId);
    try {
      let failed = false;
      do {
        this.#again.delete(tenantId);
        failed = !(await this.#run(scope));
      } while (!failed && !this.#closed && this.#again.has(tenantId));
      this.#again.delete(tenantId);
      const next = await this.tenants.run(scope, nextPdfAt);
      if (next) {
        const wait = next.getTime() - this.clock.now().getTime();
        this.#later(scope, Math.max(wait, failed ? PAUSE_MS : 1_000));
      }
    } catch (err) {
      // The database is away: a later nudge goes on.
      this.#log.warn({ err: describeError(err), tenantId }, 'copies of documents stopped');
    }
  }

  #later(scope: RequestScope, ms: number): void {
    if (this.#closed) return;
    const timer = setTimeout(() => {
      this.nudge(scope);
    }, ms);
    timer.unref();
    this.#timers.set(scope.tenantId, timer);
  }

  /** Makes every copy due; false at the first that fails, for its cause is likely the others' too. */
  async #run(scope: RequestScope): Promise<boolean> {
    while (!this.#closed) {
      const at = this.clock.now();
      const until = new Date(at.getTime() + LEASE_MS);
      const owed = await this.tenants.run(scope, (tx) => claimPdf(tx, { at, until }));
      if (!owed) return true;
      try {
        await this.#make(scope, owed);
      } catch (err) {
        const { tenantId, documentId, attempts } = owed;
        // The service's own refusal says a status and nothing of the page.
        const why = err instanceof Error && err.cause instanceof PdfServiceError ? err.cause : err;
        this.#log.warn({ err: describeError(why), tenantId, documentId, attempts }, 'no copy made');
        const next = new Date(this.clock.now().getTime() + waitAfter(attempts));
        await this.tenants.run(scope, (tx) => putOffPdf(tx, owed.id, next));
        return false;
      }
    }
    return true;
  }

  async #make(scope: RequestScope, { id, documentId }: OwedPdf): Promise<void> {
    const { row, page } = await this.tenants.run(scope, async (tx) => {
      const row = await findDocument(tx, documentId);
      if (!row) throw new Error('a copy owed to no document');
      // Always the original: «نسخة» and «ملغاة» are of a print, not of the document.
      return { row, page: await pageOf(tx, row, null) };
    });
    const images = await this.pictures.forPaper(scope, picturesOf(row, page));
    const bytes = await this.renderer.render(page, images);
    await this.files.keep(scope, { bytes, createdBy: row.issuedBy }, (tx, fileId) =>
      namePdf(tx, id, { fileId, at: this.clock.now() }),
    );
  }
}
