// Uploads past their time (spec A-07 "Money, abuse and privacy"; ADR-0054): the staged chunks of one
// not finished, and a file nothing took. It runs after a clinic's uploads start, for that clinic, in
// the background: rows of other clinics cannot be seen from here. The row of a file goes first, and
// with it the only key, so what a failed run leaves in Garage cannot be read; the upload's row goes
// last, so the next run finds the rest. Logs carry ids only.
import { type BeforeApplicationShutdown, Inject, Injectable, Logger } from '@nestjs/common';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { describeError } from '../../platform/errors.ts';
import { ClinicStorage } from './clinic-storage.ts';
import { chunkCount, deleteUpload, expireUploads, type UploadRow } from './upload-store.ts';

/** Uploads one run removes; the next start goes on. */
const BATCH = 20;

export const chunkPart = (index: number): `chunk/${number}` =>
  `chunk/${String(index) as `${number}`}`;
/** What may be stored of a committed file. */
export const FILE_PARTS = ['original', 'thumbnail', 'cleaned', 'previews'] as const;
/** The names of an upload's chunks, whether or not each was sent. */
export const chunkParts = (row: UploadRow) =>
  Array.from({ length: chunkCount(row) }, (_, i) => chunkPart(i));

@Injectable()
export class UploadCleaner implements BeforeApplicationShutdown {
  readonly #log = new Logger('Uploads');
  /** One run per clinic at a time in this process. */
  readonly #running = new Map<string, Promise<void>>();

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(ClinicStorage) private readonly clinics: ClinicStorage,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Starts a run for the clinic of `scope`; never fails its caller. */
  nudge(scope: RequestScope): void {
    if (this.#running.has(scope.tenantId)) return;
    const run = this.run(scope)
      .catch((err: unknown) => {
        this.#log.warn({ err: describeError(err), tenantId: scope.tenantId }, 'cleaning failed');
      })
      .finally(() => {
        this.#running.delete(scope.tenantId);
      });
    this.#running.set(scope.tenantId, run);
  }

  /** The runs in progress have ended (shutdown, tests). */
  async settled(): Promise<void> {
    await Promise.all(this.#running.values());
  }

  async beforeApplicationShutdown(): Promise<void> {
    await this.settled();
  }

  async run(scope: RequestScope): Promise<void> {
    const over = await this.tenants.run(scope, (tx) => expireUploads(tx, this.clock.now(), BATCH));
    for (const { row, fileKept } of over) {
      const parts = await this.clinics.parts(scope, row);
      await parts.remove(...chunkParts(row));
      if (!fileKept) await parts.remove(...FILE_PARTS);
      await this.tenants.run(scope, (tx) => deleteUpload(tx, row.id));
    }
  }
}
