// «ملف المريض · السجل السريري» (spec A-07 criteria 15, 16, 28, 29, 46, 48; slice A-07-05; the
// screen contract's rows): the alert chips, the cards, the timeline and a visit in its row. The
// problems, the history and the vitals are the patient's in every branch; visits are those of the
// branches the member reads (timeline.ts). A merged chart's id answers with the kept chart.
import { Inject, Injectable } from '@nestjs/common';
import {
  CHART_RULES,
  type ChartSummary,
  type ChartTimeline,
  type ClinicalAction,
  type clinicalChartTimeline,
  type PatientAlerts,
  type RequestQuery,
  type VisitBrief,
} from '@shifa/contracts';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { DEFAULT_TIME_ZONE, todayIn } from '../scheduling/index.ts';
import { headOf } from './age.ts';
import { alertsOf, medicationsOf } from './alerts.ts';
import {
  auditedRead,
  keptRecord,
  mayConfirm,
  mayEditHistory,
  recordViewRow,
} from './chart-access.ts';
import { activeProblems, diagnosesOf, problemViews } from './diagnoses-store.ts';
import { DIAGNOSIS_LISTS, type DiagnosisLists } from './diagnosis-list.ts';
import { activeHistory, lastReview } from './history-store.ts';
import {
  chartDoctors,
  chartVisitRows,
  chartVisits,
  cursorAt,
  cursorOf,
  labelOf,
  readableBranches,
  trendOf,
} from './timeline.ts';
import { type ClinicalWho, readableVisit } from './visit-access.ts';
import { sectionsOf } from './visit-store.ts';
import { visitViewRow } from './visit-view.ts';
import { rangesInForce, VITAL_RANGE_VERSIONS, type VitalRangeVersions } from './vital-ranges.ts';
import { setsOfVisit, vitalsViews } from './vitals-store.ts';

/** The note's section a visit is read by in its row. */
const CHIEF_COMPLAINT = 'chief_complaint';

@Injectable()
export class ChartService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(DIAGNOSIS_LISTS) private readonly lists: DiagnosisLists,
    @Inject(VITAL_RANGE_VERSIONS) private readonly ranges: VitalRangeVersions,
  ) {}

  /** The day a chart is read on: it belongs to no branch. */
  #today(): string {
    return todayIn(DEFAULT_TIME_ZONE, this.clock);
  }

  alerts(who: ClinicalWho, patientId: string, requestId: string): Promise<PatientAlerts> {
    return auditedRead(this.tenants, who, async (tx) => {
      const chart = await keptRecord(tx, who, patientId);
      const rows = await activeHistory(tx, chart.id);
      const today = this.#today();
      return {
        answer: { patient: headOf(chart, today), alerts: alertsOf(this.lists, rows, today) },
        row: recordViewRow(who, chart.id, 'alerts', requestId),
      };
    });
  }

  summary(who: ClinicalWho, patientId: string, requestId: string): Promise<ChartSummary> {
    return auditedRead(this.tenants, who, async (tx) => {
      const chart = await keptRecord(tx, who, patientId);
      const history = await activeHistory(tx, chart.id);
      const problems = await activeProblems(tx, chart.id);
      const branches = await readableBranches(tx, who, chart.id);
      const visits = await chartVisitRows(tx, chart.id, branches, {
        limit: CHART_RULES.lastVisits,
      });
      const { ageBand } = headOf(chart, this.#today());
      const ranges = await rangesInForce(tx, who.scope.tenantId, this.ranges);
      const allowed: ClinicalAction[] = [
        ...(mayEditHistory(who, chart) ? (['edit_history', 'mark_reviewed'] as const) : []),
        ...(mayConfirm(who, chart) ? (['resolve_problem'] as const) : []),
      ];
      const answer: ChartSummary = {
        problems: await problemViews(tx, this.lists, problems),
        medications: medicationsOf(history),
        lastVisits: await chartVisits(tx, this.lists, visits),
        vitalsTrend: await trendOf(tx, chart.id, ageBand, ranges),
        reviewedHistory: await lastReview(tx, chart.id),
        allowed,
      };
      return { answer, row: recordViewRow(who, chart.id, 'summary', requestId) };
    });
  }

  timeline(
    who: ClinicalWho,
    patientId: string,
    { type, doctorId, before }: RequestQuery<typeof clinicalChartTimeline>,
    requestId: string,
  ): Promise<ChartTimeline> {
    return auditedRead(this.tenants, who, async (tx) => {
      const chart = await keptRecord(tx, who, patientId);
      const branches = await readableBranches(tx, who, chart.id);
      const page = CHART_RULES.timelinePage;
      // Files join in A-07-09; until then a timeline of files alone is empty.
      const found =
        type === 'files'
          ? []
          : await chartVisitRows(tx, chart.id, branches, {
              doctorId,
              before: before === undefined ? undefined : cursorOf(before),
              limit: page + 1,
            });
      const rows = found.slice(0, page);
      const last = rows.at(-1);
      const visits = await chartVisits(tx, this.lists, rows);
      return {
        answer: {
          items: visits.map((visit) => ({ kind: 'visit' as const, at: visit.at, visit })),
          doctors: await chartDoctors(tx, chart.id, branches),
          next: found.length > page && last ? cursorAt(last) : null,
        },
        row: recordViewRow(who, chart.id, 'timeline', requestId),
      };
    });
  }

  /** A visit in its timeline row (criterion 48), audited as a view of it. */
  brief(who: ClinicalWho, visitId: string, requestId: string): Promise<VisitBrief> {
    return auditedRead(this.tenants, who, async (tx) => {
      const { row } = await readableVisit(tx, who, visitId);
      const sections = await sectionsOf(tx, row.id);
      const diagnoses = await diagnosesOf(tx, row.id);
      const [vitals] = await vitalsViews(tx, (await setsOfVisit(tx, row.id)).slice(0, 1));
      return {
        answer: {
          visitId: row.id,
          chiefComplaint: sections.get(CHIEF_COMPLAINT)?.text ?? '',
          diagnoses: diagnoses.map((d) => labelOf(this.lists, d)),
          vitals: vitals ?? null,
        },
        row: visitViewRow(who, row, requestId),
      };
    });
  }
}
