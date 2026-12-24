// The nine reports, their rows, the home and the calls about installments (spec A-12; slice
// A-12-02). A report is several statements over one snapshot, so its parts agree; reading one writes
// no chart read, because no chart is opened (criterion 42).
import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  type InstallmentCallRequest,
  type InstallmentCallResult,
  REPORT_LIMITS,
  type Report,
  type ReportKey,
  type ReportQuery,
  type ReportRows,
  type ReportRowsQuery,
  type ReportsHome,
  type ReportsHomeQuery,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { sql } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError, errorClass } from '../../platform/errors.ts';
import { MemberLimit } from '../patients/index.ts';
import { eventReport, isEventReport } from './event-reports.ts';
import { eventRows } from './event-rows.ts';
import { reportsHome } from './home.ts';
import { addCall } from './installment-calls.ts';
import { installmentRows, installments } from './installments.ts';
import { daysIn, MONTH_BUCKET_FROM } from './periods.ts';
import { receivableRows, receivables } from './receivables.ts';
import { clinicFacts, reportScope, type Who } from './report-scope.ts';
import { sessionRows, sessionsReport } from './sessions-report.ts';
import { Turns } from './turns.ts';

const STATEMENT_TIMEOUT = '57014';

/** Compiling a report's statement takes longer than running it. For this transaction only. */
const PLAIN = sql`select set_config('jit', 'off', true)`;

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
const isLong = (key: ReportKey, q: ReportQuery): boolean =>
  isEventReport(key) &&
  q.from !== undefined &&
  q.to !== undefined &&
  daysIn({ from: q.from, to: q.to }) >= MONTH_BUCKET_FROM;

@Injectable()
export class ReportsService {
  readonly #log = new Logger('Reports');
  readonly #reads: MemberLimit;
  readonly #turns = new Turns(LONG_TURNS, limited);

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {
    this.#reads = new MemberLimit({ max: REPORT_LIMITS.readsPerMinute, windowMs: 60_000 }, clock);
  }

  home(who: Who, query: ReportsHomeQuery): Promise<ReportsHome> {
    return this.#read(who, false, async (tx) =>
      reportsHome(tx, who, await clinicFacts(tx, who, query), query, this.clock),
    );
  }

  async report(who: Who, key: ReportKey, query: ReportQuery): Promise<Report> {
    const report = await this.#read(who, isLong(key, query), async (tx) => {
      const s = reportScope(who, await clinicFacts(tx, who, query), key, query, this.clock);
      if (isEventReport(key)) return eventReport(tx, s, key);
      if (key === 'receivables') return receivables(tx, who, s);
      return key === 'installments' ? installments(tx, who, s) : sessionsReport(tx, s);
    });
    if (report.reconciliation?.ok === false) {
      // Which report of which clinic, and nothing of its money (criterion 9).
      this.#log.error({ report: key, tenantId: who.scope.tenantId }, 'report not reconciled');
    }
    return report;
  }

  rows(who: Who, key: ReportKey, query: ReportRowsQuery): Promise<ReportRows> {
    return this.#read(who, isLong(key, query), async (tx) => {
      const s = reportScope(who, await clinicFacts(tx, who, query), key, query, this.clock);
      if (isEventReport(key)) return eventRows(tx, who, s, query);
      if (key === 'receivables') return receivableRows(tx, who, s, query);
      return key === 'installments'
        ? installmentRows(tx, who, s, query)
        : sessionRows(tx, who, s, query);
    });
  }

  call(who: Who, id: string, body: InstallmentCallRequest): Promise<InstallmentCallResult> {
    return this.tenants.run(who.scope, (tx) => addCall(tx, who, id, body, this.clock));
  }

  /** One snapshot; a statement past the database's limit asks for a shorter period (criterion 7). */
  async #read<T>(who: Who, long: boolean, fn: (tx: Tx) => Promise<T>): Promise<T> {
    if (!this.#reads.take(who.scope)) throw limited();
    const read = () =>
      this.tenants.read(who.scope, async (tx) => {
        await tx.execute(long ? FOR_LONG_READS : PLAIN);
        return fn(tx);
      });
    try {
      return await (long ? this.#turns.run(who.scope.tenantId, read) : read());
    } catch (err) {
      if (errorClass(err).code === STATEMENT_TIMEOUT) {
        throw new ApiError(503, 'report_timeout');
      }
      throw err;
    }
  }
}
