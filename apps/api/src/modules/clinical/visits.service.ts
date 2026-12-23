// Opening and reading visits (spec A-07 criteria 1–4, 28, 29; slice A-07-02; the screen contract's
// «الزيارة» rows). The read's audit row is written in the read's transaction, so a failed read
// writes none; a support session's READ ONLY transaction cannot hold it, so there it follows the
// read before the answer is sent (TenantDb.recordRead), and failing to write it fails the request.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { OpenVisitRequest, Visit } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { isMergedChart, lockAppointment } from '../appointments/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { chartToBook, holdChart } from '../patients/index.ts';
import { bookingBranch, bookingType, memberOfUser } from '../scheduling/index.ts';
import { seeAddenda, unsignedSignal } from './addenda-store.ts';
import { AttachmentViews } from './attachment-views.ts';
import { DIAGNOSIS_LISTS, type DiagnosisLists } from './diagnosis-list.ts';
import {
  type ClinicalWho,
  mayRead,
  type ReadableVisit,
  readableByAppointment,
  readableVisit,
  rolesIn,
} from './visit-access.ts';
import { openVisit, openVisitForAppointment } from './visit-open.ts';
import {
  type ClinicalActor,
  findVisit,
  heldCommand,
  keepCommand,
  type VisitRow,
  visitOfAppointment,
} from './visit-store.ts';
import { visitView, visitViewRow, writeView } from './visit-view.ts';

const refused = (path: string, reason: 'appointment_not_in_room' | 'not_offered') =>
  new RequestValidationError([{ path, code: 'custom', reason }]);

const viewRow = (who: ClinicalWho, { id, patient, branchId }: Visit, requestId: string) =>
  visitViewRow(who, { id, patientId: patient.id, branchId }, requestId);

