// Makes the clinics' full exports in the background (spec A-12 criteria 38–41; ADR-0062). The
// archive's password is in the memory of this process and nowhere else, so the process that took the
// request makes the export: when it ends, the export has stopped, and begins again once its owner
// types the password. One is made at a time on the whole platform; the others wait in line.
// While one waits or is made, its row's lease is renewed: a lease over says that its process is gone.
import { setTimeout as sleep } from 'node:timers/promises';
import { type BeforeApplicationShutdown, Inject, Injectable, Logger } from '@nestjs/common';
import { type ClinicExportStep, exportsAhead, type Tx } from '@shifa/db';
import { StorageUnavailableError } from '@shifa/storage';
import { jobScope, type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { describeError, isTransientError } from '../../platform/errors.ts';
import { type ExportPartKey, ExportStorage } from '../files/index.ts';
import { Archive } from './archive.ts';
import { auditExport } from './export-audit.ts';
import { ExportCleaner } from './export-cleaner.ts';
import {
  beginPart,
  changeRun,
  type ExportRow,
  endPart,
  findExport,
  leaseFrom,
  leftBefore,
  lockTurn,
  noteDeleted,
  partsGone,
  partsOf,
  readyUntil,
  stillOwner,
} from './export-store.ts';
import { PartSink } from './part-sink.ts';

/** How often things are looked at; the tests go faster. */
export interface ExportPace {
  /** Between two looks at the line. */
  readonly turnMs: number;
  /** Between two writes of the progress. */
  readonly pulseMs: number;
  /** Between two renewals of the lease, each with a check that the starter still owns the clinic. */
  readonly leaseMs: number;
  /** Before the second and the third try of a storage that did not answer. */
  readonly waitsMs: readonly [number, number];
}
export const EXPORT_PACE = Symbol('EXPORT_PACE');
export const DEFAULT_PACE: ExportPace = {
  turnMs: 3_000,
  pulseMs: 2_000,
  leaseMs: 15_000,
  waitsMs: [1_000, 5_000],
};

/** A failed step is tried so many times. */
const TRIES = 3;

/** Why a making ends before its end. */
type End = 'closing' | 'gone' | 'role_lost';
class Ended extends Error {
  override name = 'Ended';
  constructor(readonly why: End) {
    super(why);
  }
}

interface Progress {
  step: ClinicExportStep;
  done: number;
  total: number;
}

/** Each step's share of the bar, from and to. */
const SHARES = {
  withFiles: { tables: [0, 40], books: [40, 50], files: [50, 98], seal: [98, 99] },
  without: { tables: [0, 80], books: [80, 97], files: [97, 98], seal: [98, 99] },
} as const satisfies Record<string, Record<ClinicExportStep, readonly [number, number]>>;

export function percentOf(withFiles: boolean, { step, done, total }: Progress): number {
  const [from, to] = SHARES[withFiles ? 'withFiles' : 'without'][step];
  return Math.floor(from + (to - from) * (total === 0 ? 1 : Math.min(1, done / total)));
}

interface Making {
  readonly row: ExportRow;
  readonly scope: RequestScope;
  readonly stop: AbortController;
  /** What the row says next; null: written. */
  progress: Progress | null;
  /** Every part this run began, whatever its row says by now. */
  readonly begun: ExportPartKey[];
}

@Injectable()
export class ExportJob implements BeforeApplicationShutdown {
  readonly #log = new Logger('Exports');
  /** By the export's id. */
  readonly #makings = new Map<string, { making: Making; ended: Promise<void> }>();
  #closed = false;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ExportStorage) private readonly storage: ExportStorage,
    @Inject(ExportCleaner) private readonly cleaner: ExportCleaner,
    @Inject(EXPORT_PACE) private readonly pace: ExportPace,
  ) {}

  /** Makes `row`, whose starter just asked for it in `scope`; never fails its caller. */
  begin(scope: RequestScope, row: ExportRow, password: string): void {
    const making: Making = {
      row,
      // The clinic and the person the guard checked, without the request's branch.
      scope: jobScope({ tenantId: scope.tenantId, userId: scope.userId }),
      stop: new AbortController(),
      progress: null,
      begun: [],
    };
    if (this.#closed) making.stop.abort(new Ended('closing'));
    // One that lost its lease here and was begun again: the first gives way.
    this.cancel(row.id);
    const before = this.#makings.get(row.id)?.ended;
    const ended = Promise.resolve(before)
      .then(() => this.#make(making, password))
      .catch((err: unknown) => {
        this.#log.error(this.#about(making, err), 'an export was left as it is');
      })
      .finally(() => {
        if (this.#makings.get(row.id)?.making === making) this.#makings.delete(row.id);
        this.cleaner.nudge(making.scope);
      });
    this.#makings.set(row.id, { making, ended });
  }

  /** The export was deleted: its making, if it is here, ends at once. */
  cancel(id: string): void {
    this.#makings.get(id)?.making.stop.abort(new Ended('gone'));
  }

  /** The makings here have ended (shutdown, tests). */
  async settled(): Promise<void> {
    while (this.#makings.size > 0) {
      await Promise.all([...this.#makings.values()].map(({ ended }) => ended));
    }
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.#closed = true;
    for (const { making } of this.#makings.values()) making.stop.abort(new Ended('closing'));
    await this.settled();
  }

  async #make(making: Making, password: string): Promise<void> {
    const pulse = new AbortController();
    const pulses = this.#pulses(making, pulse.signal);
    try {
      await this.#turn(making);
      await this.#tried(making, password);
    } catch (err) {
      await this.#over(making, err);
    } finally {
      pulse.abort();
      await pulses;
    }
  }

  /**
   * Waits until nobody is before it, then runs. A database that does not answer is asked again: for
   * how long, the lease says, which nothing renews then.
   */
  async #turn(making: Making): Promise<void> {
    const { signal } = making.stop;
    for (;;) {
      signal.throwIfAborted();
      try {
        if (await this.#mine(making)) return;
      } catch (err) {
        if (!isTransientError(err)) throw err;
        this.#log.warn(this.#about(making, err), 'the line of exports was not read');
      }
      await this.#sleep(this.pace.turnMs, signal);
    }
  }

  #mine({ row, scope }: Making): Promise<boolean> {
    return this.tenants.run(scope, async (tx) => {
      await lockTurn(tx);
      const now = this.clock.now();
      const ahead = await exportsAhead(tx, { id: row.id, queuedAt: row.queuedAt, now });
      if (ahead > 0) return false;
      const change = { state: 'running', step: 'tables', leaseUntil: leaseFrom(now) } as const;
      if (!(await changeRun(tx, row, change, now))) throw new Ended('gone');
      return true;
    });
  }

  /** The archive, whole. What failed before the files is begun again; so many files are not. */
  async #tried(making: Making, password: string): Promise<void> {
    for (let n = 1; ; n += 1) {
      try {
        await this.#archive(making, password);
        return;
      } catch (err) {
        making.stop.signal.throwIfAborted();
        if (err instanceof Ended) throw err;
        // The storage had its three tries for each thing asked of it, and a file its own.
        const last = n === TRIES || err instanceof StorageUnavailableError;
        if (last || making.progress?.step === 'files') throw err;
        this.#log.warn({ ...this.#about(making, err), attempt: n }, 'an export is begun again');
        await this.#sleep(this.pace.waitsMs[n - 1] ?? 0, making.stop.signal);
      }
    }
  }

  async #archive(making: Making, password: string): Promise<void> {
    const { row, scope, stop } = making;
    const { signal } = stop;
    const thrice = <T>(work: () => Promise<T>) => this.#thrice(work, signal);
    // Of a run that stopped, or of the try before.
    const left = await this.tenants.run(scope, (tx) => leftBefore(tx, row, this.clock.now()));
    if (left === null) throw new Ended('gone');
    await this.cleaner.remove(scope, left, false);
    const sink = new PartSink({
      scope,
      storage: this.storage,
      thrice,
      signal,
      store: {
        begin: async (part, n) => {
          const now = this.clock.now();
          making.begun.push(part);
          const held = await thrice(() =>
            this.tenants.run(scope, (tx) => beginPart(tx, row, part, n, now)),
          );
          if (!held) throw new Ended('gone');
        },
        end: async (id, done) => {
          const there = await thrice(() => this.tenants.run(scope, (tx) => endPart(tx, id, done)));
          if (!there) throw new Error('a part of an export lost its row');
        },
      },
    });
    try {
      const archive = new Archive(
        {
          tenants: this.tenants,
          storage: this.storage,
          scope,
          signal,
          thrice,
          out: (bytes) => sink.write(bytes),
          progress: (step, done, total) => {
            making.progress = { step, done, total };
          },
        },
        {
          withFiles: row.withFiles,
          clinical: row.clinical,
          password,
          now: this.clock.now(),
        },
      );
      await archive.write();
      await sink.finish();
    } finally {
      await sink.settled();
    }
    signal.throwIfAborted();
    await thrice(() => this.tenants.run(scope, (tx) => this.#ready(tx, making, sink.count)));
  }

  /** `count`: the parts that were written, each of which must be there. */
  async #ready(tx: Tx, { row, scope }: Making, count: number): Promise<void> {
    const now = this.clock.now();
    if (!(await stillOwner(tx, scope.userId))) throw new Ended('role_lost');
    const change = {
      state: 'ready',
      leaseUntil: null,
      step: null,
      progressPct: 100,
      done: 0,
      total: 0,
      readyAt: now,
      expiresAt: readyUntil(now),
      purgeOwed: false,
    } as const;
    if (!(await changeRun(tx, row, change, now))) {
      // Written already, by a commit whose answer was lost.
      const there = await findExport(tx, row.id);
      if (there?.state === 'ready' && there.runId === row.runId) return;
      throw new Ended('gone');
    }
    const parts = await partsOf(tx, [row.id]);
    const whole = parts.every((p, i) => p.n === i + 1 && p.bytes !== null && p.wrappedKey !== null);
    if (!whole || parts.length !== count) throw new Error('an export lost a part');
    await auditExport(tx, {
      tenantId: scope.tenantId,
      exportId: row.id,
      actorId: null,
      event: 'clinic.export_finished',
      data: { parts: String(parts.length) },
    });
  }

  /** It ended before its end: the row says how, and nothing of it stays. */
  async #over(making: Making, err: unknown): Promise<void> {
    const { row, scope, stop, begun } = making;
    const reason: unknown = stop.signal.aborted ? stop.signal.reason : err;
    const why = reason instanceof Ended ? reason.why : null;
    if (why === null) this.#log.error(this.#about(making, err), 'an export failed');
    const now = this.clock.now();
    await this.tenants.run(scope, async (tx) => {
      if (why === 'closing') {
        const change = { state: 'stopped', leaseUntil: null, step: null, purgeOwed: true } as const;
        await changeRun(tx, row, change, now);
      } else if (why === null) {
        const change = { state: 'failed', leaseUntil: null, step: null } as const;
        await changeRun(tx, row, { ...change, endedAt: now, purgeOwed: true }, now);
      } else if (why === 'role_lost' && (await noteDeleted(tx, row.id, null, now))) {
        await auditExport(tx, {
          tenantId: scope.tenantId,
          exportId: row.id,
          actorId: null,
          event: 'clinic.export_deleted',
          data: { why },
        });
      }
    });
    // A server that closes leaves them to the next; a line deleted meanwhile names them no more.
    if (why === 'closing') return;
    for (const part of begun) await this.storage.remove(scope, part);
    const ids = begun.map(({ id }) => id);
    await this.tenants.run(scope, (tx) => partsGone(tx, ids, false));
  }

  /** Renews the lease and writes the progress, until `signal`. */
  async #pulses(making: Making, signal: AbortSignal): Promise<void> {
    let renewed = Date.now();
    let written: Progress | null = null;
    for (;;) {
      await this.#sleep(this.pace.pulseMs, signal, false);
      if (signal.aborted) return;
      const { progress } = making;
      const renew = Date.now() - renewed >= this.pace.leaseMs;
      if (!renew && progress === written) continue;
      try {
        const end = await this.#pulse(making, progress, renew);
        if (end) making.stop.abort(new Ended(end));
        written = progress;
        if (renew) renewed = Date.now();
      } catch (err) {
        // The next one may do; the lease holds a few of them.
        this.#log.warn(this.#about(making, err), 'the progress of an export was not written');
      }
    }
  }

  #pulse({ row, scope }: Making, progress: Progress | null, renew: boolean): Promise<End | null> {
    return this.tenants.run(scope, async (tx) => {
      if (renew && !(await stillOwner(tx, scope.userId))) return 'role_lost';
      const now = this.clock.now();
      const change = {
        leaseUntil: leaseFrom(now),
        ...(progress && { ...progress, progressPct: percentOf(row.withFiles, progress) }),
      };
      return (await changeRun(tx, row, change, now)) ? null : 'gone';
    });
  }

  /** What the storage or the database did not answer is asked again, twice. */
  async #thrice<T>(work: () => Promise<T>, signal: AbortSignal): Promise<T> {
    for (const wait of this.pace.waitsMs) {
      try {
        return await work();
      } catch (err) {
        if (!isTransientError(err)) throw err;
        await this.#sleep(wait, signal);
      }
    }
    return work();
  }

  async #sleep(ms: number, signal: AbortSignal, throws = true): Promise<void> {
    await sleep(ms, undefined, { signal, ref: false }).catch(() => undefined);
    if (throws) signal.throwIfAborted();
  }

  #about({ row }: Making, err: unknown) {
    return { err: describeError(err), tenantId: row.tenantId, exportId: row.id };
  }
}
