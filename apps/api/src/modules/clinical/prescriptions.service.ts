// «الوصفة» while it is a draft (spec A-08 criteria 5–8, 13–16, 36, 42; slice A-08-03; the screen
// contract's rows). The visit's doctor writes it, whole, over the version it was typed on; anyone
// who reads the visit reads it. Every answer runs the allergy check again. A drug that meets an
// allergy is kept with the doctor's reason, which answers the allergies it met then and no other.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  AcknowledgeAllergyRequest,
  AcknowledgedLine,
  LastPrescription,
  Prescription,
  PrescriptionPage,
  SavePrescriptionRequest,
} from '@shifa/contracts';
import { clinicalDocument, membership, type Tx } from '@shifa/db';
import { and, desc, eq } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { appointmentBranch, todayIn } from '../scheduling/index.ts';
import { headOf } from './age.ts';
import { auditedRead, keptRecord, recordViewRow } from './chart-access.ts';
import { DIAGNOSIS_LISTS, type DiagnosisLists } from './diagnosis-list.ts';
import { DRUG_LISTS, type DrugLists } from './drug-list.ts';
import { activeHistory } from './history-store.ts';
import {
  acknowledgeLine,
  deletePrescription,
  findPrescription,
  insertPrescription,
  linesOf,
  prescriptionOfDocument,
  touchPrescription,
  useTemplate,
  writeLines,
} from './prescription-store.ts';
import { prescriptionView } from './prescription-view.ts';
import {
  assertDraft,
  auditRx,
  documentIssued,
  heldPrescription,
  movedByDrugs,
  type RxActor,
  settled,
  signalRx,
  staleDraft,
} from './prescription-writes.ts';
import { assertLines, contentOf, drugBook, saidOf } from './rx-lines.ts';
import { AllergyChecks, sawAll } from './rx-safety.ts';
import { alertsWith } from './told-by-patient.ts';
import { assertOwn, type ClinicalWho, mayRead, readable, readableVisit } from './visit-access.ts';
import { heldCommand, keepCommand, lockVisit } from './visit-store.ts';
import { visitViewRow, writeView } from './visit-view.ts';
import { lastWeightOf } from './vitals-store.ts';

