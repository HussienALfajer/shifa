// The offline commands that add a chart or a walk-in (spec A-05 criteria 22, 25; slice A-05-09;
// the contract's command table rows `register_patient` and `add_walk_in`):
// * `register_patient`: A-03's quick registration (`patients.manage`, else `forbidden`) with the
//   chart's client id; the file number from the clinic's counter in upload order, remapped from
//   the device's «م-0012» when it differs; probable duplicates flagged, never refused (OD-179).
// * `add_walk_in`: as `POST /queue/walk-ins`; `patientRef` names a chart, or a `register_patient`
//   of the outbox by its command id (resolved from its stored result; rejected or unknown there:
//   `depends_on_failed`); the ticket number and public token remapped as an arrival's.
import { Inject, Injectable } from '@nestjs/common';
import type { OfflineCommand, QueueCommandRequest } from '@shifa/contracts';
import { ApiError } from '../../platform/errors.ts';
import { ChartHashKey } from '../identity/index.ts';
import { memberAccessOf, offlineChart } from '../patients/index.ts';
import type { Applied, ApplyContext } from './offline-apply.ts';
import { storedResult } from './offline-result-store.ts';
import { WalkInsService } from './walk-ins.service.ts';

type Payload<T extends OfflineCommand['type']> = Extract<OfflineCommand, { type: T }>['payload'];

@Injectable()
export class OfflineRegistration {
  constructor(
    @Inject(WalkInsService) private readonly walkIns: WalkInsService,
    @Inject(ChartHashKey) private readonly hashKey: ChartHashKey,
  ) {}

  async register(
    ctx: ApplyContext,
    commandId: string,
    payload: Payload<'register_patient'>,
    now: Date,
  ): Promise<Applied> {
    const { tx, who, requestId } = ctx;
    if (!who.permissions.holds(who.principal, 'patients.manage')) {
      throw new ApiError(403, 'forbidden');
    }
    const access = memberAccessOf(who.permissions, who.principal, who.scope);
    const chart = await offlineChart(
      tx,
      who.scope,
      access,
      payload.patient,
      commandId,
      now,
      requestId,
      this.hashKey.key,
    );
    const from = payload.provisionalFileNumber;
    return {
      remaps: from === chart.fileNumber ? {} : { fileNumber: { from, to: chart.fileNumber } },
      notice: null,
      duplicateOf: chart.duplicateOf,
      patientId: chart.id,
    };
  }

  async walkIn(
    ctx: ApplyContext,
    body: QueueCommandRequest,
    payload: Payload<'add_walk_in'>,
    remapTicket: (
      appointmentId: string,
      ticketNumber: number | null,
      queueId: string,
    ) => Promise<Applied['remaps']>,
  ): Promise<Applied> {
    const { tx, who, requestId, dayAt } = ctx;
    const patientId = await this.#patientOf(ctx, payload.patientRef);
    const answer = await this.walkIns.addIn(
      tx,
      who,
      {
        ...body,
        branchId: payload.branchId,
        doctorMemberId: payload.doctorMemberId,
        typeId: payload.typeId,
        patientId,
      },
      requestId,
      dayAt,
    );
    const remaps = await remapTicket(
      answer.entry.appointmentId,
      answer.entry.ticketNumber,
      answer.card.queueId,
    );
    return {
      remaps,
      notice: null,
      duplicateOf: [],
      patientId,
      appointmentId: answer.entry.appointmentId,
    };
  }

  /** A chart id, or the chart a `register_patient` of the outbox made (its stored result). */
  async #patientOf(ctx: ApplyContext, ref: string): Promise<string> {
    const stored = await storedResult(ctx.tx, ref);
    if (!stored) return ref;
    if (stored.type !== 'register_patient') throw new DependsOnFailed();
    // Only the same member's registration is resolved (a command id is no capability).
    if (stored.userId !== ctx.who.scope.userId) throw new DependsOnFailed();
    const id = stored.result.patientId;
    if (stored.outcome === 'rejected' || stored.outcome === 'conflict' || id === undefined) {
      throw new DependsOnFailed();
    }
    return id;
  }
}

/** A walk-in whose `register_patient` did not apply: rejected `depends_on_failed`. */
export class DependsOnFailed extends Error {
  constructor() {
    super('depends_on_failed');
  }
}
