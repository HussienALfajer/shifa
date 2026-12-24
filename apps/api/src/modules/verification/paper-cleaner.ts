// Papers past their time (spec A-11a criterion 5; ADR-0063): an upload never finished or never sent,
// one that was replaced, the identity 30 days after its decision, the others a year after a stop.
// The row's key goes first, in an audited action of its own, and with it any way to read the bytes;
// then the objects. An object a failed run leaves is unreadable, and is tried again within the day.
// Runs every hour and at the start, in every process: the rows are taken once. Logs carry ids only.
import {
  type BeforeApplicationShutdown,
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { type PlatformDb, verificationPaper } from '@shifa/db';
import { and, asc, inArray, isNull, lte } from 'drizzle-orm';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { describeError } from '../../platform/errors.ts';
import { PaperStorage } from './paper-storage.ts';
import type { PaperRow } from './paper-store.ts';
import { paperChunks } from './papers.service.ts';
import { VERIFICATION_PLATFORM_DB } from './tokens.ts';

const EVERY_MS = 3_600_000;
const BATCH = 100;
/** The job acts as nobody. */
const NOBODY = '00000000-0000-0000-0000-000000000000';

/** Ends a run that found nothing without leaving an audit row. */
class NothingToDelete extends Error {}

@Injectable()
export class PaperCleaner implements OnApplicationBootstrap, BeforeApplicationShutdown {
  readonly #log = new Logger('Papers');
  #timer: NodeJS.Timeout | undefined;
  #running: Promise<void> = Promise.resolve();
  /** Rows deleted here whose objects still stand. */
  #left: PaperRow[] = [];

  constructor(
    @Inject(VERIFICATION_PLATFORM_DB) private readonly platformDb: PlatformDb,
    @Inject(PaperStorage) private readonly storage: PaperStorage,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  onApplicationBootstrap(): void {
    // Without file storage there are no papers.
    if (!this.storage.configured) return;
    this.#nudge();
    this.#timer = setInterval(() => {
      this.#nudge();
    }, EVERY_MS);
    this.#timer.unref();
  }

  async beforeApplicationShutdown(): Promise<void> {
    clearInterval(this.#timer);
    await this.#running;
  }

  #nudge(): void {
    this.#running = this.#running
      .then(() => this.run())
      .then(
        () => undefined,
        (err: unknown) => {
          this.#log.warn({ err: describeError(err) }, 'papers not cleaned');
        },
      );
  }

  /** How many papers were deleted. */
  async run(): Promise<number> {
    let deleted = 0;
    for (;;) {
      const rows = await this.#take();
      deleted += rows.length;
      await this.#removeObjects([...this.#left.splice(0), ...rows]);
      if (rows.length < BATCH) return deleted;
    }
  }

  async #take(): Promise<PaperRow[]> {
    const now = this.clock.now();
    try {
      return await this.platformDb.withPlatformAdmin(
        { actorId: NOBODY, event: 'verification.papers_deleted' },
        async (tx, audit) => {
          const due = and(
            isNull(verificationPaper.deletedAt),
            lte(verificationPaper.deleteAfter, now),
          );
          const rows = await tx
            .select()
            .from(verificationPaper)
            .where(due)
            .orderBy(asc(verificationPaper.deleteAfter))
            .limit(BATCH)
            .for('update', { skipLocked: true });
          if (rows.length === 0) throw new NothingToDelete();
          await tx
            .update(verificationPaper)
            .set({ deletedAt: now, wrappedKey: null })
            .where(
              inArray(
                verificationPaper.id,
                rows.map((r) => r.id),
              ),
            );
          audit.setData({ papers: String(rows.length) });
          return rows;
        },
      );
    } catch (err) {
      if (err instanceof NothingToDelete) return [];
      throw err;
    }
  }

  async #removeObjects(rows: readonly PaperRow[]): Promise<void> {
    for (const row of rows) {
      try {
        const parts = await this.storage.parts(row);
        await parts.remove(...paperChunks(row), 'original');
      } catch (err) {
        this.#left.push(row);
        this.#log.warn({ err: describeError(err), paperId: row.id }, 'paper bytes not removed');
      }
    }
  }
}
