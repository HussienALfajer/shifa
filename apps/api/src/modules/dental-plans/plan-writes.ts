// What every write of a dental plan by its dentist has in common (B-02-02): its command, the chart, its
// mouth and the plan held in that order, who may write, the version the member saw, and the plan as
// it is after. A repeated command answers the plan as it is now.
import { Inject, Injectable } from '@nestjs/common';
import type { DentalPlan } from '@shifa/contracts';
import type { AuditEventName, Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  auditVisit,
  type ClinicalWho,
  heldCommand,
  keepCommand,
  plansViewRow,
  writeView,
} from '../clinical/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import type { ClinicalChart } from '../patients/index.ts';
import { planMember, planToWrite, planWriter } from './plan-access.ts';
import { ChartPlans, type PlanNow } from './plan-state.ts';
import { planOne } from './plan-views.ts';

type Command = NonNullable<Awaited<ReturnType<typeof heldCommand>>>;
type AuditData = Record<string, string | number | boolean | null | readonly string[]>;

/** A plan held for one write of it, by one who may. */
export interface Writing {
  readonly tx: Tx;
  readonly who: ClinicalWho;
  readonly at: Date;
  readonly requestId: string;
  /** The member, as the dentist they are here. */
  readonly me: string;
  readonly chart: ClinicalChart;
  readonly all: ChartPlans;
  readonly now: PlanNow;
}
/** What was done, for its audit row: ids, numbers and versions alone. */
export interface Done {
  readonly event: AuditEventName;
  readonly data?: AuditData;
}
export interface Asked {
  readonly id: string;
  readonly requestId: string;
  /** Which write it is: one command is of one of them. */
  readonly what: string;
  readonly body: { readonly commandId: string; readonly expectVersion: number };
  /** Its own dentist alone, unless the write is to become that. */
  readonly anyDentist?: boolean;
}

@Injectable()
export class PlanWrites {
  constructor(
    @Inject(TenantDb) readonly tenants: TenantDb,
    @Inject(CLOCK) readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
  ) {}

  /** `act` changes the plan, or answers null where there is nothing to change. */
  change(
    who: ClinicalWho,
    { id, requestId, what, body, anyDentist = false }: Asked,
    act: (w: Writing) => Promise<Done | null>,
  ): Promise<DentalPlan> {
    const { commandId, expectVersion } = body;
    const hash = this.hashOf([what, id, { ...body, commandId: undefined }]);
    return this.tenants.run(who.scope, async (tx) => {
      const at = this.clock.now();
      const command = await heldCommand(tx, who.scope.tenantId, commandId);
      const { row, chart } = await planToWrite(tx, who, id);
      const me = await planWriter(tx, who, row.branchId, at);
      if (!anyDentist && !command && row.dentistMemberId !== me) {
        throw new ApiError(403, 'forbidden');
      }
      if (command) this.assertSame(who, command, hash, id);
      const all = await ChartPlans.read(tx, this.clock, chart);
      let written = false;
      if (!command) {
        if (row.stoppedAt !== null) throw new ApiError(409, 'plan_stopped');
        if (row.version !== expectVersion) throw new ApiError(409, 'stale');
        const w = { tx, who, at, requestId, me, chart, all, now: all.of(id) };
        const done = await act(w);
        await this.keep(tx, who, commandId, id, hash);
        if (done) await this.audit(w, id, done);
        written = done !== null;
      }
      // The plan is read all the same.
      if (!written) await writeView(tx, who, plansViewRow(who, chart.id, requestId, id));
      return this.answer(tx, who, all, id, at);
    });
  }

  /** The plan as it is after the write. */
  async answer(
    tx: Tx,
    who: ClinicalWho,
    all: ChartPlans,
    id: string,
    at: Date,
  ): Promise<DentalPlan> {
    return planOne(tx, await planMember(tx, who, at), all.chart, await all.again(id));
  }

  hashOf(sent: readonly unknown[]): string {
    return this.hashes.of(sent);
  }

  /** 409 unless the command was this very one of this member; `target` null: whatever it made. */
  assertSame(who: ClinicalWho, command: Command, hash: string, target: string | null): void {
    const same =
      command.kind === 'dental_plan' &&
      command.userId === who.scope.userId &&
      command.result.body === hash &&
      (target === null || command.targetId === target);
    if (!same) throw new ApiError(409, 'command_id_taken');
  }

  keep(tx: Tx, who: ClinicalWho, id: string, targetId: string, hash: string): Promise<void> {
    const { tenantId, userId } = who.scope;
    const result = { body: hash };
    return keepCommand(tx, { tenantId, id, kind: 'dental_plan', targetId, result, userId });
  }

  audit(
    { tx, who, at, requestId, chart }: Pick<Writing, 'tx' | 'who' | 'at' | 'requestId' | 'chart'>,
    planId: string,
    { event, data }: Done,
  ): Promise<void> {
    const { tenantId, userId } = who.scope;
    const actor = { tenantId, userId, requestId, at };
    return auditVisit(tx, actor, event, planId, { patientId: chart.id, ...data });
  }
}
