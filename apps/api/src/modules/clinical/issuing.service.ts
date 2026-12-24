// Issuing a prescription (spec A-08 criteria 9, 12, 14, 21, 30, 37, 39; OD-260; slice A-08-03): the
// doctor's own act, apart from signing the visit. One transaction under the visit's lock and the
// history's checks the allergies against the chart as it is now, takes the number, freezes all the
// paper prints, closes the draft and adds the ticked medicines. Asked again it answers the document
// it issued, whichever tab asks.
import { randomUUID } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { missingParts } from '@shifa/clinical-templates/instruction';
import {
  DOCUMENT_PRINT_RULES,
  type DocumentHead,
  type IssuePrescriptionRequest,
  PRESCRIPTION_RULES,
  type Prescription,
  type PrescriptionLine,
  type PrescriptionPreview,
  type SigningChoice,
  type ValidationIssue,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { type ErrorFigures, RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { StoredFiles } from '../files/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { MemberLimit } from '../patients/index.ts';
import { signal } from '../realtime/index.ts';
import { auditedRead } from './chart-access.ts';
import { DIAGNOSIS_LISTS, type DiagnosisLists } from './diagnosis-list.ts';
import { owePdf } from './document-copies-store.ts';
import { type Page, prescriptionPage } from './document-page.ts';
import { branchZone, DocumentPictures, picturesNow } from './document-paper.ts';
import { DocumentPdfs } from './document-pdfs.ts';
import {
  documentHead,
  findDocument,
  insertDocument,
  nextSequence,
  numberOfDocument,
} from './documents-store.ts';
import { DRUG_LISTS, type DrugLists } from './drug-list.ts';
import { clinicDay, lockHistory } from './history-store.ts';
import { addMedications } from './prescribed-medications.ts';
import {
  drugsChangedSince,
  findPrescription,
  tickMedications,
  touchPrescription,
} from './prescription-store.ts';
import { prescriptionView } from './prescription-view.ts';
import {
  assertDraft,
  auditRx,
  type HeldPrescription,
  heldPrescription,
  Refusal,
  type RxActor,
  settled,
  signalRx,
  staleDraft,
} from './prescription-writes.ts';
import { AllergyChecks, meets } from './rx-safety.ts';
import { assertOwn, type ClinicalWho, readableVisit } from './visit-access.ts';
import { heldCommand, keepCommand } from './visit-store.ts';
import { visitViewRow } from './visit-view.ts';

const invalid = (
  path: string,
  reason: NonNullable<ValidationIssue['reason']>,
  figures?: ErrorFigures,
) => new RequestValidationError([{ path, code: 'custom', reason }], figures);

/** Lines still without a dose, a frequency or a duration (criterion 39). */
const incompleteIn = (lines: readonly PrescriptionLine[]): string[] =>
  lines
    .filter((l) => l.dose !== null && missingParts(l.dose, l.drug?.form).length > 0)
    .map((l) => l.id);

/** 409 with the lines that meet an allergy and have no reason for it (criterion 14). */
function unacknowledged(lines: readonly PrescriptionLine[]): Refusal | null {
  const met = lines.filter((l) => meets(l.safety) && l.safety.acknowledgement === null);
  if (met.length === 0) return null;
  const error = new ApiError(409, 'allergy_unacknowledged');
  error.figures = {
    lineIds: met.map((l) => l.id),
    lineAllergies: met.map(({ id, safety: { state, allergies } }) => ({
      lineId: id,
      state,
      allergies,
    })),
  };
  return new Refusal(error);
}

@Injectable()
export class IssuingService {
  readonly #limit: MemberLimit;
  readonly #previews: MemberLimit;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(DIAGNOSIS_LISTS) readonly lists: DiagnosisLists,
    @Inject(DRUG_LISTS) readonly drugs: DrugLists,
    @Inject(AllergyChecks) readonly checks: AllergyChecks,
    @Inject(StoredFiles) readonly files: StoredFiles,
    @Inject(DocumentPictures) private readonly pictures: DocumentPictures,
    @Inject(DocumentPdfs) private readonly pdfs: DocumentPdfs,
  ) {
    const max = PRESCRIPTION_RULES.issuesPerMinute;
    this.#limit = new MemberLimit({ max, windowMs: 60_000 }, clock);
    const { readsPerMinute } = DOCUMENT_PRINT_RULES;
    this.#previews = new MemberLimit({ max: readsPerMinute, windowMs: 60_000 }, clock);
  }

  /** «إصدار الوصفة» before the press: the page without its number; nothing is written. */
  async preview(
    who: ClinicalWho,
    id: string,
    choice: { signing: SigningChoice; diagnosis: boolean },
    requestId: string,
  ): Promise<PrescriptionPreview> {
    if (!this.#previews.take(who.scope)) throw new ApiError(429, 'rate_limited');
    const { preview, wanted } = await auditedRead(this.tenants, who, async (tx) => {
      const row = await findPrescription(tx, id);
      if (!row) throw new NotFoundException();
      const visit = await readableVisit(tx, who, row.visitId);
      assertOwn(who, visit);
      assertDraft({ row, visit });
      const { lines, safety } = await prescriptionView(tx, this, who, visit, row);
      const page = await prescriptionPage(tx, this, who, visit, row, lines, choice);
      const preview = {
        page: {
          ...page.frozen,
          number: null,
          replacesNumber:
            row.replacesDocumentId === null
              ? null
              : await numberOfDocument(tx, row.replacesDocumentId),
          mark: null,
          timeZone: await branchZone(tx, visit.row.branchId),
        },
        signing: { default: page.signer.signing, imageAvailable: page.signer.signature !== null },
        diagnoses: page.diagnoses,
        safety,
        incomplete: incompleteIn(lines),
      };
      const answer = { preview, wanted: picturesNow(page.frozen, page.signer) };
      return { answer, row: visitViewRow(who, visit.row, requestId) };
    });
    return { ...preview, images: await this.pictures.forScreen(who.scope, wanted) };
  }

  /** The PDF kept with it is made after the answer (criterion 22). */
  async issue(
    who: ClinicalWho,
    id: string,
    body: IssuePrescriptionRequest,
    requestId: string,
  ): Promise<DocumentHead> {
    const head = await this.#issue(who, id, body, requestId);
    this.pdfs.nudge(who.scope);
    return head;
  }

  #issue(
    who: ClinicalWho,
    id: string,
    body: IssuePrescriptionRequest,
    requestId: string,
  ): Promise<DocumentHead> {
    const { tenantId, userId } = who.scope;
    if (!this.#limit.take(who.scope)) throw new ApiError(429, 'rate_limited');
    const { commandId, expectVersion, signing, diagnosis, medicationLineIds } = body;
    const hash = this.hashes.of([expectVersion, signing, diagnosis, medicationLineIds]);
    return settled(this.tenants, who, requestId, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      const held = await heldPrescription(tx, who, id);
      const { row, visit } = held;
      if (command) {
        const same =
          command.kind === 'prescription_issue' &&
          command.targetId === id &&
          command.userId === userId &&
          command.result.body === hash;
        if (!same) throw new ApiError(409, 'command_id_taken');
      }
      if (row.documentId !== null) {
        const issued = await findDocument(tx, row.documentId);
        if (!issued) throw new Error('an issued prescription without its document');
        return { answer: await documentHead(tx, who, visit.me, issued), visit };
      }
      assertDraft(held);
      // An allergy being recorded now is either seen here or waits for this issue.
      await lockHistory(tx, visit.chart.id);
      const draft = await prescriptionView(tx, this, who, visit, row);
      if (row.version !== expectVersion) return { answer: staleDraft(draft), visit };
      if (await drugsChangedSince(tx, row)) {
        // Another version, so the doctor reads the lines as they would be printed now.
        const actor: RxActor = { tenantId, userId, requestId, at: this.clock.now() };
        const next = await touchPrescription(tx, actor, id);
        await signalRx(tx, tenantId, next);
        return { answer: staleDraft(await prescriptionView(tx, this, who, visit, next)), visit };
      }
      this.#assertReady(draft, medicationLineIds);
      const refused = unacknowledged(draft.lines);
      if (refused) return { answer: refused, visit };
      const page = await prescriptionPage(tx, this, who, visit, row, draft.lines, body);
      const actor: RxActor = { tenantId, userId, requestId, at: this.clock.now() };
      await tickMedications(tx, id, medicationLineIds);
      const documentId = await this.#write(tx, actor, held, page, medicationLineIds.length);
      const ticked = draft.lines.filter((l) => medicationLineIds.includes(l.id));
      if (ticked.length > 0) {
        if (visit.chart.state === 'archived') throw new ApiError(409, 'patient_archived');
        const document = { id: documentId, replaces: row.replacesDocumentId };
        const writer = { ...actor, today: clinicDay(actor.at) };
        await addMedications(tx, writer, visit.chart.id, document, ticked);
      }
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'prescription_issue',
        targetId: id,
        result: { body: hash },
        userId,
      });
      const document = await findDocument(tx, documentId);
      if (!document) throw new Error('a document issued and not found');
      return { answer: await documentHead(tx, who, visit.me, document), visit };
    });
  }

  #assertReady({ lines }: Prescription, medicationLineIds: readonly string[]): void {
    if (lines.length === 0) throw invalid('params.id', 'empty_prescription');
    const lineIds = incompleteIn(lines);
    if (lineIds.length > 0) throw invalid('params.id', 'incomplete_line', { lineIds });
    if (medicationLineIds.some((id) => !lines.some((l) => l.id === id))) {
      throw invalid('body.medicationLineIds', 'unknown_line');
    }
  }

  /** The numbered document, and the draft closed on it. */
  async #write(
    tx: Tx,
    actor: RxActor,
    { row, visit }: HeldPrescription,
    { frozen, signer }: Page,
    medications: number,
  ): Promise<string> {
    const { tenantId, userId, at } = actor;
    const id = randomUUID();
    const image = frozen.signing === 'image';
    const signature = image ? signer.signature : null;
    const stamp = image ? signer.stamp : null;
    const year = Number(frozen.issuedOn.slice(0, 4));
    // Last of the locks: the clinic's other doctors wait for the number alone.
    const sequence = await nextSequence(tx, tenantId, 'prescription', year);
    await insertDocument(tx, {
      tenantId,
      id,
      patientId: visit.chart.id,
      visitId: row.visitId,
      branchId: visit.row.branchId,
      doctorMemberId: visit.row.doctorMemberId,
      kind: 'prescription',
      year,
      sequence,
      issuedAt: at,
      issuedBy: userId,
      content: { ...frozen },
      signing: frozen.signing,
      signatureFileId: signature?.fileId ?? null,
      signatureClean: signature?.clean ?? null,
      stampFileId: stamp?.fileId ?? null,
      stampClean: stamp?.clean ?? null,
      logoFileId: frozen.clinic.logo?.fileId ?? null,
      replacesDocumentId: row.replacesDocumentId,
    });
    await owePdf(tx, { tenantId, documentId: id, at });
    const closed = await touchPrescription(tx, actor, row.id, { state: 'issued', documentId: id });
    await auditRx(tx, actor, 'clinical.document_issued', id, {
      patientId: visit.chart.id,
      visitId: row.visitId,
      prescriptionId: row.id,
      kind: 'prescription',
      signing: frozen.signing,
      diagnosis: frozen.diagnosis !== null,
      medications,
      layoutVersion: frozen.layoutVersion,
      replacesDocumentId: row.replacesDocumentId,
    });
    await signalRx(tx, tenantId, closed);
    const { branchId } = visit.row;
    await signal(tx, tenantId, branchId, { kind: 'clinical.documents', branchId });
    return id;
  }
}
