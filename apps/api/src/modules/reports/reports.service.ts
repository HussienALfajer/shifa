// The nine reports, their rows, the home and the calls about installments (spec A-12; slice
// A-12-02). A report is several statements over one snapshot, so its parts agree; reading one writes
// no chart read, because no chart is opened (criterion 42).
import { Inject, Injectable, Logger } from '@nestjs/common';
import type {
  InstallmentCallRequest,
  InstallmentCallResult,
  Report,
  ReportKey,
  ReportQuery,
  ReportRows,
  ReportRowsQuery,
  ReportsHome,
  ReportsHomeQuery,
} from '@shifa/contracts';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { reportsHome } from './home.ts';
import { addCall } from './installment-calls.ts';
import { reportOf, rowsOf } from './report-of.ts';
import { isLong, ReportReads } from './report-reads.ts';
import { clinicFacts, reportScope, type Who } from './report-scope.ts';

@Injectable()
export class ReportsService {
  readonly #log = new Logger('Reports');

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ReportReads) private readonly reads: ReportReads,
  ) {}

  home(who: Who, query: ReportsHomeQuery): Promise<ReportsHome> {
    return this.reads.asked(who.scope, false, async (tx) =>
      reportsHome(tx, who, await clinicFacts(tx, who, query), query, this.clock),
    );
  }

  async report(who: Who, key: ReportKey, query: ReportQuery): Promise<Report> {
    const report = await this.reads.asked(who.scope, isLong(key, query), async (tx) =>
      reportOf(
        tx,
        who,
        reportScope(who, await clinicFacts(tx, who, query), key, query, this.clock),
      ),
    );
    if (report.reconciliation?.ok === false) {
      // Which report of which clinic, and nothing of its money (criterion 9).
      this.#log.error({ report: key, tenantId: who.scope.tenantId }, 'report not reconciled');
    }
    return report;
  }

  rows(who: Who, key: ReportKey, query: ReportRowsQuery): Promise<ReportRows> {
    return this.reads.asked(who.scope, isLong(key, query), async (tx) =>
      rowsOf(
        tx,
        who,
        reportScope(who, await clinicFacts(tx, who, query), key, query, this.clock),
        query,
      ),
    );
  }

  call(who: Who, id: string, body: InstallmentCallRequest): Promise<InstallmentCallResult> {
    return this.tenants.run(who.scope, (tx) => addCall(tx, who, id, body, this.clock));
  }
}
