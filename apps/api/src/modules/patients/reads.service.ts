// The chart reads (spec A-03 criteria 11, 12, 18, 19, 22, 25, 33, 36, 41; slices A-03-02,
// A-03-07): the count, the summary with its read row, the owner's read log, the member's recent
// list and the impact of "my patients only". Every call runs in the scope the guard checked;
// "my patients only" applies to each through the reader. The summary's `patient.chart_viewed` row
// is written in the read's transaction, so a failed read writes none; a support session's READ
// ONLY transaction cannot hold it, so there it is written right after the read, before the answer
// is sent (TenantDb.recordRead), and a failure to write it fails the request.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  CHART_READS_PAGE_MAX,
  type ChartReadPage,
  type ChartReadsQuery,
  type MyPatientsImpact,
  type PatientChart,
  type PatientCount,
  type RecentPatients,
} from '@shifa/contracts';
import { patient } from '@shifa/db';
import { and, sql } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { type ChartRow, chartView, findChart, type MemberAccess, readerIn } from './charts.ts';
import { chartViewRow, myPatientsImpact, readLog, recentCharts, writeChartView } from './reads.ts';
import { viewerOf, visibleChart } from './visibility.ts';

@Injectable()
export class PatientReadsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * Active and archived charts the member may see (criteria 11, 22); `archived` only for those
   * who may archive.
   */
  count(
    scope: RequestScope,
    roles: readonly string[],
    withArchived: boolean,
  ): Promise<PatientCount> {
    return this.tenants.run(scope, async (tx) => {
      const viewer = await viewerOf(tx, scope.tenantId, scope.userId, roles);
      const rows = await tx
        .select({ state: patient.state, count: sql<number>`count(*)::int` })
        .from(patient)
        .where(and(visibleChart(viewer)))
        .groupBy(patient.state);
      const of = (state: ChartRow['state']) => rows.find((r) => r.state === state)?.count ?? 0;
      return {
        active: of('active'),
        archived: withArchived ? of('archived') : 0,
        limitedToMyPatients: viewer.limited,
      };
    });
  }

  /** Criteria 12, 18: the summary, and its one read row; 404 for none or hidden (criterion 11). */
  async get(
    scope: RequestScope,
    access: MemberAccess,
    id: string,
    requestId: string,
  ): Promise<PatientChart> {
    const view = await this.tenants.run(scope, async (tx) => {
      const reader = await readerIn(tx, scope, access, this.clock.now());
      const row = await findChart(tx, id, reader.viewer);
      if (!row) throw new NotFoundException();
      const chart = await chartView(tx, row, reader);
      if (scope.readOnly !== true) {
        await writeChartView(tx, scope, chartViewRow(chart, scope, access, requestId));
      }
      return chart;
    });
    if (scope.readOnly === true) {
      await this.tenants.recordRead(scope, chartViewRow(view, scope, access, requestId));
    }
    return view;
  }

  /** Criteria 19, 33, 36: the owner's log of the chart (writes no read row). */
  reads(
    scope: RequestScope,
    roles: readonly string[],
    id: string,
    query: ChartReadsQuery,
  ): Promise<ChartReadPage> {
    return this.tenants.run(scope, async (tx) => {
      // The owner's (a support session reads as the owner), who sees every chart; the rule
      // still applies, so the log never names a chart its reader could not open.
      const viewer = await viewerOf(tx, scope.tenantId, scope.userId, roles);
      if (!(await findChart(tx, id, viewer))) throw new NotFoundException();
      return readLog(tx, id, {
        page: query.page ?? 1,
        pageSize: query.pageSize ?? CHART_READS_PAGE_MAX,
        supportOnly: query.support === 'only',
      });
    });
  }

  /** Criterion 25: the member's own recently opened charts (writes no read row). */
  recent(scope: RequestScope, roles: readonly string[]): Promise<RecentPatients> {
    return this.tenants.run(scope, async (tx) => {
      const viewer = await viewerOf(tx, scope.tenantId, scope.userId, roles);
      return { items: await recentCharts(tx, scope.userId, viewer) };
    });
  }

  /** Criterion 41: numbers only. */
  impact(scope: RequestScope): Promise<MyPatientsImpact> {
    return this.tenants.run(scope, (tx) => myPatientsImpact(tx));
  }
}
