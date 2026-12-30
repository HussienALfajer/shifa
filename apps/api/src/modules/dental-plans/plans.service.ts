// A dental plan as its dentist writes it (spec B-02a criteria 4–8, 10; slice B-02-02): made from
// planned records of the chart, its draft saved whole, a change of what was offered dropped, taken over
// by another dentist, and stopped, whole or some treatments of it.
import { randomUUID } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  DentalPlan,
  MakePlanRequest,
  PlanWriteRequest,
  SavePlanRequest,
  StopPlanRequest,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { ApiError } from '../../platform/errors.ts';
import { billingValues } from '../billing/index.ts';
import {
  type ClinicalWho,
  heldCommand,
  plansViewRow,
  visibleRecord,
  writableRecord,
  writeView,
} from '../clinical/index.ts';
import { holdMouth } from '../patients/index.ts';
import { planWriter } from './plan-access.ts';
import { type AskedDraft, type At, checkedDraft, conflict, type DraftOn } from './plan-checks.ts';
import type { Draft } from './plan-draft.ts';
import { reconciled } from './plan-lines.ts';
import { ChartPlans } from './plan-state.ts';
import { PlanWrites, type Writing } from './plan-writes.ts';
import { changeItems, changePlan, findPlan, insertPlan } from './plans-store.ts';

const inItems: At = (i, field) => ['body.items', i, ...(field ? [field] : [])].join('.');
const inRecords: At = (i, field) => ['body.records', i, ...(field ? [field] : [])].join('.');

@Injectable()
export class PlansService {
  constructor(@Inject(PlanWrites) private readonly writes: PlanWrites) {}

