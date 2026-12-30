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
  type TimelineItem,
  type VisitBrief,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { patientOverdue } from '../billing/index.ts';
import type { ClinicalChart } from '../patients/index.ts';
import { DEFAULT_TIME_ZONE, memberOfUser, todayIn } from '../scheduling/index.ts';
import { headOf } from './age.ts';
import { medicationsOf } from './alerts.ts';
import { AttachmentViews, mayAttach } from './attachment-views.ts';
import { type AttachmentRow, chartAttachments } from './attachments-store.ts';
import {
  auditedRead,
  keptRecord,
  mayConfirm,
  mayEditHistory,
  recordViewRow,
} from './chart-access.ts';
import { CONSENTS_PORT, type ConsentsPort, type RefusalRow } from './consents-port.ts';
import { activeProblems, diagnosesOf, problemViews } from './diagnoses-store.ts';
import { DIAGNOSIS_LISTS, type DiagnosisLists } from './diagnosis-list.ts';
import { type DocumentRow, documentHeads } from './documents-store.ts';
import { activeHistory, lastReview } from './history-store.ts';
import { drugsIn } from './rx-lines.ts';
import { mouthAccess } from './teeth-access.ts';
import {
  type Cursor,
  chartDoctors,
  chartVisitRows,
  chartVisits,
  cursorOf,
  labelOf,
  newestOf,
  readableBranches,
  trendOf,
} from './timeline.ts';
import {
  chartDocuments,
  documentBranches,
  KINDS_SHOWN,
  withDocumentDoctors,
} from './timeline-documents.ts';
import { alertsWith } from './told-by-patient.ts';
import { type ClinicalWho, mayRead, readableVisit } from './visit-access.ts';
import { CHIEF_COMPLAINT, sectionsOf, type VisitRow } from './visit-store.ts';
import { visitViewRow } from './visit-view.ts';
import { rangesInForce, VITAL_RANGE_VERSIONS, type VitalRangeVersions } from './vital-ranges.ts';
import { setsOfVisit, vitalsViews } from './vitals-store.ts';

/** A row of the timeline: one of the four. */
interface Row extends Cursor {
  readonly visit?: VisitRow;
  readonly file?: AttachmentRow;
  readonly document?: DocumentRow;
  readonly refusal?: RefusalRow;
}

@Injectable()
export class ChartService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(DIAGNOSIS_LISTS) private readonly lists: DiagnosisLists,
    @Inject(VITAL_RANGE_VERSIONS) private readonly ranges: VitalRangeVersions,
    @Inject(AttachmentViews) private readonly attachments: AttachmentViews,
    @Inject(CONSENTS_PORT) private readonly consents: ConsentsPort,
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
      const alerts = await alertsWith(tx, this.lists, chart.id, rows, today);
      return {
        answer: {
          patient: headOf(chart, today, await patientOverdue(tx, who, chart.id, this.clock)),
          alerts,
        },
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
        ...(mayAttach(who, chart) ? (['attach'] as const) : []),
      ];
      const answer: ChartSummary = {
        problems: await problemViews(tx, this.lists, problems),
        medications: medicationsOf(history),
        lastVisits: await chartVisits(tx, this.lists, visits),
        vitalsTrend: await trendOf(tx, chart.id, ageBand, ranges),
        reviewedHistory: await lastReview(tx, chart.id),
        allowed,
        teeth: await mouthAccess(tx, who, chart.id, null, this.clock.now()),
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
      const paging = {
        before: before === undefined ? undefined : cursorOf(before),
        limit: CHART_RULES.timelinePage + 1,
      };
      const shows = (wanted: 'visits' | 'files') => type === 'all' || type === wanted;
      const visits = shows('visits')
        ? await chartVisitRows(tx, chart.id, branches, { doctorId, ...paging })
        : [];
      const ofDoctor = doctorId === undefined ? undefined : { memberId: doctorId, branches };
      const files = shows('files')
        ? await chartAttachments(tx, chart.id, { ofDoctor, ...paging })
        : [];
      const written = await documentBranches(tx, who, chart.id);
      const kinds = KINDS_SHOWN[type] ?? [];
      const documents = await chartDocuments(tx, chart.id, written, { kinds, doctorId, ...paging });
      const refused = (await this.consents.refusalPlaces(tx, chart.id)).filter((p) =>
        mayRead(who, p.branchId),
      );
      const refusals = kinds.includes('dental_consent')
        ? await this.consents.refusals(tx, chart.id, {
            branches: [...new Set(refused.map((p) => p.branchId))],
            ...{ doctorId, ...paging },
          })
        : [];
      const { page, next } = newestOf<Row>(
        [
          visits.map((visit) => ({ at: visit.createdAt, id: visit.id, visit })),
          files.map((file) => ({ at: file.uploadedAt, id: file.id, file })),
          documents.map((document) => ({ at: document.issuedAt, id: document.id, document })),
          refusals.map((refusal) => ({ at: refusal.at, id: refusal.id, refusal })),
        ],
        CHART_RULES.timelinePage,
      );
      const doctors = await chartDoctors(tx, chart.id, branches);
      return {
        answer: {
          items: await this.#items(tx, who, chart, page),
          doctors: await withDocumentDoctors(tx, chart.id, written, {
            visits: doctors,
            others: refused.map((p) => p.doctorMemberId),
          }),
          next,
        },
        row: recordViewRow(who, chart.id, 'timeline', requestId),
      };
    });
  }

  /** The page's rows as they are shown, in its order. */
  async #items(
    tx: Tx,
    who: ClinicalWho,
    chart: ClinicalChart,
    page: readonly Row[],
  ): Promise<TimelineItem[]> {
    const none = { visit: null, attachment: null, document: null, consent: null, drugs: [] };
    const visits = await chartVisits(
      tx,
      this.lists,
      page.flatMap((p) => p.visit ?? []),
    );
    const files = await this.attachments.of(
      tx,
      who,
      chart,
      page.flatMap((p) => p.file ?? []),
    );
    const documents = page.flatMap((p) => p.document ?? []);
    const me = documents.length === 0 ? null : await memberOfUser(tx, who.scope.userId);
    const heads = await documentHeads(tx, who, me, documents);
    const consents = await this.consents.ofDocuments(
      tx,
      documents.flatMap((d) => (d.kind === 'dental_consent' ? d.id : [])),
    );
    const items = new Map<string, TimelineItem>();
    for (const visit of visits) {
      items.set(visit.visitId, { ...none, kind: 'visit', at: visit.at, visit });
    }
    for (const attachment of files) {
      const at = attachment.uploadedAt;
      items.set(attachment.id, { ...none, kind: 'attachment', at, attachment });
    }
    for (const row of documents) {
      const document = heads.get(row.id);
      if (!document) continue;
      const at = document.issuedAt;
      const consent = consents.get(row.id) ?? null;
      items.set(row.id, { ...none, kind: 'document', at, document, consent, drugs: drugsIn(row) });
    }
    for (const { id, at, consent } of page.flatMap((p) => p.refusal ?? [])) {
      items.set(id, { ...none, kind: 'consent', at: at.toISOString(), consent });
    }
    return page.flatMap((p) => items.get(p.id) ?? []);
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
