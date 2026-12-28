// Signing, addenda and deleting empty drafts (spec A-07 criteria 13, 19, 20, 38, 42; OD-228, OD-234;
// slice A-07-07; the screen contract's «الزيارة», «الملحق» and «بانتظار التوقيع» rows). Only the
// visit's doctor signs it, at the version they read, with a chief complaint, a diagnosis or a tooth record; one
// transaction extracts its content, adds to the problem list and locks it, and the database refuses
// any later change (visit_guard). Any doctor who may view the chart writes an addendum, which
// tells the visit's doctor. An empty draft is deleted by its doctor: the row stays, marked, and no
// read finds it.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { answerProblem } from '@shifa/clinical-templates';
import type {
  AddAddendumRequest,
  Addendum,
  DeletedVisits,
  SignVisitRequest,
  Visit,
} from '@shifa/contracts';
import { type Tx, visit } from '@shifa/db';
import { and, eq, isNotNull } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser, withDeadlockRetry } from '../appointments/index.ts';
import { visitLines } from '../billing/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { visitSignal } from '../realtime/index.ts';
import { appointmentBranch, memberOfUser } from '../scheduling/index.ts';
import { findAddendum, insertAddendum, unsignedSignal } from './addenda-store.ts';
import { AttachmentViews } from './attachment-views.ts';
import { diagnosesOf } from './diagnoses-store.ts';
import { DIAGNOSIS_LISTS, type DiagnosisLists } from './diagnosis-list.ts';
import { prescriptionsOf } from './prescription-store.ts';
import { draftHeads } from './prescription-view.ts';
import { addProblems, extract, servicesVersion } from './signing-store.ts';
import { hasTeeth } from './teeth-store.ts';
import { isEmptyVisit } from './unsigned.ts';
import {
  assertOwn,
  type ClinicalWho,
  mayWrite,
  type ReadableVisit,
  readable,
  readableVisit,
} from './visit-access.ts';
import {
  auditVisit,
  CHIEF_COMPLAINT,
  type ClinicalActor,
  heldCommand,
  keepCommand,
  lockVisit,
  sectionsOf,
  touchVisit,
  type VisitRow,
} from './visit-store.ts';
import { visitView, visitViewRow, writeView } from './visit-view.ts';
import { setsOfVisit } from './vitals-store.ts';

type Actor = ClinicalActor & { userId: string };
type Reason = 'empty_visit' | 'unknown_link_id';

const invalid = (path: string, reason: Reason) =>
  new RequestValidationError([{ path, code: 'custom', reason }]);

