// «ما يراه المريض» (spec A-11b criteria 21 to 24, 53 to 55, 70; OD-276; slice A-11b-03): what a visit
// shows its patient, read with one audit row, and changed by its own doctor over the version they
// read. Each write holds its subject first, then reads the release, so two at once are one after the
// other and the second is stale. Sent again by its command, it answers as things stand.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  RELEASE_RULES,
  type Release,
  type SendSummaryRequest,
  type SetReleaseRequest,
  type VisitRelease,
  type VisitSummaryDraft,
  type WithdrawSummaryRequest,
} from '@shifa/contracts';
import { type ClinicalCommandKind, clinicalDocument, type Tx, visitAddendum } from '@shifa/db';
import { and, desc, eq, gt, inArray, isNull, lt, ne, or } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { clinicRoles, namesByUser } from '../appointments/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { type ClinicalChart, clinicalChart } from '../patients/index.ts';
import { AttachmentViews, assertActive, attachmentChart, rightsOn } from './attachment-views.ts';
import { chartAttachments, lockAttachment } from './attachments-store.ts';
import { auditedRead } from './chart-access.ts';
import { DIAGNOSIS_LISTS, type DiagnosisLists } from './diagnosis-list.ts';
import type { DocumentRow } from './documents-store.ts';
import { heldDocument } from './own-document.ts';
import { PatientApp } from './patient-app.ts';
import { seenOf, standsInFor } from './release-seen.ts';
import {
  checkSummary,
  findRelease,
  type ReleaseActor,
  type ReleaseOf,
  type ReleaseRow,
  releasesOf,
  summaryOf,
  writeRelease,
} from './release-store.ts';
import {
  actionsOn,
  mayRelease,
  mayReleaseFiles,
  releasedDocuments,
  releasesDocument,
  releaseView,
  showOrHide,
  summaryActions,
  takeBackOnly,
} from './release-views.ts';
import { summaryDraft } from './summary-draft.ts';
import {
  assertOwn,
  type ClinicalWho,
  mayRead,
  ownWritable,
  type ReadableVisit,
  readable,
  readableVisit,
} from './visit-access.ts';
import { heldCommand, keepCommand, lockVisit } from './visit-store.ts';
import { visitViewRow } from './visit-view.ts';

/** A write of one release: its command, the subject it is on and the version it was read at. */
interface Change {
  readonly commandId: string;
  readonly kind: ClinicalCommandKind;
  readonly targetId: string;
  readonly expectVersion: number;
  readonly hash: string;
}

