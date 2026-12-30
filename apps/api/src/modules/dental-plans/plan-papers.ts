// The plans a clinic sent, for the patient's app (B-02-04): clinical's PLAN_PAPERS_PORT.
import { Inject, Injectable } from '@nestjs/common';
import type { PlanCopy } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import {
  type PlanPaper,
  type PlanPapersPort,
  type ReaderWhyNot,
  type ReleaseRow,
  shownOffers,
} from '../clinical/index.ts';
import { chartOfPatient } from '../patients/index.ts';
import { wallClockOf } from '../scheduling/index.ts';
import { type CopiedPlan, copiedPlan, namesOn, planCopy } from './plan-copy.ts';
import { ChartPlans } from './plan-state.ts';
import { findPlan } from './plans-store.ts';

@Injectable()
export class PlanPapers implements PlanPapersPort {
  constructor(@Inject(CLOCK) private readonly clock: Clock) {}

  async papers(tx: Tx, releases: readonly ReleaseRow[]): Promise<ReadonlyMap<string, PlanPaper>> {
    const sent = await shownOffers(tx, releases);
    const charts = new Map<string, ChartPlans>();
    const papers = new Map<string, PlanPaper>();
    for (const release of releases) {
      const { patientId, planId } = await this.#planOf(tx, release);
      const all = charts.get(patientId) ?? (await this.#chart(tx, patientId));
      charts.set(patientId, all);
      const plan = await copiedPlan(tx, all, planId, sent.get(release.id) ?? [], null);
      const { dentistMemberId, branchId } = plan.now.kept.row;
      const branch = await all.branch(branchId);
      if (!branch) throw new Error('a plan without its branch');
      papers.set(release.id, {
        patientId,
        doctorName: (await namesOn(tx, dentistMemberId)).doctorName,
        date: wallClockOf(plan.offer.offeredAt, branch.timeZone).date,
        mark: markOf(plan),
      });
    }
    return papers;
  }

  async copy(tx: Tx, release: ReleaseRow, reader: ReaderWhyNot): Promise<PlanCopy> {
    const { patientId, planId } = await this.#planOf(tx, release);
    const all = await this.#chart(tx, patientId);
    const sent = (await shownOffers(tx, [release])).get(release.id) ?? [];
    return planCopy(tx, all, await copiedPlan(tx, all, planId, sent, reader));
  }

  async #planOf(tx: Tx, { planId }: ReleaseRow) {
    const plan = planId === null ? undefined : await findPlan(tx, planId);
    if (!plan) throw new Error('a plan that was sent and not found');
    return { patientId: plan.patientId, planId: plan.id };
  }

  async #chart(tx: Tx, patientId: string): Promise<ChartPlans> {
    const chart = await chartOfPatient(tx, patientId);
    if (!chart) throw new Error('a plan without its chart');
    return ChartPlans.read(tx, this.clock, chart);
  }
}

function markOf({ state, items }: CopiedPlan): PlanPaper['mark'] {
  if (state === 'expired') return 'expired';
  return items.some((i) => i.state === 'offered' && i.mayAnswer) ? 'waits_for_answer' : null;
}