@Injectable()
export class SigningService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(DIAGNOSIS_LISTS) readonly lists: DiagnosisLists,
    @Inject(AttachmentViews) readonly attachments: AttachmentViews,
  ) {}

  sign(
    who: ClinicalWho,
    id: string,
    { expectVersion, expectServices }: SignVisitRequest,
    requestId: string,
  ): Promise<Visit> {
    return this.tenants.run(who.scope, async (tx) => {
      const { row } = await this.#own(tx, who, id);
      if (row.state !== 'draft') throw new ApiError(409, 'visit_signed');
      if (row.version !== expectVersion) {
        const names = await namesByUser(tx, [row.updatedBy]);
        throw ApiError.stale({
          updatedAt: row.updatedAt.toISOString(),
          updatedByName: names.get(row.updatedBy ?? '') ?? null,
        });
      }
      // Issued or discarded first (A-08 criterion 11).
      const drafts = await draftHeads(tx, await prescriptionsOf(tx, id, 'draft'));
      if (drafts.size > 0) {
        const refused = new ApiError(409, 'draft_prescription');
        refused.figures = { drafts: [...drafts.values()] };
        throw refused;
      }
      // Reception changes the services without moving the visit's version (visit-invoices.ts).
      const lines = await visitLines(tx, row, { lock: true });
      if (servicesVersion(lines) !== expectServices) {
        throw ApiError.stale({ updatedAt: row.updatedAt.toISOString(), updatedByName: null });
      }
      const complaint = (await sectionsOf(tx, id)).get(CHIEF_COMPLAINT)?.text ?? '';
      const diagnoses = await diagnosesOf(tx, id);
      // What a dentist recorded on teeth says why the patient came as well as a diagnosis does.
      if (complaint.trim() === '' && diagnoses.length === 0 && !(await hasTeeth(tx, id))) {
        throw invalid('body', 'empty_visit');
      }
      const branch = await appointmentBranch(tx, row.branchId);
      if (!branch) throw new Error('a visit without its branch');
      const actor = this.#actor(who, requestId);
      const sets = await setsOfVisit(tx, id);
      const counts = await extract(tx, actor, row, { lines, sets, diagnoses });
      await addProblems(tx, this.lists, actor, row, branch.timeZone, diagnoses);
      const signed = await touchVisit(tx, actor, id, {
        state: 'signed',
        signedAt: actor.at,
        signedBy: actor.userId,
      });
      const { patientId, version } = signed;
      await auditVisit(tx, actor, 'clinical.visit_signed', id, { patientId, version, ...counts });
      await visitSignal(tx, actor.tenantId, id, version);
      await unsignedSignal(tx, actor.tenantId, signed);
      const view = await visitView(tx, who, await readableVisit(tx, who, id), this);
      await writeView(tx, who, visitViewRow(who, signed, requestId));
      return view;
    });
  }

  addAddendum(
    who: ClinicalWho,
    visitId: string,
    { commandId, reason, otherReason, linkId, text }: AddAddendumRequest,
    requestId: string,
  ): Promise<Addendum> {
    const { tenantId, userId } = who.scope;
    const about = linkId ?? null;
    const other = otherReason ?? null;
    const hash = this.hashes.of([visitId, reason, other, about, text]);
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      const { row, me } = await readable(tx, who, await lockVisit(tx, visitId));
      if (me === null || !mayWrite(who, row.branchId)) throw new ApiError(403, 'forbidden');
      if (command) {
        const same =
          command.kind === 'addendum_add' &&
          command.userId === userId &&
          command.result.body === hash;
        const written = same ? await findAddendum(tx, command.targetId) : undefined;
        if (!written) throw new ApiError(409, 'command_id_taken');
        return written;
      }
      if (row.state !== 'signed') throw new ApiError(409, 'visit_not_signed');
      const template = { url: row.templateUrl, version: row.templateVersion };
      if (about !== null && answerProblem(template, about, '') !== null) {
        throw invalid('body.linkId', 'unknown_link_id');
      }
      const actor = this.#actor(who, requestId);
      const values = { tenantId, visitId, linkId: about, reason, otherReason: other, text };
      const notify = me === row.doctorMemberId ? null : row.doctorMemberId;
      const id = await insertAddendum(
        tx,
        { ...values, authorMemberId: me, writtenAt: actor.at },
        notify,
      );
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'addendum_add',
        targetId: id,
        result: { body: hash },
        userId,
      });
      const { version, patientId } = await touchVisit(tx, actor, visitId);
      await auditVisit(tx, actor, 'clinical.addendum_added', visitId, {
        patientId,
        addendumId: id,
        reason,
        linkId: about,
      });
      await visitSignal(tx, tenantId, visitId, version);
      if (notify !== null) await unsignedSignal(tx, tenantId, row);
      const written = await findAddendum(tx, id);
      if (!written) throw new Error('an addendum written and not found');
      return written;
    });
  }

  /**
   * «احذف الفارغة»: what holds something now, or was signed meanwhile, is kept and named in the
   * refusal (gap 14).
   */
  async deleteEmpty(
    who: ClinicalWho,
    visitIds: readonly string[],
    requestId: string,
  ): Promise<DeletedVisits> {
    const attempt = () =>
      this.tenants.run(who.scope, async (tx) => {
        const actor = this.#actor(who, requestId);
        const filled: string[] = [];
        // One order for every request, so two at once cannot wait in a circle.
        for (const id of [...visitIds].sort()) {
          if (await this.#isDeleted(tx, who, id)) continue;
          const { row } = await this.#own(tx, who, id);
          // Asked of drafts only, so a signed visit is never empty.
          if (await isEmptyVisit(tx, id)) await this.#discard(tx, actor, row);
          else filled.push(id);
        }
        return filled;
      });
    // The visits' charts are held in no order, and a merge of two of them may meet it.
    const kept = await withDeadlockRetry(attempt);
    // Thrown after the commit: the empty ones stay deleted.
    if (kept.length > 0) {
      const refused = new ApiError(409, 'not_empty');
      refused.figures = { visitIds: kept };
      throw refused;
    }
    return { deleted: visitIds.length };
  }

  async #discard(tx: Tx, actor: Actor, { id, patientId, appointmentId }: VisitRow): Promise<void> {
    const row = await touchVisit(tx, actor, id, {
      discardedAt: actor.at,
      discardedBy: actor.userId,
    });
    await auditVisit(tx, actor, 'clinical.visit_discarded', id, { patientId, appointmentId });
    await visitSignal(tx, actor.tenantId, id, row.version);
    await unsignedSignal(tx, actor.tenantId, row);
  }

  /** The member's own visit deleted before: a repeat of the request. */
  async #isDeleted(tx: Tx, who: ClinicalWho, id: string): Promise<boolean> {
    const me = await memberOfUser(tx, who.scope.userId);
    if (me === null) throw new NotFoundException();
    const rows = await tx
      .select({ id: visit.id })
      .from(visit)
      .where(and(eq(visit.id, id), eq(visit.doctorMemberId, me), isNotNull(visit.discardedAt)));
    return rows.length > 0;
  }

  /** The member's own visit, locked; 404 when they may not read it, 403 when another's. */
  async #own(tx: Tx, who: ClinicalWho, id: string): Promise<ReadableVisit> {
    const own = await readable(tx, who, await lockVisit(tx, id));
    assertOwn(who, own);
    return own;
  }

  #actor({ scope }: ClinicalWho, requestId: string): Actor {
    const { tenantId, userId } = scope;
    return { tenantId, userId, requestId, at: this.clock.now() };
  }
}
