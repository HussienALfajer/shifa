// «التقارير» (spec A-08 criteria 19–21, 33, 47, 48, 50; slice A-08-05; the screen contract's rows). A
// report is written by one doctor, from a visit they may read or from the chart, over the version it
// was typed on; it is issued by them alone, under its own number, and from then on it is an issued
// document like any other (documents.service.ts). Starting one again goes on with the open draft.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AddReportRequest,
  DOCUMENT_PRINT_RULES,
  type IssuedDocument,
  type IssueReportRequest,
  PRESCRIPTION_RULES,
  type ReportAddressees,
  type ReportDraft,
  type ReportKind,
  type ReportPage,
  type SaveReportRequest,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { StoredFiles } from '../files/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { type ClinicalChart, MemberLimit } from '../patients/index.ts';
import { signal } from '../realtime/index.ts';
import { memberOfUser, todayIn } from '../scheduling/index.ts';
import { headOf } from './age.ts';
import { auditedRead, writableRecord } from './chart-access.ts';
import { DIAGNOSIS_LISTS, type DiagnosisLists } from './diagnosis-list.ts';
import { writeDocument } from './document-issue.ts';
import { branchZone, DocumentPictures, picturesNow } from './document-paper.ts';
import { DocumentPdfs } from './document-pdfs.ts';
import { findDocument } from './documents-store.ts';
import { activeHistory, lockHistory } from './history-store.ts';
import { documentIssued } from './prescription-writes.ts';
import { readsInChart } from './print-access.ts';
import { assertMayTick, IssueRelease, releasedDocument, tickedOtherwise } from './release-views.ts';
import { answersFor, saysTheSame } from './report-answers.ts';
import { prefillOf, sawAllergies, startingAnswers } from './report-facts.ts';
import {
  assertActive,
  type HeldReport,
  heldReport,
  ownReport,
  reportPage,
  reportView,
  reportViewRow,
  settledReport,
  staleReport,
} from './report-view.ts';
import {
  addresseesOf,
  auditReport,
  beginReplacement,
  deleteReport,
  findReport,
  insertReport,
  lockStart,
  openDraft,
  type ReportActor,
  type ReportRow,
  replacementReport,
  touchReport,
} from './reports-store.ts';
import { alertsWith } from './told-by-patient.ts';
import { type ClinicalWho, mayWrite, readableVisit } from './visit-access.ts';
import { heldCommand, keepCommand } from './visit-store.ts';
import { writeView } from './visit-view.ts';

