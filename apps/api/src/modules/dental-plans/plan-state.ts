// Where the plans of a chart stand now (spec B-02a criterion 10; slice B-02-02): each with its
// treatments, its draft at today's prices and the planned records it holds. Computed on every read
// from the rows, the chart, the branch's day and its price list: an offer's last day passes, and a
// tooth is extracted, without a write here.

import type { HeldRecord } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import {
  type Held,
  heldRecords,
  heldTogether,
  isAsked,
  type PlanState,
  stateOfPlan,
  withChoicesMade,
} from '@shifa/dental-plans';
import type { Clock } from '../../platform/clock.ts';
import { type ListedTreatment, listedTreatments } from '../billing/index.ts';
import { mouthOfChart } from '../clinical/index.ts';
import type { ClinicalChart } from '../patients/index.ts';
import { appointmentBranch, DEFAULT_TIME_ZONE, todayIn } from '../scheduling/index.ts';
import type { PlannedPlace } from './plan-chart.ts';
import { plannedPlaces } from './plan-chart.ts';
import {
  offeredLine,
  type PlanFacts,
  type PlanLine,
  type PricedDraft,
  pricedDraft,
  renewalOf,
} from './plan-lines.ts';
import { type KeptPlan, plansById, plansOfChart } from './plans-store.ts';

export interface PlanNow {
  readonly kept: KeptPlan;
  readonly today: string;
  /** What was offered, but nothing a later version left out; empty before the first offer. */
  readonly lines: readonly PlanLine[];
  readonly state: PlanState;
  /** The first draft, or a change of what was offered. */
  readonly draft: PricedDraft | null;
  /** After the last day and without a change: what a new offer would ask. */
  readonly renewal: PricedDraft | null;
  /** Of the chart, before the other plans are looked at: `ChartPlans.held()` says who has what. */
  readonly holds: Held;
}

export interface BranchFacts {
  readonly today: string;
  readonly timeZone: string;
  readonly listed: ReadonlyMap<string, ListedTreatment>;
}

/** The chart's plans and all they are read by, in one transaction. */
export class ChartPlans {
  readonly #branches = new Map<string, BranchFacts | null>();
  private constructor(
    private readonly tx: Tx,
    private readonly clock: Clock,
    readonly chart: ClinicalChart,
    readonly records: PlanFacts['mouth'],
    /** What is planned on the chart and stands. */
    readonly places: readonly PlannedPlace[],
    readonly plans: readonly PlanNow[],
  ) {}

  static async read(tx: Tx, clock: Clock, chart: ClinicalChart): Promise<ChartPlans> {
    const { mouth } = await mouthOfChart(tx, chart, todayIn(DEFAULT_TIME_ZONE, clock));
    const plans: PlanNow[] = [];
    const all = new ChartPlans(tx, clock, chart, mouth, plannedPlaces(mouth), plans);
    for (const kept of await plansOfChart(tx, chart.id)) plans.push(await all.nowOf(kept));
    return all;
  }

  /** Null: the clinic has no such branch. */
  async branch(id: string): Promise<BranchFacts | null> {
    const known = this.#branches.get(id);
    if (known !== undefined) return known;
    const row = await appointmentBranch(this.tx, id);
    const facts = row && {
      today: todayIn(row.timeZone, this.clock),
      timeZone: row.timeZone,
      listed: new Map((await listedTreatments(this.tx, id)).map((t) => [t.serviceId, t])),
    };
    this.#branches.set(id, facts);
    return facts;
  }

  async factsOf({ row }: Pick<KeptPlan, 'row'>): Promise<PlanFacts> {
    const branch = await this.branch(row.branchId);
    if (!branch) throw new Error('a plan without its branch');
    return { today: branch.today, listed: branch.listed, mouth: this.records };
  }

  async nowOf(kept: KeptPlan): Promise<PlanNow> {
    const facts = await this.factsOf(kept);
    const lines = withChoicesMade(
      kept.items.filter((i) => i.droppedAt === null).map((i) => offeredLine(i, kept, facts)),
    );
    const stopped = kept.row.stoppedAt !== null;
    const state = stateOfPlan(lines, { stopped, offered: kept.offer !== null });
    const draft = kept.draft && pricedDraft(kept.draft, kept, facts);
    const again = !stopped && !draft && lines.some((l) => l.state === 'expired');
    const renewal = again ? renewalOf(kept) : null;
    return {
      ...{ kept, today: facts.today, lines, state, draft },
      renewal: renewal && pricedDraft(renewal, kept, facts),
      holds: heldRecords({
        ...{ stopped, state, items: lines },
        draft: draft?.lines.filter((l) => l.state !== 'declined') ?? [],
      }),
    };
  }

  /** Which of these records a plan other than `planId` holds. */
  heldElsewhere(recordIds: readonly string[], planId: string | null): HeldRecord[] {
    return this.held().filter((h) => h.planId !== planId && recordIds.includes(h.recordId));
  }
  held(): HeldRecord[] {
    const held = heldTogether(this.plans.map((p) => p.holds));
    return this.plans.flatMap(({ kept: { row } }, i) =>
      [...(held[i] ?? [])].map((recordId) => ({ recordId, planId: row.id, planName: row.name })),
    );
  }

  /** One of them after it was written. */
  async again(planId: string): Promise<PlanNow> {
    const [kept] = await plansById(this.tx, planId);
    if (!kept) throw new Error('a plan written and not found');
    return this.nowOf(kept);
  }

  of(planId: string): PlanNow {
    const plan = this.plans.find((p) => p.kept.row.id === planId);
    if (!plan) throw new Error('a plan held and not found');
    return plan;
  }
}

/** What a new offer would hold: the draft, or an expired plan as it is. */
export const toOffer = ({ draft, renewal }: PlanNow): PricedDraft | null => draft ?? renewal;
export const askedOf = ({ lines }: PricedDraft): PlanLine[] => lines.filter(isAsked);
