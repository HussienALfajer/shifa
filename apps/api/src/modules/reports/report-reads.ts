// How reports, doctors' statements and the report files read (spec A-12 criterion 7; slices A-12-02,
// A-12-03): in one snapshot, within the member's reads of a minute, and the long ones by turns. A
// statement past the database's limit asks for a shorter period.
import { Inject, Injectable } from '@nestjs/common';
import { REPORT_LIMITS, type ReportKey } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { sql } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError, errorClass } from '../../platform/errors.ts';
import { MemberLimit } from '../patients/index.ts';
import { isEventReport } from './event-reports.ts';
import { daysIn, MONTH_BUCKET_FROM } from './periods.ts';
import { Turns } from './turns.ts';

const STATEMENT_TIMEOUT = '57014';

/** Compiling a report's statement takes longer than running it. For this transaction only. */
export const PLAIN = sql`select set_config('jit', 'off', true)`;

/**
 * A year of a clinic is tens of thousands of documents read whole (criterion 7), unlike any other
 * request: sums and joins in memory and not on disk, and a second and third processor when free.
 * For this transaction only, and only for a long period: a month does not need it.
 */
const FOR_LONG_READS = sql`select set_config('jit', 'off', true), set_config('work_mem', '64MB', true),
  set_config('hash_mem_multiplier', '2', true), set_config('parallel_setup_cost', '100', true),
  set_config('parallel_tuple_cost', '0.01', true)`;

const LONG_TURNS = { all: 3, each: 2, waiting: 20 };

const limited = () => new ApiError(429, 'rate_limited');

/** Whether the report reads a long period whole: past a quarter, where its series goes by month. */
export const isLong = (
  key: ReportKey,
  q: { from?: string | undefined; to?: string | undefined },
): boolean =>
  isEventReport(key) &&
  q.from !== undefined &&
  q.to !== undefined &&
  daysIn({ from: q.from, to: q.to }) >= MONTH_BUCKET_FROM;

/** 503 `report_timeout` for a statement the database stopped at its limit. */
export async function withinTime<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (err) {
    if (errorClass(err).code === STATEMENT_TIMEOUT) throw new ApiError(503, 'report_timeout');
    throw err;
  }
}

@Injectable()
export class ReportReads {
  readonly #reads: MemberLimit;
  readonly #turns = new Turns(LONG_TURNS, limited);

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) clock: Clock,
  ) {
    this.#reads = new MemberLimit({ max: REPORT_LIMITS.readsPerMinute, windowMs: 60_000 }, clock);
  }

  /** A read a member asked for: 429 `rate_limited` past their minute. */
  async asked<T>(scope: RequestScope, long: boolean, fn: (tx: Tx) => Promise<T>): Promise<T> {
    if (!this.#reads.take(scope)) throw limited();
    return this.run(scope, long, fn);
  }

  /** The same with no member waiting for it: a file made in the background. */
  run<T>(scope: RequestScope, long: boolean, fn: (tx: Tx) => Promise<T>): Promise<T> {
    const read = () =>
      this.tenants.read(scope, async (tx) => {
        await tx.execute(long ? FOR_LONG_READS : PLAIN);
        return fn(tx);
      });
    return withinTime(() => (long ? this.#turns.run(scope.tenantId, read) : read()));
  }
}
