// Issued documents (spec A-08 criteria 10, 12, 21, 35, 36, 49, 50; OD-263; slice A-08-03): read as they
// were issued, one audit row for each opening, and cancelled by their own doctor alone, also after
// the visit is signed, with or without a replacement. Nobody cancels them once that doctor left.
import { randomUUID } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type CancelDocumentRequest,
  type CancelledDocument,
  type DocumentView,
  Frozen,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { clinicalChart } from '../patients/index.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { auditedRead, documentOpenedRow } from './chart-access.ts';
import {
  cancelDocument,
  type DocumentRow,
  documentHead,
  findDocument,
  numberOf,
  numberOfDocument,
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
import { saidOf } from './rx-lines.ts';
import { type ClinicalWho, mayRead, mayWrite, readable, rolesIn } from './visit-access.ts';
import { heldCommand, keepCommand, lockVisit } from './visit-store.ts';

@Injectable()
export class DocumentsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(DRUG_LISTS) private readonly drugs: DrugLists,
  ) {}

  get(who: ClinicalWho, id: string, requestId: string): Promise<DocumentView> {
    return auditedRead(this.tenants, who, async (tx) => {
      const row = await findDocument(tx, id);
      if (!row || !mayRead(who, row.branchId)) throw new NotFoundException();
      const roles = rolesIn(who.principal, row.branchId);
      if (!(await clinicalChart(tx, who.scope, roles, row.patientId))) {
        throw new NotFoundException();
      }
      const me = await memberOfUser(tx, who.scope.userId);
      const { replacesDocumentId } = row;
      const answer: DocumentView = {
        document: await documentHead(tx, who, me, row),
        page: {
          ...Frozen.parse(row.content),
          number: numberOf(row),
          replacesNumber:
            replacesDocumentId === null ? null : await numberOfDocument(tx, replacesDocumentId),
          mark: row.state === 'cancelled' ? { kind: 'cancelled', printedAt: null } : null,
        },
        patientId: row.patientId,
        visitId: row.visitId,
        prints: [],
        medicationsAdded: await endingWith(tx, this.drugs, row),
      };
      return { answer, row: documentOpenedRow(who, row.patientId, id, requestId) };
    });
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
      const { row, visitId, me, archived } = await this.#own(tx, who, id);
      if (command) {
        const same =
          command.kind === 'document_cancel' &&
          command.userId === userId &&
          command.result.body === hash;
        if (!same) throw new ApiError(409, 'command_id_taken');
        const next = replace ? await replacementOf(tx, id) : undefined;
        const draftId = next?.state === 'draft' ? next.id : null;
        return { document: await documentHead(tx, who, me, row), draftId };
      }
      if (row.state === 'cancelled') throw new ApiError(409, 'already_cancelled');
      const actor: RxActor = { tenantId, userId, requestId, at: this.clock.now() };
      if (body.endMedications && archived) throw new ApiError(409, 'patient_archived');
      const cancelled = await cancelDocument(tx, actor, id, { reasonKey, note });
      let ended = 0;
      if (body.endMedications) {
        await lockHistory(tx, row.patientId);
        ended = await endMedications(tx, { ...actor, today: clinicDay(actor.at) }, this.drugs, row);
      }
      const { patientId, version } = cancelled;
      await auditRx(tx, actor, 'clinical.document_cancelled', id, {
        patientId,
        visitId,
        version,
        reasonKey,
        replace,
        endedMedications: ended,
      });
      const draftId = replace ? await this.#replacement(tx, actor, visitId, id) : null;
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'document_cancel',
        targetId: id,
        result: { body: hash },
        userId,
      });
      await signalRx(tx, tenantId, { visitId, version });
      return { document: await documentHead(tx, who, me, cancelled), draftId };
    });
  }

  /** The member's own document under its visit's lock: 404 unread, 403 another doctor's. */
  async #own(
    tx: Tx,
    who: ClinicalWho,
    id: string,
  ): Promise<{ row: DocumentRow; visitId: string; me: string; archived: boolean }> {
    const found = await findDocument(tx, id);
    // A report written from the chart has no visit; its routes come with A-08-05.
    const visitId = found?.visitId;
    if (!visitId) throw new NotFoundException();
    const { me, chart } = await readable(tx, who, await lockVisit(tx, visitId));
    // Again under the lock: another tab may have cancelled it.
    const row = await findDocument(tx, id);
    if (!row) throw new NotFoundException();
    if (me === null || me !== row.doctorMemberId || !mayWrite(who, row.branchId)) {
      throw new ApiError(403, 'forbidden');
    }
    return { row, visitId, me, archived: chart.state === 'archived' };
  }

  /** «إصدار بديل»: a draft of its lines and advice that names it; no reason given is copied. */
  async #replacement(tx: Tx, actor: RxActor, visitId: string, documentId: string): Promise<string> {
    const issued = await prescriptionOfDocument(tx, documentId);
    if (!issued) throw new Error('a document without its prescription');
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
