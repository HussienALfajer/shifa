// The latest offer of a plan into the patient's app and back out (spec B-02a criterion 16; slice
// B-02-04). Looked at as the patient would read it, sent by the plan's own dentist, never by itself:
// after a new offer the app keeps the one it has until the new one is sent. The same offer sent again
// is no new version for the patient to open.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { PlanCopy, PlanRelease, SendPlanRequest, WithdrawPlanRequest } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { isOver } from '@shifa/dental-plans';
import { ApiError } from '../../platform/errors.ts';
import {
  auditedRead,
  type ClinicalWho,
  changeRelease,
  findRelease,
  heldCommand,
  keptRecord,
  plansViewRow,
  shownOffers,
  writeRelease,
} from '../clinical/index.ts';
import { type ClinicalChart, chartOfPatient } from '../patients/index.ts';
import { holdPlan, planMember, planToRelease } from './plan-access.ts';
import { plansInApp, sendsPlan, takesPlanBack } from './plan-app.ts';
import { copiedPlan, planCopy } from './plan-copy.ts';
import { ChartPlans, type PlanNow } from './plan-state.ts';
import { PlanWrites } from './plan-writes.ts';
import { findPlan, type OfferRow, type PlanRow } from './plans-store.ts';

const KIND = 'release_plan';

/** The latest offer, if it can be sent now. */
function toSend({ kept: { row, offer }, today }: PlanNow, chart: ClinicalChart): OfferRow {
  if (chart.state !== 'active') throw new ApiError(409, 'patient_archived');
  if (row.stoppedAt !== null) throw new ApiError(409, 'plan_stopped');
  if (offer === null) throw new ApiError(409, 'not_offered');
  return assertStands(offer, today);
}
function assertStands(offer: OfferRow, today: string): OfferRow {
  if (isOver({ ...offer, today })) throw new ApiError(409, 'offer_expired');
  return offer;
}

@Injectable()
export class PlanReleaseService {
  constructor(@Inject(PlanWrites) private readonly writes: PlanWrites) {}

  preview(who: ClinicalWho, id: string, requestId: string): Promise<PlanCopy> {
    const { tenants, clock } = this.writes;
    return auditedRead(tenants, who, async (tx) => {
      const row = await findPlan(tx, id);
      if (!row) throw new NotFoundException();
      const chart = await keptRecord(tx, who, row.patientId);
      await this.#assertSends(tx, who, row);
      const all = await ChartPlans.read(tx, clock, chart);
      const offer = toSend(all.of(id), chart);
      const release = await findRelease(tx, { planId: id });
      const got = release ? ((await shownOffers(tx, [release])).get(release.id) ?? []) : [];
      const sent = got.at(-1) === offer.id ? got : [...got, offer.id];
      return {
        answer: await planCopy(tx, all, await copiedPlan(tx, all, id, sent, null)),
        row: plansViewRow(who, chart.id, requestId, id),
      };
    });
  }

  send(
    who: ClinicalWho,
    id: string,
    { commandId, expectVersion, offerNumber }: SendPlanRequest,
    requestId: string,
  ): Promise<PlanRelease> {
    const { tenants, clock } = this.writes;
    const hash = this.writes.hashOf(['plan_send', id, expectVersion, offerNumber]);
    const change = { commandId, kind: KIND, targetId: id, expectVersion, hash } as const;
    return tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, who.scope.tenantId, commandId);
      const { row, chart } = await planToRelease(tx, who, id);
      await this.#assertSends(tx, who, row);
      const all = await ChartPlans.read(tx, clock, chart);
      const of = { planId: id };
      await changeRelease(tx, who, change, command, of, async (before) => {
        const offer = toSend(all.of(id), chart);
        if (offer.number !== offerNumber) throw new ApiError(409, 'offer_changed');
        const got = before && (await shownOffers(tx, [before])).get(before.id);
        if (before && got?.at(-1) === offer.id) return before;
        const actor = this.#actor(who, chart.id, requestId);
        const next = { state: 'shown', how: 'by_doctor', offerId: offer.id } as const;
        return writeRelease(tx, actor, of, before, next);
      });
      return this.#view(tx, who, all, id);
    });
  }

  withdraw(
    who: ClinicalWho,
    id: string,
    { commandId, expectVersion }: WithdrawPlanRequest,
    requestId: string,
  ): Promise<PlanRelease> {
    const { tenants, clock } = this.writes;
    const hash = this.writes.hashOf(['plan_withdraw', id, expectVersion]);
    const change = { commandId, kind: KIND, targetId: id, expectVersion, hash } as const;
    return tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, who.scope.tenantId, commandId);
      const row = await holdPlan(tx, id);
      const member = await planMember(tx, who, clock.now());
      if (!(await takesPlanBack(tx, member, row))) throw new ApiError(403, 'forbidden');
      // Whose plan it is takes it back whatever they see of the chart now; the answer says nothing of it.
      const chart = await chartOfPatient(tx, row.patientId);
      if (!chart) throw new NotFoundException();
      const of = { planId: id };
      await changeRelease(tx, who, change, command, of, async (before) => {
        if (before?.state !== 'shown') throw new ApiError(409, 'stale');
        const next = { state: 'withdrawn', how: 'by_doctor' } as const;
        return writeRelease(tx, this.#actor(who, chart.id, requestId), of, before, next);
      });
      return this.#view(tx, who, await ChartPlans.read(tx, clock, chart), id);
    });
  }

  async #assertSends(tx: Tx, who: ClinicalWho, row: PlanRow): Promise<void> {
    if (!sendsPlan(await planMember(tx, who, this.writes.clock.now()), row)) {
      throw new ApiError(403, 'forbidden');
    }
  }

  async #view(tx: Tx, who: ClinicalWho, all: ChartPlans, id: string): Promise<PlanRelease> {
    const member = await planMember(tx, who, this.writes.clock.now());
    const view = (await plansInApp(tx, member, all.chart, [all.of(id)])).get(id);
    if (!view) throw new Error('a plan and nothing of it in the app');
    return view.app;
  }

  #actor({ scope: { tenantId, userId } }: ClinicalWho, patientId: string, requestId: string) {
    return { tenantId, patientId, userId, requestId, at: this.writes.clock.now() };
  }
}
