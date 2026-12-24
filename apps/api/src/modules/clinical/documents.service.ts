// Issued documents (spec A-08 criteria 10, 12, 21, 35, 36, 49, 50; OD-263; slice A-08-03): read as they
// were issued, one audit row for each opening, and cancelled by their own doctor alone, also after
// the visit is signed, with or without a replacement. Nobody cancels them once that doctor left.
import { randomUUID } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type CancelDocumentRequest,
  type CancelledDocument,
  DOCUMENT_PRINT_RULES,
  type DocumentView,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser } from '../appointments/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { clinicalChart, holdChart, MemberLimit } from '../patients/index.ts';
import { signal } from '../realtime/index.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { auditedRead, documentOpenedRow } from './chart-access.ts';
import { owePdf, printsOf } from './document-copies-store.ts';
import { cancelledMark, DocumentPictures, pageOf, picturesOf } from './document-paper.ts';
import { DocumentPdfs } from './document-pdfs.ts';
import {
  cancelDocument,
  type DocumentRow,
  documentHead,
  findDocument,
  lockDocument,
} from './documents-store.ts';
import { DRUG_LISTS, type DrugLists } from './drug-list.ts';
import { clinicDay, lockHistory } from './history-store.ts';
import { endingWith, endMedications } from './prescribed-medications.ts';
import {
  insertPrescription,
  linesOf,
  prescriptionOfDocument,
  replacementOf,
  writeLines,
} from './prescription-store.ts';
import { auditRx, type RxActor, signalRx } from './prescription-writes.ts';
import { readsInChart } from './print-access.ts';
import { beginReplacement, replacementReport } from './reports-store.ts';
import { saidOf } from './rx-lines.ts';
import { type ClinicalWho, mayRead, mayWrite, readable, rolesIn } from './visit-access.ts';
import { heldCommand, keepCommand, lockVisit } from './visit-store.ts';