@Injectable()
export class ReportsService {
  readonly #issues: MemberLimit;
  readonly #reads: MemberLimit;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(DIAGNOSIS_LISTS) readonly lists: DiagnosisLists,
    @Inject(StoredFiles) readonly files: StoredFiles,
    @Inject(DocumentPictures) private readonly pictures: DocumentPictures,
    @Inject(DocumentPdfs) private readonly pdfs: DocumentPdfs,
    @Inject(IssueRelease) private readonly release: IssueRelease,
  ) {
    const windowMs = 60_000;
    this.#issues = new MemberLimit({ max: PRESCRIPTION_RULES.issuesPerMinute, windowMs }, clock);
    this.#reads = new MemberLimit({ max: DOCUMENT_PRINT_RULES.readsPerMinute, windowMs }, clock);
  }

  add(
    who: ClinicalWho,
    patientId: string,
    { commandId, kind, visitId, replacesDocumentId }: AddReportRequest,
    requestId: string,
  ): Promise<ReportDraft> {
    const { tenantId, userId } = who.scope;
    const hash = this.hashes.of([patientId, kind, visitId ?? null, replacesDocumentId ?? null]);
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      const chart = await writableRecord(tx, who, patientId);
      const me = await memberOfUser(tx, userId);
      if (me === null) throw new ApiError(403, 'forbidden');
      let row: ReportRow;
      if (command) {
        const same =
          command.kind === 'report_add' &&
          command.userId === userId &&
          command.result.body === hash;
        const begun = same ? await findReport(tx, command.targetId) : undefined;
        if (!begun) throw new ApiError(409, 'command_id_taken');
        row = begun;
      } else {
        const actor = this.#actor(who, requestId);
        await lockStart(tx, me, chart.id);
        row =
          replacesDocumentId === undefined
            ? await this.#begin(tx, who, actor, { chart, me, kind, visitId })
            : await this.#replace(tx, who, actor, { chart, me, kind, replacesDocumentId });
        await keepCommand(tx, {
          tenantId,
          id: commandId,
          kind: 'report_add',
          targetId: row.id,
          result: { body: hash },
          userId,
        });
      }
      if (row.documentId !== null) throw documentIssued(row.documentId);
      await writeView(tx, who, reportViewRow(who, { row, chart }, requestId));
      return reportView(tx, this, who, { row, chart });
    });
  }

  /** The doctor's open draft of this kind there, or a new one with what the record gives it. */
  async #begin(
    tx: Tx,
    who: ClinicalWho,
    actor: ReportActor,
    of: { chart: ClinicalChart; me: string; kind: ReportKind; visitId: string | undefined },
  ): Promise<ReportRow> {
    const { chart, me: memberId, kind } = of;
    const visit = of.visitId === undefined ? null : (await readableVisit(tx, who, of.visitId)).row;
    if (visit !== null && visit.patientId !== chart.id) throw new NotFoundException();
    const branchId = visit?.branchId ?? who.scope.branchId;
    if (!branchId || !mayWrite(who, branchId)) throw new ApiError(403, 'forbidden');
    const visitId = visit?.id ?? null;
    const place = { memberId, patientId: chart.id, visitId, branchId };
    const open = await openDraft(tx, { ...place, kind });
    if (open) return open;
    const today = todayIn(await branchZone(tx, branchId), this.clock);
    const prefill = await prefillOf(tx, this.lists, chart.id, visit);
    const answers = startingAnswers(kind, prefill, today);
    const row = await insertReport(tx, actor, { ...place, kind, answers });
    const data = { patientId: chart.id, visitId, kind };
    await auditReport(tx, actor, 'clinical.report_added', row.id, data);
    return row;
  }

  /** The draft instead of one's own cancelled report, begun once (criterion 50). */
  async #replace(
    tx: Tx,
    who: ClinicalWho,
    actor: ReportActor,
    of: { chart: ClinicalChart; me: string; kind: ReportKind; replacesDocumentId: string },
  ): Promise<ReportRow> {
    const document = await findDocument(tx, of.replacesDocumentId);
    if (
      document?.patientId !== of.chart.id ||
      document.doctorMemberId !== of.me ||
      document.kind !== of.kind ||
      document.state !== 'cancelled' ||
      !(await readsInChart(tx, who, document))
    ) {
      throw new NotFoundException();
    }
    if (!mayWrite(who, document.branchId)) throw new ApiError(403, 'forbidden');
    if (document.cancelReason === 'wrong_patient') {
      throw new RequestValidationError([
        { path: 'body.replacesDocumentId', code: 'custom', reason: 'replace_not_allowed' },
      ]);
    }
    return (
      (await replacementReport(tx, document.id)) ?? (await beginReplacement(tx, actor, document))
    );
  }

  async get(who: ClinicalWho, id: string, requestId: string): Promise<ReportPage> {
    if (!this.#reads.take(who.scope)) throw new ApiError(429, 'rate_limited');
    const { answer, wanted } = await auditedRead(this.tenants, who, async (tx) => {
      const held = await ownReport(tx, who, id);
      const { row, chart } = held;
      if (row.documentId !== null) throw documentIssued(row.documentId);
      const timeZone = await branchZone(tx, row.branchId);
      const today = todayIn(timeZone, this.clock);
      const report = await reportView(tx, this, who, held);
      const { frozen, signer } = await reportPage(tx, this, who, held, report);
      const answer = {
        report,
        patient: headOf(chart, today),
        alerts: await alertsWith(
          tx,
          this.lists,
          chart.id,
          await activeHistory(tx, chart.id),
          today,
        ),
        page: {
          ...frozen,
          number: null,
          replacesNumber: report.replaces?.number ?? null,
          mark: null,
          timeZone,
        },
        signing: { default: signer.signing, imageAvailable: signer.signature !== null },
        ...(await this.release.offer(tx, chart.id, row.kind, this.clock.now())),
      };
      return {
        answer: { answer, wanted: picturesNow(frozen, signer) },
        row: reportViewRow(who, held, requestId),
      };
    });
    return { ...answer, images: await this.pictures.forScreen(who.scope, wanted) };
  }

  save(
    who: ClinicalWho,
    id: string,
    { expectVersion, answers }: SaveReportRequest,
    requestId: string,
  ): Promise<ReportDraft> {
    return settledReport(this.tenants, who, requestId, async (tx) => {
      const held = await this.#draft(tx, who, id);
      const { row, chart } = held;
      const current = () => reportView(tx, this, who, held);
      if (saysTheSame(answers, row.answers)) {
        // Saved already: a lost answer, or another tab with the same words.
        await writeView(tx, who, reportViewRow(who, held, requestId));
        return { answer: await current(), held };
      }
      if (row.version !== expectVersion) return { answer: staleReport(await current()), held };
      const actor = this.#actor(who, requestId);
      const next = await touchReport(tx, actor, id, { answers: answersFor(row, answers) });
      await auditReport(tx, actor, 'clinical.report_saved', id, {
        patientId: chart.id,
        visitId: next.visitId,
        kind: next.kind,
        version: next.version,
        count: next.answers.length,
      });
      return { answer: await reportView(tx, this, who, { row: next, chart }), held };
    });
  }

  discard(who: ClinicalWho, id: string, expectVersion: number, requestId: string): Promise<void> {
    return settledReport(this.tenants, who, requestId, async (tx) => {
      const held = await heldReport(tx, who, id);
      const { row, chart } = held;
      if (row.documentId !== null) throw documentIssued(row.documentId);
      if (row.version !== expectVersion) {
        return { answer: staleReport(await reportView(tx, this, who, held)), held };
      }
      await deleteReport(tx, id);
      await auditReport(tx, this.#actor(who, requestId), 'clinical.report_discarded', id, {
        patientId: chart.id,
        visitId: row.visitId,
        kind: row.kind,
        version: row.version,
      });
      return { answer: undefined, held };
    });
  }

  /** The PDF kept with it is made after the answer (criterion 22). */
  async issue(
    who: ClinicalWho,
    id: string,
    body: IssueReportRequest,
    requestId: string,
  ): Promise<IssuedDocument> {
    if (!this.#issues.take(who.scope)) throw new ApiError(429, 'rate_limited');
    const { tenantId, userId } = who.scope;
    const { commandId, expectVersion, signing, seen, showInApp } = body;
    const sent = [expectVersion, signing, seen ?? null];
    // Without the tick a command keeps the hash it had before there was one.
    const hash = this.hashes.of(showInApp === undefined ? sent : [...sent, showInApp]);
    const head = await settledReport(this.tenants, who, requestId, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      const held = await heldReport(tx, who, id);
      const { row, chart } = held;
      if (command) {
        const same =
          command.kind === 'report_issue' &&
          command.targetId === id &&
          command.userId === userId &&
          command.result.body === hash;
        if (!same) throw new ApiError(409, 'command_id_taken');
      }
      // Whichever tab asks, it was issued once.
      if (row.documentId !== null) {
        // Asked for from another version than was issued: this document is not the paper seen there.
        if (!command && row.version !== expectVersion + 1) throw documentIssued(row.documentId);
        const issued = await findDocument(tx, row.documentId);
        if (!issued) throw new Error('an issued report without its document');
        const answer = await releasedDocument(tx, who, row.memberId, issued, chart.state);
        // Nor is one shown otherwise than it is now ticked: its doctor sees it as it is.
        if (!command && tickedOtherwise(answer, showInApp)) throw documentIssued(row.documentId);
        return { answer, held };
      }
      assertActive(chart);
      assertMayTick(who, row.branchId, showInApp);
      // An allergy being recorded now is either seen here or waits for this issue.
      await lockHistory(tx, chart.id);
      const report = await reportView(tx, this, who, held);
      if (row.version !== expectVersion || !sawAllergies(row.kind, report.prefill, seen)) {
        return { answer: staleReport(report), held };
      }
      if (report.missing.length > 0) {
        throw new RequestValidationError(
          report.missing.map((linkId) => ({
            path: `answers.${linkId}`,
            code: 'custom',
            reason: 'missing_required',
          })),
        );
      }
      const documentId = await this.#write(tx, who, held, report, body, requestId);
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'report_issue',
        targetId: id,
        result: { body: hash },
        userId,
      });
      const document = await findDocument(tx, documentId);
      if (!document) throw new Error('a report issued and not found');
      const answer = await releasedDocument(tx, who, row.memberId, document, chart.state);
      return { answer, held };
    });
    this.pdfs.nudge(who.scope);
    return head;
  }

  /** The numbered document, and the draft closed on it. */
  async #write(
    tx: Tx,
    who: ClinicalWho,
    held: HeldReport,
    report: ReportDraft,
    { signing, showInApp }: IssueReportRequest,
    requestId: string,
  ): Promise<string> {
    const { row, chart } = held;
    const { branchId, visitId, replacesDocumentId, kind } = row;
    const actor = this.#actor(who, requestId);
    const page = await reportPage(tx, this, who, held, report, signing);
    const id = await writeDocument(tx, actor, page, {
      patientId: chart.id,
      visitId,
      branchId,
      doctorMemberId: row.memberId,
      replacesDocumentId,
    });
    const released = { ...actor, patientId: row.patientId };
    await this.release.issued(tx, released, { documentId: id, kind }, showInApp);
    await touchReport(tx, actor, row.id, { state: 'issued', documentId: id });
    await auditReport(tx, actor, 'clinical.document_issued', id, {
      patientId: chart.id,
      visitId,
      reportId: row.id,
      kind,
      signing: page.frozen.signing,
      diagnosis: row.answers.some((a) => a.linkId === 'diagnosis'),
      layoutVersion: page.frozen.layoutVersion,
      replacesDocumentId,
    });
    await signal(tx, actor.tenantId, branchId, { kind: 'clinical.documents', branchId });
    return id;
  }

  /** «أحلت إليهم مؤخرًا» (improvement 12): from the member's own issued papers. */
  addressees(who: ClinicalWho, kind: ReportKind): Promise<ReportAddressees> {
    return this.tenants.run(who.scope, async (tx) => {
      const me = await memberOfUser(tx, who.scope.userId);
      return { items: me === null ? [] : await addresseesOf(tx, me, kind) };
    });
  }

  /** One's own report held for a write, while it is a draft on an active chart. */
  async #draft(tx: Tx, who: ClinicalWho, id: string): Promise<HeldReport> {
    const held = await heldReport(tx, who, id);
    if (held.row.documentId !== null) throw documentIssued(held.row.documentId);
    assertActive(held.chart);
    return held;
  }

  #actor({ scope }: ClinicalWho, requestId: string): ReportActor {
    const { tenantId, userId } = scope;
    return { tenantId, userId, requestId, at: this.clock.now() };
  }
}
