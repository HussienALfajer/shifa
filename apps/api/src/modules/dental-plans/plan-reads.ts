// The plans of a patient as the clinical side reads them (spec B-02a criteria 3–5; contract row
// «الخطط»), and the treatments a plan can hold in a branch. One `dental.chart_viewed` row a read.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type FreeRecord,
  type PatientPlans,
  type PlanTreatment,
  type PlanTreatments,
  ToothDetail,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { fitsRecords } from '@shifa/dental-plans';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { type ListedTreatment, listedTreatments } from '../billing/index.ts';
import { auditedRead, type ClinicalWho, keptRecord, plansViewRow } from '../clinical/index.ts';
import { appointmentBranch } from '../scheduling/index.ts';
import { type PlanMember, planMember, seesPrices, writesPlansIn } from './plan-access.ts';
import { type PlannedPlace, teethOf } from './plan-chart.ts';
import { ChartPlans, type PlanNow } from './plan-state.ts';
import { moneyOf, planViews } from './plan-views.ts';
import { lastChosen } from './plans-store.ts';

const OVER: readonly PlanNow['state'][] = ['completed', 'stopped', 'declined', 'expired'];
const isOverNow = ({ state, draft }: PlanNow) =>
  state === 'stopped' || (OVER.includes(state) && draft === null);

const treatmentOf =
  (prices: boolean) =>
  (t: ListedTreatment): PlanTreatment => {
    if (t.priceMinor === null) throw new Error('an offered treatment without a price');
    return {
      ...{ serviceId: t.serviceId, name: t.name, dental: t.dental },
      ...(prices ? { price: moneyOf(t.currency, t.priceMinor), priceSource: t.priceSource } : {}),
    };
  };

function freeRecord(place: PlannedPlace, treatments: readonly ListedTreatment[]): FreeRecord {
  const [first] = place.units;
  if (!first) throw new Error('a place on the chart without a record');
  return {
    recordIds: [...place.recordIds],
    item: first.values.item,
    detail: ToothDetail.safeParse(first.values.detail).data ?? null,
    teeth: teethOf(place.units),
    area: first.area,
    serviceIds: treatments
      .filter((t) => fitsRecords(t.dental, place.units))
      .map((t) => t.serviceId),
  };
}

@Injectable()
export class PlanReads {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  patient(
    who: ClinicalWho,
    patientId: string,
    asked: string | undefined,
    requestId: string,
  ): Promise<PatientPlans> {
    return auditedRead(this.tenants, who, async (tx) => {
      const chart = await keptRecord(tx, who, patientId);
      const member = await planMember(tx, who, this.clock.now());
      const all = await ChartPlans.read(tx, this.clock, chart);
      const branchId = asked ?? who.scope.branchId;
      const branch = branchId === null ? null : await all.branch(branchId);
      if (asked !== undefined && !branch) throw new NotFoundException();
      const listed = branch && member.pack ? [...branch.listed.values()] : [];
      const treatments = await this.#ordered(tx, member, listed);
      const held = all.held();
      const taken = new Set(held.map((h) => h.recordId));
      const prices = branchId !== null && seesPrices(who, branchId);
      const live = all.plans.filter((p) => !isOverNow(p));
      const over = all.plans.filter(isOverNow);
      return {
        answer: {
          plans: await planViews(tx, member, chart, [...live, ...over]),
          treatments: treatments.map(treatmentOf(prices)),
          free: all.places
            .filter((p) => !p.recordIds.some((id) => taken.has(id)))
            .map((p) => freeRecord(p, treatments)),
          held,
          mayWrite:
            chart.state === 'active' && branchId !== null && writesPlansIn(member, branchId),
        },
        row: plansViewRow(who, chart.id, requestId),
      };
    });
  }

  /** Those a plan can hold now, the member's last choice first, then by name. */
  async #ordered(tx: Tx, { dentist }: PlanMember, listed: readonly ListedTreatment[]) {
    const last = dentist === null ? [] : await lastChosen(tx, dentist);
    const place = (t: ListedTreatment) => {
      const at = last.indexOf(t.serviceId);
      return at < 0 ? last.length : at;
    };
    return listed.filter((t) => t.offered).toSorted((a, b) => place(a) - place(b));
  }

  /** No patient is in it, so it writes no row. */
  services(who: ClinicalWho, asked: string | undefined): Promise<PlanTreatments> {
    return this.tenants.run(who.scope, async (tx) => {
      const branchId = asked ?? who.scope.branchId;
      if (branchId === null || !(await appointmentBranch(tx, branchId))) {
        throw new NotFoundException();
      }
      const listed = await listedTreatments(tx, branchId);
      return {
        items: listed.filter((t) => t.offered).map(treatmentOf(seesPrices(who, branchId))),
      };
    });
  }
}