  make(
    who: ClinicalWho,
    patientId: string,
    { commandId, ...body }: MakePlanRequest,
    requestId: string,
  ): Promise<DentalPlan> {
    const { tenantId, userId } = who.scope;
    const { name, branchId, records } = body;
    const hash = this.writes.hashOf(['make', patientId, body]);
    return this.writes.tenants.run(who.scope, async (tx) => {
      const at = this.writes.clock.now();
      const command = await heldCommand(tx, tenantId, commandId);
      if (command) {
        this.writes.assertSame(who, command, hash, null);
        const made = await findPlan(tx, command.targetId);
        if (!made) throw new NotFoundException();
        const chart = await visibleRecord(tx, who, made.patientId);
        await planWriter(tx, who, made.branchId, at);
        await writeView(tx, who, plansViewRow(who, chart.id, requestId, made.id));
        const all = await ChartPlans.read(tx, this.writes.clock, chart);
        return this.writes.answer(tx, who, all, made.id, at);
      }
      const chart = await writableRecord(tx, who, patientId);
      const dentistMemberId = await planWriter(tx, who, branchId, at);
      await holdMouth(tx, chart.id);
      const all = await ChartPlans.read(tx, this.writes.clock, chart);
      const branch = await all.branch(branchId);
      if (!branch) throw new NotFoundException();
      const { today, listed } = branch;
      const asked: AskedDraft = {
        phases: [{ name: null, was: null }],
        items: records.map((r) => ({
          ...{ id: randomUUID(), serviceId: r.serviceId, recordIds: r.recordIds },
          ...{ phase: 0, discount: null, choice: null },
        })),
        totalDiscounts: [],
        discountReasonCode: null,
      };
      const facts = { today, listed, mouth: all.records };
      const draft = await this.#checked(tx, who, branchId, asked, {
        ...{ all, plan: null, facts, at: inRecords },
      });
      const id = randomUUID();
      await insertPlan(tx, {
        ...{ tenantId, id, patientId: chart.id, branchId, dentistMemberId, name, draft },
        ...{ createdBy: userId, createdAt: at, updatedAt: at },
      });
      await this.writes.keep(tx, who, commandId, id, hash);
      await this.writes.audit({ tx, who, at, requestId, chart }, id, {
        event: 'dental.plan_created',
        data: { branchId, treatments: draft.items.length },
      });
      return this.writes.answer(tx, who, all, id, at);
    });
  }

  save(
    who: ClinicalWho,
    id: string,
    body: SavePlanRequest,
    requestId: string,
  ): Promise<DentalPlan> {
    return this.writes.change(who, { id, requestId, what: 'save', body }, async (w) => {
      const { tx, all, now, at } = w;
      const { row } = now.kept;
      const facts = await all.factsOf(now.kept);
      const draft = await this.#checked(tx, who, row.branchId, body, {
        ...{ all, plan: now, facts, at: inItems },
      });
      await changePlan(tx, row, at, { name: body.name, draft });
      const { approval } = draft;
      return {
        event: 'dental.plan_saved',
        data: {
          version: row.version + 1,
          treatments: draft.items.length,
          ...(approval ? { discountReason: approval.reason, approvedBy: approval.by } : {}),
        },
      };
    });
  }

  async #checked(
    tx: Tx,
    who: ClinicalWho,
    branchId: string,
    asked: AskedDraft,
    on: DraftOn,
  ): Promise<Draft> {
    const { discountLimitPct: limitPct } = await billingValues(tx, who.scope.tenantId);
    return checkedDraft(tx, asked, on, { who, branchId, limitPct });
  }

  discard(
    who: ClinicalWho,
    id: string,
    body: PlanWriteRequest,
    requestId: string,
  ): Promise<DentalPlan> {
    return this.writes.change(who, { id, requestId, what: 'discard', body }, async (w) => {
      const { row, draft, offer } = w.now.kept;
      // A first draft is stopped, not dropped: nothing would be left of the plan.
      if (!offer) throw new ApiError(409, 'stale');
      if (!draft) return null;
      await changePlan(w.tx, row, w.at, { draft: null });
      return { event: 'dental.plan_draft_discarded', data: { version: row.version + 1 } };
    });
  }

  takeOver(
    who: ClinicalWho,
    id: string,
    body: PlanWriteRequest,
    requestId: string,
  ): Promise<DentalPlan> {
    const asked = { id, requestId, what: 'take_over', body, anyDentist: true };
    return this.writes.change(who, asked, async ({ tx, at, me, now }) => {
      const { row } = now.kept;
      if (row.dentistMemberId === me) return null;
      await changePlan(tx, row, at, { dentistMemberId: me });
      return {
        event: 'dental.plan_taken_over',
        data: { version: row.version + 1, from: row.dentistMemberId, to: me },
      };
    });
  }

  stop(
    who: ClinicalWho,
    id: string,
    body: StopPlanRequest,
    requestId: string,
  ): Promise<DentalPlan> {
    return this.writes.change(who, { id, requestId, what: 'stop', body }, async (w) => {
      const { row, draft, offer } = w.now.kept;
      const { items, reason } = body;
      // What an invoice has is stopped with it («إيقاف وتخفيض الفاتورة»).
      const charged = w.now.kept.items
        .filter((i) => i.charged !== null && i.doneOn === null && (items?.includes(i.id) ?? true))
        .map((i) => i.id);
      if (charged.length > 0) throw conflict('item_charged', { itemIds: charged });
      if (items) return this.#takeOff(w, items, reason);
      await changePlan(
        w.tx,
        row,
        w.at,
        {
          ...{ stoppedAt: w.at, stoppedBy: who.scope.userId, stopReason: reason },
          draft: offer ? null : draft,
        },
        { answers: true },
      );
      return { event: 'dental.plan_stopped', data: { version: row.version + 1, whole: true } };
    });
  }

  async #takeOff({ tx, who, now, at }: Writing, ids: readonly string[], reason: string) {
    const { row, items, draft } = now.kept;
    const asked = ids.map((id) => {
      const item = items.find((i) => i.id === id && i.droppedAt === null);
      if (!item) throw new NotFoundException();
      return item;
    });
    const done = asked.filter((i) => i.doneOn !== null).map((i) => i.id);
    if (done.length > 0) throw conflict('item_done', { itemIds: done });
    if (asked.some((i) => i.cancelledAt !== null)) throw new ApiError(409, 'stale');
    const gone = { cancelledAt: at, cancelledBy: who.scope.userId, cancelReason: reason };
    await changeItems(tx, row.id, ids, gone);
    const after = items.map((i) => (ids.includes(i.id) ? { ...i, ...gone } : i));
    const left = reconciled(draft, items, after);
    await changePlan(tx, row, at, { draft: left }, { answers: true });
    return {
      event: 'dental.plan_stopped' as const,
      data: {
        ...{ version: row.version + 1, whole: false, treatments: ids.length },
        treatmentIds: ids.slice(0, AUDITED),
      },
    };
  }
}
/** The most ids an audit row names: it holds 1 kB. */
const AUDITED = 15;
