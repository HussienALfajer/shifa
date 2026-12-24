// Removes what exports leave in the storage (spec A-12 criteria 39, 40): the parts of one that is
// over, 72 hours after it was ready or when an owner deleted it, and those of one that stopped or
// failed. For one clinic at a time, by a timer, by the next look at the page and by the sweep. The
// bytes go first, then the key: what could not be removed is owed, and tried again. Ids only in logs.
import { type BeforeApplicationShutdown, Inject, Injectable, Logger } from '@nestjs/common';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { describeError } from '../../platform/errors.ts';
import { ExportStorage } from '../files/index.ts';
import { auditExport } from './export-audit.ts';
import {
  type ExportRow,
  nextDueAt,
  noteExpired,
  noteStopped,
  owedPurge,
  type PartRow,
  partsGone,
  partsLeft,
  purged,
} from './export-store.ts';

const RETRY_MS = 30_000;
/** Timers hold no more than some 24 days. */
const LONGEST_MS = 24 * 3_600_000;

@Injectable()
export class ExportCleaner implements BeforeApplicationShutdown {
  readonly #log = new Logger('Exports');
  readonly #running = new Map<string, Promise<void>>();
  readonly #again = new Set<string>();
  readonly #timers = new Map<string, NodeJS.Timeout>();
  #closed = false;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ExportStorage) private readonly storage: ExportStorage,
  ) {}

  /** Starts a run for the clinic of `scope`; never fails its caller. */
  nudge(scope: RequestScope): void {
    const { tenantId } = scope;
    if (this.#closed || !this.storage.available) return;
    if (this.#running.has(tenantId)) {
      this.#again.add(tenantId);
      return;
    }
    const run = this.#run(scope).finally(() => {
      this.#running.delete(tenantId);
      if (this.#again.delete(tenantId)) this.nudge(scope);
    });
    this.#running.set(tenantId, run);
  }

  /** The runs in progress have ended (shutdown, the sweep, tests). */
  async settled(): Promise<void> {
    while (this.#running.size > 0) await Promise.all(this.#running.values());
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.#closed = true;
    for (const timer of this.#timers.values()) clearTimeout(timer);
    await this.settled();
  }

  async #run(scope: RequestScope): Promise<void> {
    const { tenantId } = scope;
    try {
      const now = this.clock.now();
      const owed = await this.tenants.run(scope, async (tx) => {
        await noteStopped(tx, now);
        for (const { id } of await noteExpired(tx, now)) {
          await auditExport(tx, {
            tenantId,
            exportId: id,
            actorId: null,
            event: 'clinic.export_deleted',
            data: { why: 'expired' },
          });
        }
        return owedPurge(tx);
      });
      for (const row of owed) await this.#purge(scope, row);
      const retryAt = new Date(this.clock.now().getTime() + RETRY_MS);
      const next = await this.tenants.run(scope, (tx) => nextDueAt(tx, retryAt));
      this.#later(scope, next);
    } catch (err) {
      // The database is away: a later nudge goes on.
      this.#log.warn({ err: describeError(err), tenantId }, 'cleaning of exports stopped');
    }
  }

  async #purge(scope: RequestScope, row: ExportRow): Promise<void> {
    try {
      const parts = await this.tenants.run(scope, (tx) => partsLeft(tx, row));
      await this.remove(scope, parts, row.readyAt !== null);
      await this.tenants.run(scope, (tx) => purged(tx, row.id));
    } catch (err) {
      const { tenantId } = scope;
      this.#log.warn(
        { err: describeError(err), tenantId, exportId: row.id },
        'parts of an export not removed',
      );
    }
  }

  /** These parts: the bytes, then the key of each (`keep`), or its line. */
  async remove(scope: RequestScope, parts: readonly PartRow[], keep: boolean): Promise<void> {
    for (const part of parts) {
      if (part.wrappedKey === null) continue;
      await this.storage.remove(scope, part);
      await this.tenants.run(scope, (tx) => partsGone(tx, [part.id], keep));
    }
  }

  #later(scope: RequestScope, next: Date | null): void {
    clearTimeout(this.#timers.get(scope.tenantId));
    this.#timers.delete(scope.tenantId);
    if (this.#closed || next === null) return;
    const wait = next.getTime() - this.clock.now().getTime();
    const timer = setTimeout(
      () => {
        this.nudge(scope);
      },
      Math.min(LONGEST_MS, Math.max(wait, 1_000)),
    );
    timer.unref();
    this.#timers.set(scope.tenantId, timer);
  }
}
