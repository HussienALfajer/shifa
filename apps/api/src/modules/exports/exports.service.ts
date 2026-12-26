// «تصدير بيانات العيادة» (spec A-12 criteria 31–42, 59, 60; slice A-12-04): an owner starts, watches,
// downloads and deletes the clinic's full export. Only the one who started it downloads it or begins
// it again; every owner sees the list, may delete, and is told when another starts one. The making is
// `export-job.ts`, the removing `export-cleaner.ts`.
import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  ClinicExportNotices,
  ClinicExportPage,
  ClinicExportStart,
  ExportJob as ExportJobView,
  FileLink,
} from '@shifa/contracts';
import { ObjectMissingError, StorageUnavailableError } from '@shifa/storage';
import {
  PermissionCheck,
  type Principal,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/validation.ts';
import { ApiError } from '../../platform/errors.ts';
import type { RequestMeta } from '../../platform/request-meta.ts';
import { ExportStorage } from '../files/index.ts';
import { IdentityProof, isCommonPassword } from '../identity/index.ts';
import { auditExport } from './export-audit.ts';
import { ExportCleaner } from './export-cleaner.ts';
import { ExportJob } from './export-job.ts';
import { sizesOf } from './export-size.ts';
import {
  dismissNotice,
  type ExportRow,
  exportOfCommand,
  findExport,
  insertExport,
  latestExports,
  leaseFrom,
  lockExports,
  nextAllowedAt,
  noteDeleted,
  noteDownloaded,
  noteStopped,
  noticesFor,
  partsOf,
  partWithExport,
  people,
  restartable,
  runAgain,
  stateNow,
} from './export-store.ts';
import { partName, viewOne, viewsOf } from './export-view.ts';
import { rangeOf } from './ranges.ts';

const CURRENT = ['waiting', 'running', 'stopped', 'ready'];

export interface Caller {
  readonly scope: RequestScope;
  readonly principal: Principal;
}

export interface PartBytes {
  readonly stream: Readable;
  readonly name: string;
  readonly sha256: string;
  readonly size: number;
  /** Null: all of it. */
  readonly range: { from: number; to: number } | null;
}

/** The page's own rule cannot hold the list of common passwords: the server's answer says it. */
function notCommon(archivePassword: string): void {
  if (!isCommonPassword(archivePassword)) return;
  throw new RequestValidationError([
    { path: 'body.archivePassword', code: 'custom', reason: 'archive_password_easy' },
  ]);
}

@Injectable()
export class ExportsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
    @Inject(IdentityProof) private readonly proof: IdentityProof,
    @Inject(ExportStorage) private readonly storage: ExportStorage,
    @Inject(ExportJob) private readonly job: ExportJob,
    @Inject(ExportCleaner) private readonly cleaner: ExportCleaner,
  ) {}

  async page({ scope, principal }: Caller): Promise<ClinicExportPage> {
    const now = this.clock.now();
    const clinical = this.#clinical(principal);
    const page = await this.tenants.read(scope, async (tx) => {
      const rows = await latestExports(tx);
      const views = await viewsOf(tx, rows, { userId: scope.userId, now });
      return {
        contents: { clinical, ...(await sizesOf(tx, clinical)) },
        next: await nextAllowedAt(tx, now),
        views,
      };
    });
    this.cleaner.nudge(scope);
    const { hasFiles, estimate } = page.contents;
    return {
      contents: { clinical, hasFiles },
      estimate,
      nextAllowedAt: page.next?.toISOString() ?? null,
      // One is live at most, and a ready one is older than it or the newest.
      current: page.views.find((v) => CURRENT.includes(v.state)) ?? null,
      log: page.views.filter((v) => !['waiting', 'running', 'stopped'].includes(v.state)),
    };
  }

  async start(
    { scope, principal }: Caller,
    body: ClinicExportStart,
    meta: RequestMeta,
  ): Promise<ExportJobView> {
    notCommon(body.archivePassword);
    const { userId, tenantId } = scope;
    const { commandId, withFiles } = body;
    const before = await this.tenants.run(scope, async (tx) => {
      const row = await exportOfCommand(tx, commandId);
      return row && viewOne(tx, this.#same(row, userId, withFiles), this.#viewer(scope));
    });
    // The same request sent twice: its code was used by the first.
    if (before) return before;
    await this.#stored(scope);
    await this.tenants.run(scope, (tx) => this.#free(tx));
    await this.proof.require(principal, body, { requestId: meta.requestId, ip: meta.ip });
    const now = this.clock.now();
    const clinical = this.#clinical(principal);
    const { row, fresh, view } = await this.tenants.run(scope, async (tx) => {
      await lockExports(tx, tenantId);
      const again = await exportOfCommand(tx, commandId);
      const viewer = { userId, now };
      if (again) {
        this.#same(again, userId, withFiles);
        return { row: again, fresh: false, view: await viewOne(tx, again, viewer) };
      }
      await noteStopped(tx, now);
      await this.#free(tx);
      await this.#replaceStopped(tx, scope, meta.requestId);
      const made = await insertExport(tx, {
        tenantId,
        commandId,
        startedBy: userId,
        startedAt: now,
        withFiles,
        clinical,
        state: 'waiting',
        runId: randomUUID(),
        queuedAt: now,
        leaseUntil: leaseFrom(now),
      });
      await auditExport(tx, {
        tenantId,
        exportId: made.id,
        actorId: userId,
        requestId: meta.requestId,
        event: 'clinic.export_started',
        data: { files: withFiles, clinical, again: false },
      });
      return { row: made, fresh: true, view: await viewOne(tx, made, viewer) };
    });
    if (fresh) this.job.begin(scope, row, body.archivePassword);
    return view;
  }

  async restart(
    caller: Caller,
    id: string,
    archivePassword: string,
    meta: RequestMeta,
  ): Promise<ExportJobView> {
    notCommon(archivePassword);
    const { scope } = caller;
    const { userId, tenantId } = scope;
    await this.tenants.run(scope, async (tx) => this.#stoppedOf(await findExport(tx, id), caller));
    await this.#stored(scope);
    const now = this.clock.now();
    const { row, view } = await this.tenants.run(scope, async (tx) => {
      await lockExports(tx, tenantId);
      await noteStopped(tx, now);
      const stopped = this.#stoppedOf(await findExport(tx, id), caller);
      await this.#noneRuns(tx);
      const again = await runAgain(tx, stopped.id, randomUUID(), now);
      await auditExport(tx, {
        tenantId,
        exportId: id,
        actorId: userId,
        requestId: meta.requestId,
        event: 'clinic.export_started',
        data: { files: again.withFiles, clinical: again.clinical, again: true },
      });
      return { row: again, view: await viewOne(tx, again, { userId, now }) };
    });
    this.job.begin(scope, row, archivePassword);
    return view;
  }

  async status({ scope }: Caller, id: string): Promise<ExportJobView> {
    return this.tenants.run(scope, async (tx) => {
      const row = await findExport(tx, id);
      if (!row) throw new NotFoundException();
      if (row.state === 'deleted') throw new ApiError(410, 'deleted');
      return viewOne(tx, row, this.#viewer(scope));
    });
  }

  /** Any owner; one already over is answered as it is. */
  async remove({ scope }: Caller, id: string, meta: RequestMeta): Promise<ExportJobView> {
    const { userId, tenantId } = scope;
    const now = this.clock.now();
    const view = await this.tenants.run(scope, async (tx) => {
      await lockExports(tx, tenantId);
      const deleted = await noteDeleted(tx, id, userId, now);
      if (deleted) {
        await auditExport(tx, {
          tenantId,
          exportId: id,
          actorId: userId,
          requestId: meta.requestId,
          event: 'clinic.export_deleted',
          data: { why: 'owner' },
        });
      }
      const row = deleted ?? (await findExport(tx, id));
      if (!row) throw new NotFoundException();
      return viewOne(tx, row, { userId, now });
    });
    this.job.cancel(id);
    this.cleaner.nudge(scope);
    return view;
  }

  async link(caller: Caller, id: string, n: number, meta: RequestMeta): Promise<FileLink> {
    if (!this.storage.available) throw new ApiError(503, 'storage_unavailable');
    const { scope } = caller;
    const { userId, tenantId } = scope;
    const now = this.clock.now();
    return this.tenants.run(scope, async (tx) => {
      const row = await findExport(tx, id);
      if (!row) throw new NotFoundException();
      if (row.startedBy !== userId) throw new ApiError(403, 'not_starter');
      const state = stateNow(row, now);
      if (state === 'expired' || state === 'deleted') throw new ApiError(410, state);
      if (state !== 'ready') throw new ApiError(409, 'export_not_ready');
      if (!this.#mayRead(row, caller.principal)) throw new ForbiddenException();
      const part = (await partsOf(tx, [id])).find((p) => p.n === n);
      if (!part) throw new NotFoundException();
      if (await noteDownloaded(tx, part.id, now)) {
        await auditExport(tx, {
          tenantId,
          exportId: id,
          actorId: userId,
          requestId: meta.requestId,
          event: 'clinic.export_downloaded',
          data: { part: String(n) },
        });
      }
      const { token, expiresAt } = this.storage.sign(scope, part.id, now);
      return { url: `/clinic/exports/content/${token}`, expiresAt: expiresAt.toISOString() };
    });
  }

  /** 404 whatever is wrong with the link: it says nothing about what there is. */
  async content(
    { scope, principal }: Caller,
    token: string,
    meta: RequestMeta,
  ): Promise<PartBytes> {
    const now = this.clock.now();
    const partId = this.storage.available ? this.storage.signedPart(scope, token, now) : null;
    if (partId === null) throw new NotFoundException();
    const found = await this.tenants.run(scope, (tx) => partWithExport(tx, partId));
    if (found?.row.startedBy !== scope.userId) throw new NotFoundException();
    const { part, row } = found;
    if (!this.#mayRead(row, principal)) throw new NotFoundException();
    const { bytes: size, sha256, wrappedKey, keyId } = part;
    if (stateNow(row, now) !== 'ready' || !size || !sha256 || !wrappedKey) {
      throw new NotFoundException();
    }
    const range = rangeOf(meta.range, size, `"${sha256}"`);
    const { from, to } = range ?? { from: 0, to: size - 1 };
    try {
      const stream = await this.storage.open(
        scope,
        { id: part.id, keyId, wrappedKey },
        { from, to },
      );
      return { stream, name: partName(row, part.n), sha256, size, range };
    } catch (err) {
      // Deleted since the row was read.
      if (err instanceof ObjectMissingError) throw new NotFoundException();
      if (err instanceof StorageUnavailableError) throw new ApiError(503, 'service_unavailable');
      throw err;
    }
  }

  async notices({ scope }: Caller): Promise<ClinicExportNotices> {
    const now = this.clock.now();
    return this.tenants.run(scope, async (tx) => {
      const rows = await noticesFor(tx, scope.userId, now);
      const names = await people(
        tx,
        rows.map((r) => r.startedBy),
      );
      return {
        items: rows.map((r) => ({
          exportId: r.id,
          startedBy: names.get(r.startedBy) ?? { memberId: null, name: '' },
          startedAt: r.startedAt.toISOString(),
        })),
      };
    });
  }

  async dismiss({ scope }: Caller, id: string): Promise<void> {
    const found = await this.tenants.run(scope, (tx) => dismissNotice(tx, id, scope.userId));
    if (!found) throw new NotFoundException();
  }

  #viewer(scope: RequestScope) {
    return { userId: scope.userId, now: this.clock.now() };
  }

  /** What the starter may see now is what the archive holds. */
  #clinical(principal: Principal): boolean {
    return this.permissions.holds(principal, 'clinical.notes.view');
  }

  /**
   * An archive with clinical content is opened only while its starter may read notes: in any branch,
   * for the archive is the clinic's, and the session's branch may have changed since (or be none, as
   * in a suspended clinic).
   */
  #mayRead(row: ExportRow, principal: Principal): boolean {
    return !row.clinical || this.permissions.holdsSomewhere(principal, 'clinical.notes.view');
  }

  /** Before anything is counted: the storage is there and answers. */
  async #stored(scope: RequestScope): Promise<void> {
    if (!this.storage.available) throw new ApiError(503, 'storage_unavailable');
    try {
      await this.storage.ready(scope);
    } catch (err) {
      if (err instanceof StorageUnavailableError) throw new ApiError(503, 'storage_unavailable');
      throw err;
    }
  }

  #same(row: ExportRow, userId: string, withFiles: boolean): ExportRow {
    if (row.startedBy === userId && row.withFiles === withFiles) return row;
    throw new ApiError(409, 'command_id_taken');
  }

  async #noneRuns(tx: Parameters<typeof latestExports>[0]): Promise<void> {
    const now = this.clock.now();
    const live = (await latestExports(tx)).some((row) =>
      ['waiting', 'running'].includes(stateNow(row, now)),
    );
    if (live) throw new ApiError(409, 'export_running');
  }

  /** None is on its way, and today's was not made yet. */
  async #free(tx: Parameters<typeof latestExports>[0]): Promise<void> {
    await this.#noneRuns(tx);
    const next = await nextAllowedAt(tx, this.clock.now());
    if (!next) return;
    const error = new ApiError(409, 'export_today');
    error.figures = { nextAllowedAt: next.toISOString() };
    throw error;
  }

  /** A stopped one gives its place to the new one. */
  async #replaceStopped(
    tx: Parameters<typeof latestExports>[0],
    { tenantId, userId }: RequestScope,
    requestId: string,
  ): Promise<void> {
    for (const { id, state } of await latestExports(tx)) {
      if (state !== 'stopped') continue;
      await noteDeleted(tx, id, userId, this.clock.now());
      await auditExport(tx, {
        tenantId,
        exportId: id,
        actorId: userId,
        requestId,
        event: 'clinic.export_deleted',
        data: { why: 'replaced' },
      });
    }
  }

  /** The one the caller may begin again: what their proof was given for, that day and no more. */
  #stoppedOf(row: ExportRow | null, { scope, principal }: Caller): ExportRow {
    if (!row) throw new NotFoundException();
    if (row.startedBy !== scope.userId) throw new ApiError(403, 'not_starter');
    const now = this.clock.now();
    if (stateNow(row, now) !== 'stopped') throw new ApiError(409, 'not_stopped');
    if (!restartable(row, now)) throw new ApiError(410, 'expired');
    if (!this.#mayRead(row, principal)) throw new ForbiddenException();
    return row;
  }
}
