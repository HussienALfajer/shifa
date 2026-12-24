// «ملفاتي» (spec A-12 criteria 27–30, 42; slice A-12-03): asking for a report as a file, the
// member's own files, and a link of five minutes to one. Nobody else's file exists for them, an
// owner's included. The making is `report-file-job.ts`.
import { isDeepStrictEqual } from 'node:util';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type FileLink,
  REPORT_FILE_LIMITS,
  type ReportFile,
  type ReportFileList,
  type ReportFileRequest,
  type ReportFilters,
  type ReportKey,
} from '@shifa/contracts';
import { auditEvent, type Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { StoredFiles } from '../files/index.ts';
import { PdfRenderer } from '../print/index.ts';
import { countRows, keepsRoles, MOST_ROWS, makerOf } from './report-file-content.ts';
import { ReportFileJob } from './report-file-job.ts';
import {
  fileOfCommand,
  filesOf,
  insertReportFile,
  lockMaker,
  ownFile,
  preparingOf,
  reportFileView,
} from './report-file-store.ts';
import { filtersOf } from './report-parts.ts';
import { isLong, ReportReads } from './report-reads.ts';
import { clinicFacts, readable, reportScope, type Who } from './report-scope.ts';
import { refusal } from './statements.service.ts';

@Injectable()
export class ReportFilesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ReportReads) private readonly reads: ReportReads,
    @Inject(StoredFiles) private readonly files: StoredFiles,
    @Inject(PdfRenderer) private readonly renderer: PdfRenderer,
    @Inject(ReportFileJob) private readonly job: ReportFileJob,
  ) {}

  async ask(who: Who, body: ReportFileRequest, requestId: string): Promise<ReportFile> {
    this.#stored();
    const { reportKey, filters, format, commandId } = body;
    const { scope } = who;
    const before = await this.tenants.run(scope, (tx) => this.#replayed(tx, who, body));
    if (before) return before;
    if (format === 'pdf' && !this.renderer.configured) throw new ApiError(409, 'pdf_unavailable');
    const asked = await this.reads.asked(scope, isLong(reportKey, filters), async (tx) => {
      const facts = await clinicFacts(tx, who, filters);
      const s = reportScope(who, facts, reportKey, filters, this.clock);
      return { filters: filtersOf(s), rows: await countRows(tx, who, s) };
    });
    if (asked.rows > MOST_ROWS[format]) {
      throw refusal('too_many_rows', { limit: MOST_ROWS[format], rows: asked.rows });
    }
    const made = await this.tenants.run(scope, async (tx) => {
      await lockMaker(tx, scope.userId);
      const again = await this.#replayed(tx, who, body);
      if (again) return again;
      if ((await preparingOf(tx, scope.userId)) >= REPORT_FILE_LIMITS.preparing) {
        throw new ApiError(429, 'rate_limited');
      }
      const at = this.clock.now();
      const row = await insertReportFile(tx, {
        tenantId: scope.tenantId,
        reportKey,
        format,
        filters: { ...asked.filters },
        maker: makerOf(who),
        rows: asked.rows,
        commandId,
        nextAttemptAt: at,
        createdBy: scope.userId,
        createdAt: at,
      });
      await this.#audit(tx, who, row.id, 'reports.file_asked', requestId, {
        report: reportKey,
        format,
        rows: String(asked.rows),
        from: asked.filters.from,
        to: asked.filters.to,
      });
      return reportFileView(row, at);
    });
    this.job.nudge(scope);
    return made;
  }

  async list({ scope }: Who): Promise<ReportFileList> {
    this.#stored();
    const now = this.clock.now();
    const rows = await this.tenants.run(scope, (tx) => filesOf(tx, scope.userId, now));
    this.job.nudge(scope);
    return { items: rows.map((row) => reportFileView(row, now)) };
  }

  /**
   * The caller must still have the report's right in every branch the file covers (404), and the
   * roles they asked for it with (410: ask again).
   */
  async link(who: Who, id: string, requestId: string): Promise<FileLink> {
    this.#stored();
    const { scope } = who;
    const now = this.clock.now();
    const link = await this.tenants.run(scope, async (tx) => {
      const row = await ownFile(tx, scope.userId, id, now);
      if (!row || row.state === 'failed') throw new NotFoundException();
      if (row.state === 'preparing') throw new ApiError(409, 'copy_pending');
      if (reportFileView(row, now).state === 'expired' || row.fileId === null) {
        throw new ApiError(410, 'expired');
      }
      const key = row.reportKey as ReportKey;
      const { branchIds } = row.filters as ReportFilters;
      const open = readable(who, await clinicFacts(tx, who, {}), key, branchIds);
      if (open.length < branchIds.length) throw new NotFoundException();
      // Made with a role they no longer have, it may say more than they may read now.
      if (!keepsRoles(row.maker, who)) throw new ApiError(410, 'expired');
      await this.#audit(tx, who, row.id, 'reports.file_opened', requestId, {
        report: key,
        format: row.format,
      });
      return this.files.link(scope, row.fileId);
    });
    this.job.nudge(scope);
    return link;
  }

  #stored(): void {
    if (!this.files.available) throw new ApiError(503, 'storage_unavailable');
  }

  /** The file the same command asked for; 409 `command_id_taken` when it was another one. */
  async #replayed(tx: Tx, who: Who, body: ReportFileRequest): Promise<ReportFile | null> {
    const row = await fileOfCommand(tx, body.commandId);
    if (!row) return null;
    const { reportKey, filters, format } = body;
    const mine =
      row.createdBy === who.scope.userId && row.reportKey === reportKey && row.format === format;
    if (!mine) throw new ApiError(409, 'command_id_taken');
    const facts = await clinicFacts(tx, who, filters);
    const same = filtersOf(reportScope(who, facts, reportKey, filters, this.clock));
    if (!isDeepStrictEqual(row.filters, { ...same })) throw new ApiError(409, 'command_id_taken');
    return reportFileView(row, this.clock.now());
  }

  async #audit(
    tx: Tx,
    who: Who,
    id: string,
    event: 'reports.file_asked' | 'reports.file_opened',
    requestId: string,
    data: Record<string, string | null>,
  ): Promise<void> {
    await tx.insert(auditEvent).values({
      tenantId: who.scope.tenantId,
      actorId: who.scope.userId,
      targetId: id,
      event,
      requestId,
      data,
    });
  }
}
