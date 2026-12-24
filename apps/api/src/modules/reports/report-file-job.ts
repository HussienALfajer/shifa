// Makes the reports asked for as files, and removes them a day later (spec A-12 criteria 27, 30;
// slice A-12-03), in the background as documents' PDFs are made (`clinical/document-pdfs.ts`): one
// file of a clinic after another, for that clinic alone, by a timer and by its next ask, list, link
// or look at the reports, whichever comes first, in any process. A file is read with the rights of
// whoever asked, and tried three times. Logs carry ids and codes only.
import { type BeforeApplicationShutdown, Inject, Injectable, Logger } from '@nestjs/common';
import { XLSX_MIME } from '@shifa/contracts';
import { PdfServiceError } from '@shifa/print-templates/node';
import { PermissionCheck, type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { describeError } from '../../platform/errors.ts';
import { StoredFiles } from '../files/index.ts';
import { PdfRenderer } from '../print/index.ts';
import { paperOf, whoOf } from './report-file-content.ts';
import {
  claimFile,
  dropLines,
  fileGone,
  fileReady,
  filesOver,
  fileUntil,
  nextFileAt,
  putOff,
  queryOf,
  type ReportFileRow,
} from './report-file-store.ts';
import { isLong, ReportReads } from './report-reads.ts';
import { REPORT_WRITER, type ReportWriter } from './report-writer.ts';

/** Longer than one file can take: after it, the process that took it is gone. */
const LEASE_MS = 5 * 60_000;
const RETRY_MS = 30_000;
/** Timers hold no more than some 24 days; a day is the longest any file waits. */
const LONGEST_MS = 24 * 3_600_000;

/** 30 seconds after the first failure, a minute after the second. */
export const retryAfter = (attempts: number): number => RETRY_MS * 2 ** Math.max(0, attempts - 1);

@Injectable()
export class ReportFileJob implements BeforeApplicationShutdown {
  readonly #log = new Logger('Reports');
  /** One run per clinic at a time in this process; one asked for meanwhile follows it. */
  readonly #running = new Map<string, Promise<void>>();
  readonly #again = new Set<string>();
  readonly #timers = new Map<string, NodeJS.Timeout>();
  #closed = false;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
    @Inject(ReportReads) private readonly reads: ReportReads,
    @Inject(StoredFiles) private readonly files: StoredFiles,
    @Inject(PdfRenderer) private readonly renderer: PdfRenderer,
    @Inject(REPORT_WRITER) private readonly writer: ReportWriter,
  ) {}

  /** Starts a run for the clinic of `scope`; never fails its caller, and nothing in support. */
  nudge(scope: RequestScope): void {
    const { tenantId } = scope;
    if (this.#closed || scope.readOnly === true || !this.files.available) return;
    if (this.#running.has(tenantId)) {
      this.#again.add(tenantId);
      return;
    }
    const run = this.#runs(scope).finally(() => {
      this.#running.delete(tenantId);
      if (this.#again.delete(tenantId)) this.nudge(scope);
    });
    this.#running.set(tenantId, run);
  }

  /** The runs in progress have ended (shutdown, tests). */
  async settled(): Promise<void> {
    while (this.#running.size > 0) await Promise.all(this.#running.values());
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
      await this.#make(scope);
      const kept = await this.#clean(scope);
      const next = await this.tenants.run(scope, nextFileAt);
      if (next) {
        const wait = next.getTime() - this.clock.now().getTime();
        // What could not be removed now waits as a failed try does.
        this.#later(scope, Math.min(LONGEST_MS, Math.max(wait, kept ? RETRY_MS : 1_000)));
      }
    } catch (err) {
      // The database is away: a later nudge goes on.
      this.#log.warn({ err: describeError(err), tenantId }, 'report files stopped');
    }
  }

  #later(scope: RequestScope, ms: number): void {
    if (this.#closed) return;
    clearTimeout(this.#timers.get(scope.tenantId));
    const timer = setTimeout(() => {
      this.nudge(scope);
    }, ms);
    timer.unref();
    this.#timers.set(scope.tenantId, timer);
  }

  /** Every file due, one after another; one that fails leaves the others their turn. */
  async #make(scope: RequestScope): Promise<void> {
    while (!this.#closed) {
      const at = this.clock.now();
      const until = new Date(at.getTime() + LEASE_MS);
      const row = await this.tenants.run(scope, (tx) => claimFile(tx, { at, until }));
      if (!row) return;
      try {
        await this.#store(scope, row);
      } catch (err) {
        const { tenantId, id, attempts } = row;
        // The service's own refusal says a status and nothing of the page.
        const why = err instanceof Error && err.cause instanceof PdfServiceError ? err.cause : err;
        this.#log.warn(
          { err: describeError(why), tenantId, reportFileId: id, attempts },
          'no report file made',
        );
        const next = new Date(this.clock.now().getTime() + retryAfter(attempts));
        await this.tenants.run(scope, (tx) => putOff(tx, row, next));
      }
    }
  }

  async #store(scope: RequestScope, row: ReportFileRow): Promise<void> {
    const bytes = await this.#bytesOf(scope, row);
    const mime = row.format === 'pdf' ? 'application/pdf' : XLSX_MIME;
    await this.files.keepReport(scope, { bytes, mime, createdBy: row.createdBy }, (tx, fileId) => {
      const expiresAt = fileUntil(this.clock.now());
      return fileReady(tx, row, { fileId, bytes: bytes.length, expiresAt });
    });
  }

  async #bytesOf(scope: RequestScope, row: ReportFileRow): Promise<Buffer> {
    const who = whoOf(row.maker, this.permissions);
    // The maker's rights, in the clinic of the scope the guard issued: the same one.
    if (who.scope.tenantId !== scope.tenantId) throw new Error('a file of another clinic');
    const query = queryOf(row);
    const key = row.reportKey as Parameters<typeof isLong>[0];
    const { paper, logoId } = await this.reads.run(scope, isLong(key, query), (tx) =>
      paperOf(tx, who, { key, query, rows: row.rows }, { clock: this.clock, files: this.files }),
    );
    if (row.format === 'xlsx') return this.writer.write(paper);
    const logo =
      logoId === null ? null : await this.files.onPage(scope, logoId, 'logo', { clean: false });
    return this.renderer.report(paper, logo);
  }

  /** Deletes what is over; true when the storage kept something for a later run. */
  async #clean(scope: RequestScope): Promise<boolean> {
    const now = this.clock.now();
    let kept = false;
    for (const { id, fileId } of await this.tenants.run(scope, (tx) => filesOver(tx, now))) {
      try {
        if (fileId) await this.files.discard(scope, fileId, (tx) => fileGone(tx, id));
      } catch (err) {
        kept = true;
        const { tenantId } = scope;
        this.#log.warn(
          { err: describeError(err), tenantId, reportFileId: id },
          'report file not removed',
        );
      }
    }
    await this.tenants.run(scope, (tx) => dropLines(tx, now));
    return kept;
  }
}