@Injectable()
export class PrescriptionsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(DIAGNOSIS_LISTS) private readonly lists: DiagnosisLists,
    @Inject(DRUG_LISTS) readonly drugs: DrugLists,
    @Inject(AllergyChecks) readonly checks: AllergyChecks,
  ) {}

  add(
    who: ClinicalWho,
    visitId: string,
    commandId: string,
    requestId: string,
  ): Promise<Prescription> {
    const { tenantId, userId } = who.scope;
    const hash = this.hashes.of([visitId]);
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      const visit = await readable(tx, who, await lockVisit(tx, visitId));
      assertOwn(who, visit);
      if (command) {
        const same =
          command.kind === 'prescription_add' &&
          command.userId === userId &&
          command.result.body === hash;
        const begun = same ? await findPrescription(tx, command.targetId) : undefined;
        if (!begun) throw new ApiError(409, 'command_id_taken');
        if (begun.documentId !== null) throw documentIssued(begun.documentId);
        await writeView(tx, who, visitViewRow(who, visit.row, requestId));
        return prescriptionView(tx, this, who, visit, begun);
      }
      if (visit.row.state !== 'draft') throw new ApiError(409, 'visit_signed');
      const actor = this.#actor(who, requestId);
      const row = await insertPrescription(tx, actor, { visitId });
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'prescription_add',
        targetId: row.id,
        result: { body: hash },
        userId,
      });
      await auditRx(tx, actor, 'clinical.prescription_added', row.id, { visitId });
      await signalRx(tx, tenantId, row);
      return prescriptionView(tx, this, who, visit, row);
    });
  }

  get(who: ClinicalWho, id: string, requestId: string): Promise<PrescriptionPage> {
    return auditedRead(this.tenants, who, async (tx) => {
      const row = await findPrescription(tx, id);
      if (!row) throw new NotFoundException();
      const visit = await readableVisit(tx, who, row.visitId);
      if (row.documentId !== null) throw documentIssued(row.documentId);
      const branch = await appointmentBranch(tx, visit.row.branchId);
      if (!branch) throw new Error('a visit without its branch');
      const today = todayIn(branch.timeZone, this.clock);
      const history = await activeHistory(tx, visit.chart.id);
      const answer: PrescriptionPage = {
        prescription: await prescriptionView(tx, this, who, visit, row),
        alerts: await alertsWith(tx, this.lists, visit.chart.id, history, today),
        patient: headOf(visit.chart, today),
        lastWeight: await lastWeightOf(tx, visit.chart.id),
      };
      return { answer, row: visitViewRow(who, visit.row, requestId) };
    });
  }

  save(
    who: ClinicalWho,
    id: string,
    body: SavePrescriptionRequest,
    requestId: string,
  ): Promise<Prescription> {
    const { tenantId, userId } = who.scope;
    const { commandId, expectVersion, lines, advice, usedTemplateId } = body;
    const hash = this.hashes.of([expectVersion, lines, advice, usedTemplateId ?? null]);
    return settled(this.tenants, who, requestId, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      const held = await heldPrescription(tx, who, id);
      const { visit } = held;
      assertDraft(held);
      const current = () => prescriptionView(tx, this, who, visit, held.row);
      if (command) {
        const same =
          command.kind === 'prescription_save' &&
          command.targetId === id &&
          command.userId === userId &&
          command.result.body === hash;
        if (!same) throw new ApiError(409, 'command_id_taken');
        await writeView(tx, who, visitViewRow(who, visit.row, requestId));
        return { answer: await current(), visit };
      }
      if (held.row.version !== expectVersion) return { answer: staleDraft(await current()), visit };
      assertLines(await drugBook(tx, this.drugs, lines), lines);
      const actor = this.#actor(who, requestId);
      const moved = await movedByDrugs(tx, actor, held);
      if (moved)
        return { answer: staleDraft(await prescriptionView(tx, this, who, visit, moved)), visit };
      await writeLines(tx, tenantId, id, lines);
      const row = await touchPrescription(tx, actor, id, { advice });
      if (usedTemplateId !== undefined && visit.me !== null) {
        await useTemplate(tx, visit.me, usedTemplateId, actor.at);
      }
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'prescription_save',
        targetId: id,
        result: { body: hash },
        userId,
        deviceTime: new Date(body.deviceTime),
      });
      const { visitId, version } = row;
      const count = lines.length;
      await auditRx(tx, actor, 'clinical.prescription_saved', id, { visitId, version, count });
      await signalRx(tx, tenantId, row);
      return { answer: await prescriptionView(tx, this, who, visit, row), visit };
    });
  }

  discard(who: ClinicalWho, id: string, expectVersion: number, requestId: string): Promise<void> {
    return settled(this.tenants, who, requestId, async (tx) => {
      const { row, visit } = await heldPrescription(tx, who, id);
      if (row.documentId !== null) throw documentIssued(row.documentId);
      if (row.version !== expectVersion) {
        return { answer: staleDraft(await prescriptionView(tx, this, who, visit, row)), visit };
      }
      const actor = this.#actor(who, requestId);
      await deletePrescription(tx, id);
      const { visitId, version } = row;
      await auditRx(tx, actor, 'clinical.prescription_discarded', id, { visitId, version });
      await signalRx(tx, actor.tenantId, { id, visitId, version: version + 1 });
      return { answer: undefined, visit };
    });
  }

  acknowledge(
    who: ClinicalWho,
    { id, lineId }: { id: string; lineId: string },
    { expectVersion, reason, seen }: AcknowledgeAllergyRequest,
    requestId: string,
  ): Promise<AcknowledgedLine> {
    return settled(this.tenants, who, requestId, async (tx) => {
      const held = await heldPrescription(tx, who, id);
      const { visit } = held;
      assertDraft(held);
      const before = await prescriptionView(tx, this, who, visit, held.row);
      if (held.row.version !== expectVersion) return { answer: staleDraft(before), visit };
      const met = before.lines.find((l) => l.id === lineId);
      if (!met) throw new NotFoundException();
      const { state, allergies } = met.safety;
      if (state !== 'match' && state !== 'related') {
        throw new RequestValidationError([
          { path: 'params.lineId', code: 'custom', reason: 'nothing_to_acknowledge' },
        ]);
      }
      // A reason answers what was read, and an allergy changes without moving the draft's version.
      if (!sawAll(met.safety, seen)) return { answer: staleDraft(before), visit };
      const actor = this.#actor(who, requestId);
      const moved = await movedByDrugs(tx, actor, held);
      if (moved)
        return { answer: staleDraft(await prescriptionView(tx, this, who, visit, moved)), visit };
      const itemIds = allergies.map((a) => a.historyItemId);
      const at = { prescriptionId: id, id: lineId };
      await acknowledgeLine(tx, actor, at, reason, state, allergies);
      const row = await touchPrescription(tx, actor, id);
      await auditRx(tx, actor, 'clinical.allergy_acknowledged', id, {
        visitId: row.visitId,
        version: row.version,
        lineId,
        historyItemIds: itemIds,
      });
      await signalRx(tx, actor.tenantId, row);
      const after = await prescriptionView(tx, this, who, visit, row);
      const line = after.lines.find((l) => l.id === lineId);
      if (!line) throw new Error('a line acknowledged and not found');
      return { answer: { line, version: after.version, updatedAt: after.updatedAt }, visit };
    });
  }

  /** «آخر وصفة» (criterion 7): of the branches the member reads visits in, cancelled ones aside. */
  last(who: ClinicalWho, patientId: string, requestId: string): Promise<LastPrescription> {
    return auditedRead(this.tenants, who, async (tx) => {
      const chart = await keptRecord(tx, who, patientId);
      const found = await this.#lastOf(tx, who, chart.id);
      const row = found && (await prescriptionOfDocument(tx, found.id));
      if (!row) throw new NotFoundException();
      const said = (await linesOf(tx, [row.id])).map(saidOf);
      const book = await drugBook(tx, this.drugs, said);
      return {
        answer: {
          documentId: found.id,
          issuedAt: found.issuedAt.toISOString(),
          doctorName: found.doctorName,
          lines: said.map((line) => contentOf(book, line)),
        },
        row: recordViewRow(who, chart.id, 'last_prescription', requestId),
      };
    });
  }

  async #lastOf(tx: Tx, who: ClinicalWho, chartId: string) {
    const { id, issuedAt, branchId, patientId, state, kind } = clinicalDocument;
    const issued = await tx
      .select({ id, issuedAt, branchId, doctorName: membership.displayName })
      .from(clinicalDocument)
      .innerJoin(membership, eq(membership.id, clinicalDocument.doctorMemberId))
      .where(and(eq(patientId, chartId), eq(state, 'issued'), eq(kind, 'prescription')))
      .orderBy(desc(issuedAt), desc(id));
    return issued.find((d) => mayRead(who, d.branchId));
  }

  #actor({ scope }: ClinicalWho, requestId: string): RxActor {
    const { tenantId, userId } = scope;
    return { tenantId, userId, requestId, at: this.clock.now() };
  }
}
