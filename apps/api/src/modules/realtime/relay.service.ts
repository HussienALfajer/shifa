// The relay (spec A-05 criteria 19, 20; slice A-05-05; ADR-0015): publishes the outbox's signals
// after their transactions commit. It runs every 500 ms and at once when nudged (after a request
// that wrote a signal); each run leases a batch of due rows across clinics (SKIP LOCKED, so
// several API processes share the work), publishes each channel's rows in id order, deletes the
// published ones and re-times the failed ones (1 s doubling to 30 s; a failed row holds back the
// rest of its channel in that run, so order is kept within a run; across retries a later row can go
// first, which clients absorb by comparing versions). Delivery is at least once: a duplicate or an
// older version is harmless (clients compare versions). A row older than 10 minutes is dropped and
// counted: a client that missed it refetches through recovery. Metrics carry no tenant, channel or
// payload value.
import { Logger } from '@nestjs/common';
import { metrics } from '@opentelemetry/api';
import { RealtimeSignal } from '@shifa/contracts';
import {
  claimSignals,
  type OutboxRow,
  retrySignals,
  type ShifaDb,
  signalBacklog,
  signalsDone,
} from '@shifa/db';
import { describeError } from '../../platform/errors.ts';
import type { Publisher } from './publisher.ts';

export interface RelayOptions {
  /** Between runs when not nudged. */
  intervalMs?: number;
  /** Rows leased per run. */
  batch?: number;
  /** A leased row is due again after this long if the relay never answers (a crash). */
  leaseMs?: number;
  /** Older rows are dropped, not published. */
  maxAgeMs?: number;
}

export interface RelayStats {
  published: number;
  failed: number;
  dropped: number;
}

const METER = 'shifa-api';

export class RelayService {
  readonly #log = new Logger('RealtimeRelay');
  readonly #intervalMs: number;
  readonly #batch: number;
  readonly #leaseMs: number;
  readonly #maxAgeMs: number;
  readonly #stats: RelayStats = { published: 0, failed: 0, dropped: 0 };
  readonly #counters = (() => {
    const meter = metrics.getMeter(METER);
    return {
      published: meter.createCounter('realtime.relay.published', {
        unit: '{signal}',
        description: 'Signals published to Centrifugo',
      }),
      failed: meter.createCounter('realtime.relay.publish_failures', {
        unit: '{signal}',
        description: 'Publish attempts that failed (retried later)',
      }),
      dropped: meter.createCounter('realtime.relay.dropped', {
        unit: '{signal}',
        description: 'Signals dropped as older than the limit, or with no Centrifugo configured',
      }),
    };
  })();
  #timer: NodeJS.Timeout | undefined;
  #running: Promise<void> | undefined;
  #again = false;
  #stopped = true;
  #backlog = { pending: 0, oldestSeconds: 0 };

  constructor(
    private readonly db: ShifaDb,
    private readonly publisher: Publisher,
    { intervalMs = 500, batch = 100, leaseMs = 10_000, maxAgeMs = 600_000 }: RelayOptions = {},
  ) {
    this.#intervalMs = intervalMs;
    this.#batch = batch;
    this.#leaseMs = leaseMs;
    this.#maxAgeMs = maxAgeMs;
    const meter = metrics.getMeter(METER);
    meter
      .createObservableGauge('realtime.outbox.pending', {
        unit: '{signal}',
        description: 'Signals waiting in the outbox',
      })
      .addCallback((r) => {
        r.observe(this.#backlog.pending);
      });
    meter
      .createObservableGauge('realtime.outbox.oldest_age', {
        unit: 's',
        description: 'Age of the oldest waiting signal',
      })
      .addCallback((r) => {
        r.observe(this.#backlog.oldestSeconds);
      });
  }

  start(): void {
    if (!this.#stopped) return;
    this.#stopped = false;
    this.#schedule(0);
  }

  /** Stops the timer and waits for a run in progress. */
  async stop(): Promise<void> {
    this.#stopped = true;
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = undefined;
    await this.#running;
  }

  /** Runs at once (a request committed a signal); a run in progress runs once more after. */
  nudge(): void {
    if (this.#stopped) return;
    if (this.#running) {
      this.#again = true;
      return;
    }
    this.#schedule(0);
  }

  stats(): RelayStats {
    return { ...this.#stats };
  }

  #schedule(ms: number): void {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#timer = undefined;
      this.#running = this.#tick().finally(() => {
        this.#running = undefined;
        if (this.#stopped) return;
        const again = this.#again;
        this.#again = false;
        this.#schedule(again ? 0 : this.#intervalMs);
      });
    }, ms);
    this.#timer.unref();
  }

  async #tick(): Promise<void> {
    try {
      // A full batch: there may be more due rows; run on before waiting.
      for (let i = 0; i < 20 && !this.#stopped; i++) {
        if ((await this.runOnce()) < this.#batch) break;
      }
      this.#backlog = await signalBacklog(this.db);
    } catch (err) {
      this.#log.warn({ err: describeError(err) }, 'realtime relay run failed');
    }
  }

  /** One batch: leased, published per channel in order, settled; how many rows were leased. */
  async runOnce(): Promise<number> {
    const rows = await claimSignals(this.db, this.#batch, this.#leaseMs);
    if (rows.length === 0) return 0;
    const done: string[] = [];
    const retry: string[] = [];
    const byChannel = new Map<string, OutboxRow[]>();
    const now = Date.now();
    for (const row of rows) {
      // Parsed again before it leaves (security review 1): only a strict signal is published.
      const valid = RealtimeSignal.safeParse(row.payload).success;
      if (!valid || now - row.createdAt.getTime() > this.#maxAgeMs || !this.publisher.live) {
        done.push(row.id);
        this.#count('dropped');
        continue;
      }
      const list = byChannel.get(row.channel) ?? [];
      list.push(row);
      byChannel.set(row.channel, list);
    }
    await Promise.all(
      [...byChannel.entries()].map(async ([channel, list]) => {
        let failed = false;
        for (const row of list) {
          if (failed) {
            retry.push(row.id);
            continue;
          }
          try {
            await this.publisher.publish(channel, row.payload);
            done.push(row.id);
            this.#count('published');
          } catch (err) {
            failed = true;
            retry.push(row.id);
            this.#count('failed');
            this.#log.warn({ err: describeError(err) }, 'realtime publish failed');
          }
        }
      }),
    );
    await signalsDone(this.db, done);
    await retrySignals(this.db, retry);
    return rows.length;
  }

  #count(what: keyof RelayStats): void {
    this.#stats[what] += 1;
    this.#counters[what].add(1);
  }
}