@Injectable()
export class DocumentsService {
  readonly #reads: MemberLimit;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(DRUG_LISTS) private readonly drugs: DrugLists,
    @Inject(DocumentPictures) private readonly pictures: DocumentPictures,
    @Inject(DocumentPdfs) private readonly pdfs: DocumentPdfs,
  ) {
    this.#reads = new MemberLimit(
      { max: DOCUMENT_PRINT_RULES.readsPerMinute, windowMs: 60_000 },
      clock,
    );
  }

  async get(who: ClinicalWho, id: string, requestId: string): Promise<DocumentView> {
    const { scope } = who;
    if (!this.#reads.take(scope)) throw new ApiError(429, 'rate_limited');
    const { view, wanted } = await auditedRead(this.tenants, who, async (tx) => {
      const row = await findDocument(tx, id);
      if (!row || !(await readsInChart(tx, who, row))) throw new NotFoundException();
      const me = await memberOfUser(tx, scope.userId);
      const document = await documentHead(tx, who, me, row);
      // One issued before copies were kept is owed its own from its first opening.
      if (document.storedCopy === 'pending' && scope.readOnly !== true) {
        const { tenantId } = scope;
        await owePdf(tx, { tenantId, documentId: id, at: this.clock.now() });
      }
      const prints = await printsOf(tx, id);
      const names = await namesByUser(
        tx,
        prints.map((p) => p.printedBy),
      );
      const page = await pageOf(tx, row, cancelledMark(row));
      const view = {
        document,
        page,
        patientId: row.patientId,
        visitId: row.visitId,
        prints: prints.map(({ printedAt, printedBy, mark }) => ({
          at: printedAt.toISOString(),
          byName: names.get(printedBy) ?? null,
          copy: mark !== 'original',
        })),
        medicationsAdded: await endingWith(tx, this.drugs, row),
      };
      const answer = { view, wanted: picturesOf(row, page) };
      return { answer, row: documentOpenedRow(who, row.patientId, id, requestId) };
    });
    this.pdfs.nudge(scope);
    return { ...view, images: await this.pictures.forScreen(scope, wanted) };
  }

  cancel(
    who: ClinicalWho,
    id: string,
    body: CancelDocumentRequest,
    requestId: string,
  ): Promise<CancelledDocument> {
    const { tenantId, userId } = who.scope;
    const { commandId, reasonKey, note, replace } = body;
    const hash = this.hashes.of([id, reasonKey, note, body.endMedications, replace]);
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      const { row, me, archived } = await this.#own(tx, who, id);
      if (command) {
        const same =
          command.kind === 'document_cancel' &&
          command.userId === userId &&
          command.result.body === hash;
        if (!same) throw new ApiError(409, 'command_id_taken');
        const replacement = row.kind === 'prescription' ? replacementOf : replacementReport;
        const next = replace ? await replacement(tx, id) : undefined;
        const draftId = next?.state === 'draft' ? next.id : null;
        return { document: await documentHead(tx, who, me, row), draftId };
      }
      if (row.state === 'cancelled') throw new ApiError(409, 'already_cancelled');
      const actor: RxActor = { tenantId, userId, requestId, at: this.clock.now() };
      const ofPrescription = row.kind === 'prescription';
      // Only a prescription added medications. A report's draft is not written on such a chart.
      const ending = ofPrescription && body.endMedications;
      if (archived && (ending || (replace && !ofPrescription))) {
        throw new ApiError(409, 'patient_archived');
      }
      const cancelled = await cancelDocument(tx, actor, id, { reasonKey, note });
      let ended = 0;
      if (ending) {
        await lockHistory(tx, row.patientId);
        ended = await endMedications(tx, { ...actor, today: clinicDay(actor.at) }, this.drugs, row);
      }
      const { patientId, visitId, version } = cancelled;
      await auditRx(tx, actor, 'clinical.document_cancelled', id, {
        patientId,
        visitId,
        version,
        reasonKey,
        replace,
        endedMedications: ended,
      });
      const draftId = replace ? await this.#replacement(tx, actor, cancelled) : null;
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'document_cancel',
        targetId: id,
        result: { body: hash },
        userId,
      });
      const of = await prescriptionOfDocument(tx, id);
      if (of) await signalRx(tx, tenantId, of);
      const { branchId } = row;
      await signal(tx, tenantId, branchId, { kind: 'clinical.documents', branchId });
      return { document: await documentHead(tx, who, me, cancelled), draftId };
    });
  }

  /**
   * The member's own document held for its cancelling: 404 unread, 403 another doctor's. A
   * prescription is held by its visit; a report, which may have none, by its chart and its row.
   */
  async #own(
    tx: Tx,
    who: ClinicalWho,
    id: string,
  ): Promise<{ row: DocumentRow; me: string; archived: boolean }> {
    const found = await findDocument(tx, id);
    if (!found) throw new NotFoundException();
    if (found.kind === 'prescription') {
      if (found.visitId === null) throw new Error('a prescription without its visit');
      await readable(tx, who, await lockVisit(tx, found.visitId));
    } else {
      await holdChart(tx, found.patientId);
      await lockDocument(tx, id);
    }
    // Again under the lock: another tab may have cancelled it.
    const row = await findDocument(tx, id);
    if (!row) throw new NotFoundException();
    const chart = await clinicalChart(
      tx,
      who.scope,
      rolesIn(who.principal, row.branchId),
      row.patientId,
    );
    if (chart === null || !mayRead(who, row.branchId)) throw new NotFoundException();
    const me = await memberOfUser(tx, who.scope.userId);
    if (me === null || me !== row.doctorMemberId || !mayWrite(who, row.branchId)) {
      throw new ApiError(403, 'forbidden');
    }
    return { row, me, archived: chart.state === 'archived' };
  }

  /**
   * «إصدار بديل»: a draft of its lines and advice, or of its report's fields, that names it; no
   * reason given is copied.
   */
  async #replacement(tx: Tx, actor: RxActor, document: DocumentRow): Promise<string> {
    if (document.kind !== 'prescription') return (await beginReplacement(tx, actor, document)).id;
    const { id: documentId, visitId } = document;
    const issued = await prescriptionOfDocument(tx, documentId);
    if (!issued || visitId === null) throw new Error('a document without its prescription');
    const draft = await insertPrescription(tx, actor, {
      visitId,
      advice: issued.advice,
      replacesDocumentId: documentId,
    });
    const lines = (await linesOf(tx, [issued.id])).map((l) => ({ id: randomUUID(), ...saidOf(l) }));
    await writeLines(tx, actor.tenantId, draft.id, lines);
    await auditRx(tx, actor, 'clinical.prescription_added', draft.id, {
      visitId,
      replacesDocumentId: documentId,
    });
    return draft.id;
  }
}