@Injectable()
export class VisitsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(DIAGNOSIS_LISTS) readonly lists: DiagnosisLists,
    @Inject(AttachmentViews) readonly attachments: AttachmentViews,
  ) {}

  /** What makes a repeat of a command the same opening. */
  #hash({ patientId, appointmentId, visitTypeId, branchId }: OpenVisitRequest): string {
    return this.hashes.of([patientId, appointmentId ?? null, visitTypeId ?? null, branchId]);
  }

  get(who: ClinicalWho, id: string, requestId: string): Promise<Visit> {
    return this.#read(who, requestId, (tx) => readableVisit(tx, who, id));
  }

  byAppointment(who: ClinicalWho, appointmentId: string, requestId: string): Promise<Visit> {
    return this.#read(who, requestId, (tx) => readableByAppointment(tx, who, appointmentId));
  }

  /** The fallback for an appointment in the room, and «زيارة بدون موعد» (criterion 2). */
  async open(who: ClinicalWho, body: OpenVisitRequest, requestId: string): Promise<Visit> {
    try {
      return await this.#open(who, body, requestId);
    } catch (err) {
      // A chart merged while this opening waited for it (the merged-chart guard): gone.
      if (isMergedChart(err)) throw new NotFoundException();
      throw err;
    }
  }

  #open(who: ClinicalWho, body: OpenVisitRequest, requestId: string): Promise<Visit> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const me = await this.#doctorIn(tx, who, body.branchId);
      // Before the appointment, as a merge locks (visit-store.ts, lockVisit).
      await holdChart(tx, body.patientId);
      const actor: ClinicalActor = {
        tenantId: scope.tenantId,
        userId: scope.userId,
        requestId,
        at: this.clock.now(),
      };
      const row =
        (await this.#replayed(tx, who, body)) ?? (await this.#opened(tx, who, actor, me, body));
      const view = await visitView(tx, who, await readableVisit(tx, who, row.id), this);
      await writeView(tx, who, viewRow(who, view, requestId));
      return view;
    });
  }

  /** The member who opens, as a doctor of an active branch of the clinic. */
  async #doctorIn(tx: Tx, who: ClinicalWho, branchId: string): Promise<string> {
    if (!(await bookingBranch(tx, branchId))) throw new NotFoundException();
    const { here, elsewhere } = who.permissions.rolesGranting(
      who.principal,
      'clinical.notes.write',
      branchId,
    );
    if (here.length === 0) throw new ApiError(403, elsewhere ? 'branch_not_held' : 'forbidden');
    // The answer carries the note, so a doctor whose reading is switched off opens none.
    const me = await memberOfUser(tx, who.scope.userId);
    if (me === null || !mayRead(who, branchId)) throw new ApiError(403, 'forbidden');
    return me;
  }

  /** The visit this command already opened, null for a new command, 409 for another write's. */
  async #replayed(tx: Tx, who: ClinicalWho, body: OpenVisitRequest): Promise<VisitRow | null> {
    const held = await heldCommand(tx, who.scope.tenantId, body.commandId);
    if (!held) return null;
    const row = await findVisit(tx, held.targetId);
    const same =
      held.kind === 'visit_open' &&
      held.userId === who.scope.userId &&
      held.result.body === this.#hash(body);
    if (!same || !row) throw new ApiError(409, 'command_id_taken');
    return row;
  }

  async #opened(
    tx: Tx,
    who: ClinicalWho,
    actor: ClinicalActor,
    me: string,
    body: OpenVisitRequest,
  ): Promise<VisitRow> {
    const row = body.appointmentId
      ? await this.#ofAppointment(tx, actor, me, body, body.appointmentId)
      : await this.#withoutAppointment(tx, who, actor, me, body);
    await keepCommand(tx, {
      tenantId: actor.tenantId,
      id: body.commandId,
      kind: 'visit_open',
      targetId: row.id,
      result: { body: this.#hash(body) },
      userId: who.scope.userId,
    });
    return row;
  }

  /** The doctor's own appointment's visit: the one it has, or opened while the patient is in. */
  async #ofAppointment(
    tx: Tx,
    actor: ClinicalActor,
    me: string,
    body: OpenVisitRequest,
    appointmentId: string,
  ): Promise<VisitRow> {
    const appointment = await lockAppointment(tx, appointmentId);
    if (
      appointment?.memberId !== me ||
      appointment.patientId !== body.patientId ||
      appointment.branchId !== body.branchId
    ) {
      throw new NotFoundException();
    }
    if (appointment.status === 'in_room') return openVisitForAppointment(tx, actor, appointment);
    const existing = await visitOfAppointment(tx, appointmentId);
    if (!existing) throw refused('body.appointmentId', 'appointment_not_in_room');
    return existing;
  }

  async #withoutAppointment(
    tx: Tx,
    who: ClinicalWho,
    actor: ClinicalActor,
    me: string,
    { patientId, branchId, visitTypeId }: OpenVisitRequest,
  ): Promise<VisitRow> {
    const chart = await chartToBook(tx, who.scope, rolesIn(who.principal, branchId), patientId);
    const type = visitTypeId ? await bookingType(tx, visitTypeId, me, branchId) : null;
    if (!chart || !type) throw new NotFoundException();
    if (!type.offered) throw refused('body.visitTypeId', 'not_offered');
    const row = await openVisit(tx, actor, {
      patientId: chart.id,
      doctorMemberId: me,
      branchId,
      typeId: type.id,
      appointmentId: null,
    });
    if (!row) throw new Error('a visit without an appointment not opened');
    return row;
  }

  /**
   * The visit's doctor opened it, so they have read the addenda of others in the answer (gap 8); one
   * written meanwhile stays new.
   */
  async #seen(
    tx: Tx,
    who: ClinicalWho,
    { row, me }: ReadableVisit,
    addenda: Visit['addenda'],
  ): Promise<void> {
    if (me !== row.doctorMemberId) return;
    const addendumIds = addenda.map((a) => a.id);
    if (await seeAddenda(tx, { addendumIds, memberId: me, at: this.clock.now() })) {
      await unsignedSignal(tx, who.scope.tenantId, row);
    }
  }

  async #read(
    who: ClinicalWho,
    requestId: string,
    find: (tx: Tx) => Promise<ReadableVisit>,
  ): Promise<Visit> {
    const support = who.scope.readOnly === true;
    const view = await this.tenants.run(who.scope, async (tx) => {
      const found = await find(tx);
      const visit = await visitView(tx, who, found, this);
      if (!support) {
        await writeView(tx, who, viewRow(who, visit, requestId));
        await this.#seen(tx, who, found, visit.addenda);
      }
      return visit;
    });
    if (support) await this.tenants.recordRead(who.scope, viewRow(who, view, requestId));
    return view;
  }
}