@Injectable()
export class ReleasesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(DIAGNOSIS_LISTS) private readonly lists: DiagnosisLists,
    @Inject(AttachmentViews) private readonly attachments: AttachmentViews,
    @Inject(PatientApp) private readonly app: PatientApp,
  ) {}

  get(who: ClinicalWho, visitId: string, requestId: string): Promise<VisitRelease> {
    return auditedRead(this.tenants, who, async (tx) => {
      const visit = await readableVisit(tx, who, visitId);
      const { row, chart, me } = visit;
      const release = await findRelease(tx, { visitId });
      const seen = await seenOf(tx, chart.id, [release]);
      const mine = ownWritable(who, visit) && mayRelease(who, row.branchId);
      const allowed = mine
        ? summaryActions(release, chart.state)
        : (await standsInFor(tx, who, row.doctorMemberId))
          ? takeBackOnly(release)
          : [];
      const own = (await documentsOf(tx, eq(clinicalDocument.visitId, visitId))).filter((d) =>
        mayRead(who, d.branchId),
      );
      // Read through the visit's branch alone («مرضاي فقط» may hide the chart elsewhere): its own
      // files, and nothing else of the chart.
      const roles = clinicRoles(who.principal);
      const whole = (await clinicalChart(tx, who.scope, roles, chart.id)) !== null;
      const older = whole ? await this.#older(tx, who, visit) : [];
      const files = (await chartAttachments(tx, chart.id)).filter(
        (f) => whole || f.visitId === visitId,
      );
      const view = visitViewRow(who, row, requestId);
      const answer: VisitRelease = {
        summary: release
          ? { ...(await summaryOf(tx, release)), release: releaseView(release, seen, allowed) }
          : null,
        documents: await releasedDocuments(tx, who, me, own, chart.state),
        attachments: await this.#files(tx, who, chart, files),
        older: await releasedDocuments(tx, who, me, older, chart.state),
        account: seen.account,
        addendumAfter: await addendumAfter(tx, visitId, release),
      };
      return { answer, row: { ...view, data: { ...view.data, part: 'release' } } };
    });
  }

  /** Files of the chart, each with what the patient sees of it. */
  async #files(
    tx: Tx,
    who: ClinicalWho,
    chart: ClinicalChart,
    rows: Awaited<ReturnType<typeof chartAttachments>>,
  ): Promise<VisitRelease['attachments']> {
    const rights = await rightsOn(tx, who, chart);
    const releases = await releasesOf(
      tx,
      'attachmentId',
      rows.map((r) => r.id),
    );
    const seen = await seenOf(tx, chart.id, [...releases.values()]);
    const may = await mayReleaseFiles(tx, who, rights.me, chart.id);
    return (await this.attachments.of(tx, who, chart, rows, rights)).map((file) => {
      const release = releases.get(file.id);
      const allowed = may ? showOrHide(release, chart.state) : [];
      return { ...file, release: releaseView(release, seen, allowed) };
    });
  }

  /** The chart's other papers from before the app began, of the branches the member reads. */
  async #older(tx: Tx, who: ClinicalWho, { row, chart }: ReadableVisit): Promise<DocumentRow[]> {
    const start = await this.app.startsAt(tx);
    if (start === null) return [];
    const { patientId, visitId, issuedAt, branchId } = clinicalDocument;
    const before = and(
      eq(patientId, chart.id),
      lt(issuedAt, start),
      or(isNull(visitId), ne(visitId, row.id)),
    );
    const places = await tx.selectDistinct({ branchId }).from(clinicalDocument).where(before);
    const read = places.map((p) => p.branchId).filter((id) => mayRead(who, id));
    if (read.length === 0) return [];
    return documentsOf(tx, and(before, inArray(branchId, read)), RELEASE_RULES.olderMax);
  }

  /** «جهّز الملخص»: what the doctor corrects before sending it. */
  draft(who: ClinicalWho, visitId: string, requestId: string): Promise<VisitSummaryDraft> {
    return auditedRead(this.tenants, who, async (tx) => {
      const visit = await readableVisit(tx, who, visitId);
      this.#assertSummary(who, visit);
      assertActive(visit.chart);
      return {
        answer: await summaryDraft(tx, this.lists, visit.row),
        row: visitViewRow(who, visit.row, requestId),
      };
    });
  }

  send(
    who: ClinicalWho,
    visitId: string,
    { commandId, expectVersion, ...words }: SendSummaryRequest,
    requestId: string,
  ): Promise<Release> {
    const hash = this.hashes.of([expectVersion, words.found, words.todo, words.followUp]);
    const change: Change = {
      commandId,
      kind: 'release_summary',
      targetId: visitId,
      expectVersion,
      hash,
    };
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, who.scope.tenantId, commandId);
      const visit = await readable(tx, who, await lockVisit(tx, visitId));
      const { chart } = visit;
      this.#assertSummary(who, visit);
      const of = { visitId };
      const row = await this.#changed(tx, who, change, command, of, async (before) => {
        assertActive(chart);
        const actor = this.#actor(who, chart.id, requestId);
        // The same words sent again are no new version for the patient to open: after an addendum,
        // they say that its doctor read the summary again.
        const same =
          before?.state === 'shown' &&
          JSON.stringify(await summaryOf(tx, before)) === JSON.stringify(words);
        if (same) {
          const unread = (await addendumAfter(tx, visitId, before)) !== null;
          return unread ? checkSummary(tx, actor, before) : before;
        }
        const next = { state: 'shown', how: 'by_doctor', words } as const;
        return writeRelease(tx, actor, of, before, next);
      });
      const allowed = summaryActions(row, chart.state);
      return releaseView(row, await seenOf(tx, chart.id, [row]), allowed);
    });
  }

  withdraw(
    who: ClinicalWho,
    visitId: string,
    { commandId, expectVersion }: WithdrawSummaryRequest,
    requestId: string,
  ): Promise<Release> {
    const hash = this.hashes.of([expectVersion]);
    const change: Change = {
      commandId,
      kind: 'release_withdraw',
      targetId: visitId,
      expectVersion,
      hash,
    };
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, who.scope.tenantId, commandId);
      const inStead = (doctor: string) => standsInFor(tx, who, doctor);
      const visit = await readable(tx, who, await lockVisit(tx, visitId), inStead);
      const { chart } = visit;
      const stead = await inStead(visit.row.doctorMemberId);
      if (!stead) this.#assertSummary(who, visit);
      const of = { visitId };
      const row = await this.#changed(tx, who, change, command, of, async (before) => {
        if (!before) throw new NotFoundException();
        if (before.state !== 'shown') return before;
        const words = await summaryOf(tx, before);
        const next = { state: 'withdrawn', how: 'by_doctor', words } as const;
        return writeRelease(tx, this.#actor(who, chart.id, requestId), of, before, next);
      });
      const allowed = stead ? takeBackOnly(row) : summaryActions(row, chart.state);
      return releaseView(row, await seenOf(tx, chart.id, [row]), allowed);
    });
  }

  setDocument(
    who: ClinicalWho,
    id: string,
    { commandId, shown, expectVersion }: SetReleaseRequest,
    requestId: string,
  ): Promise<Release> {
    const hash = this.hashes.of([expectVersion, shown]);
    const change: Change = {
      commandId,
      kind: 'release_document',
      targetId: id,
      expectVersion,
      hash,
    };
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, who.scope.tenantId, commandId);
      const inStead = async (doctor: string) => !shown && (await standsInFor(tx, who, doctor));
      const { row: document, chart, me } = await heldDocument(tx, who, id, inStead);
      const mine = releasesDocument(who, me, document);
      if (!mine && !(await inStead(document.doctorMemberId))) {
        throw new ApiError(403, 'forbidden');
      }
      const of = { documentId: id };
      const row = await this.#changed(tx, who, change, command, of, (before) => {
        if (shown && document.cancelReason === 'wrong_patient') {
          throw new ApiError(409, 'already_cancelled');
        }
        return this.#shown(tx, this.#actor(who, chart.id, requestId), chart, of, before, shown);
      });
      const allowed = mine ? actionsOn(document, row, chart.state) : takeBackOnly(row);
      return releaseView(row, await seenOf(tx, chart.id, [row]), allowed);
    });
  }

  setAttachment(
    who: ClinicalWho,
    id: string,
    { commandId, shown, expectVersion }: SetReleaseRequest,
    requestId: string,
  ): Promise<Release> {
    const hash = this.hashes.of([expectVersion, shown]);
    const change: Change = {
      commandId,
      kind: 'release_attachment',
      targetId: id,
      expectVersion,
      hash,
    };
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, who.scope.tenantId, commandId);
      const file = await lockAttachment(tx, id);
      if (!file) throw new NotFoundException();
      const chart = await attachmentChart(tx, who, file.patientId);
      const rights = await rightsOn(tx, who, chart);
      if (!rights.reads) throw new NotFoundException();
      if (!(await mayReleaseFiles(tx, who, rights.me, chart.id))) {
        throw new ApiError(403, 'forbidden');
      }
      const of = { attachmentId: id };
      const row = await this.#changed(tx, who, change, command, of, (before) => {
        if (file.hiddenAt !== null) throw new ApiError(409, 'file_hidden');
        return this.#shown(tx, this.#actor(who, chart.id, requestId), chart, of, before, shown);
      });
      const allowed = file.hiddenAt === null ? showOrHide(row, chart.state) : [];
      return releaseView(row, await seenOf(tx, chart.id, [row]), allowed);
    });
  }

  /** Shown or hidden by the doctor; already so: as it is. An archived chart shows nothing more. */
  async #shown(
    tx: Tx,
    actor: ReleaseActor,
    chart: ClinicalChart,
    of: ReleaseOf,
    before: ReleaseRow | undefined,
    shown: boolean,
  ): Promise<ReleaseRow | undefined> {
    if (shown) assertActive(chart);
    if ((before?.state === 'shown') === shown) return before;
    const state = shown ? 'shown' : 'withdrawn';
    return writeRelease(tx, actor, of, before, { state, how: 'by_doctor' });
  }

  /**
   * Runs `write` on the release as it is, once for a command: 409 `command_id_taken` for another use
   * of it, `stale` with who changed the release when it was read at another version.
   */
  async #changed(
    tx: Tx,
    { scope: { tenantId, userId } }: ClinicalWho,
    { commandId, kind, targetId, expectVersion, hash }: Change,
    command: Awaited<ReturnType<typeof heldCommand>>,
    of: ReleaseOf,
    write: (before: ReleaseRow | undefined) => Promise<ReleaseRow | undefined>,
  ): Promise<ReleaseRow | undefined> {
    const before = await findRelease(tx, of);
    if (command) {
      const same =
        command.kind === kind &&
        command.targetId === targetId &&
        command.userId === userId &&
        command.result.body === hash;
      if (!same) throw new ApiError(409, 'command_id_taken');
      return before;
    }
    if ((before?.version ?? 0) !== expectVersion) {
      if (!before) throw new ApiError(409, 'stale');
      const names = await namesByUser(tx, [before.by]);
      throw ApiError.stale({
        updatedAt: before.at.toISOString(),
        updatedByName: names.get(before.by) ?? null,
      });
    }
    const row = await write(before);
    const result = { body: hash };
    await keepCommand(tx, { tenantId, id: commandId, kind, targetId, result, userId });
    return row;
  }

  /** One's own signed visit, with the right to show it. */
  #assertSummary(who: ClinicalWho, visit: ReadableVisit): void {
    assertOwn(who, visit);
    if (!mayRelease(who, visit.row.branchId)) throw new ApiError(403, 'forbidden');
    if (visit.row.state !== 'signed') throw new ApiError(409, 'not_signed');
  }

  #actor({ scope }: ClinicalWho, patientId: string, requestId: string): ReleaseActor {
    const { tenantId, userId } = scope;
    return { tenantId, patientId, userId, requestId, at: this.clock.now() };
  }
}

function documentsOf(tx: Tx, where: ReturnType<typeof and>, limit = 1000): Promise<DocumentRow[]> {
  const { issuedAt, id } = clinicalDocument;
  return tx
    .select()
    .from(clinicalDocument)
    .where(where)
    .orderBy(desc(issuedAt), desc(id))
    .limit(limit);
}

/** The last addendum since its doctor last read the summary the patient sees (gap 20). */
async function addendumAfter(
  tx: Tx,
  visitId: string,
  release: ReleaseRow | undefined,
): Promise<string | null> {
  if (release?.state !== 'shown') return null;
  const { writtenAt } = visitAddendum;
  const [last] = await tx
    .select({ writtenAt })
    .from(visitAddendum)
    .where(and(eq(visitAddendum.visitId, visitId), gt(writtenAt, release.checkedAt ?? release.at)))
    .orderBy(desc(writtenAt))
    .limit(1);
  return last?.writtenAt.toISOString() ?? null;
}
