// The treatments of a chart a consent is for (spec B-02c criteria 5, 11; slice B-02-09): those of its
// plans, the planned records no plan holds, and work that is done, for a consent signed late. Named
// here once, as a consent freezes them.
import type { ConsentKind, ConsentNeed } from '@shifa/contracts';
import type { Item, ToothHeld } from '@shifa/dental-chart';
import { type ConsentNamed, fitsRecords, type ItemState } from '@shifa/dental-plans';
import { type ConsentsNow, kindOfRecords } from './consent-standing.ts';
import { teethOf, unitsOf } from './plan-chart.ts';
import type { PlanLine } from './plan-lines.ts';
import type { BranchFacts, ChartPlans, PlanNow } from './plan-state.ts';

/** A treatment as a consent names it, with the kind it needs; `kind` null: none. */
export interface Treatment extends ConsentNamed {
  readonly name: string;
}

/** What a planned record is called where no treatment of the list says it. */
const BY_ITEM: Readonly<Partial<Record<Item, string>>> = {
  extracted: 'قلع السن',
  filling: 'حشوة',
  crown: 'تاج',
  steel_crown: 'تاج معدني',
  veneer: 'قشرة',
  root_canal: 'سحب العصب',
  post_core: 'وتد وبناء',
  implant: 'زرع سن',
  bridge: 'جسر',
  denture: 'طقم أسنان',
  pulpotomy: 'بتر لب السن',
  sealant: 'سدّ الشقوق',
  fluoride_varnish: 'فلورايد',
  space_maintainer: 'حافظ مسافة',
  scaling: 'تنظيف وتقليح',
};
const OTHER = 'علاج الأسنان';

/** A treatment of the price list that fits records of the chart. */
interface Fitting {
  readonly serviceId: string;
  readonly name: string;
  readonly kind: ConsentKind | null;
}
export type Fits = (units: readonly ToothHeld[]) => readonly Fitting[];

export function fitsOf(branch: Pick<BranchFacts, 'listed'> | null): Fits {
  const listed = [...(branch?.listed.values() ?? [])].filter((t) => t.offered);
  return (units) =>
    listed
      .filter((t) => fitsRecords(t.dental, units))
      .map((t) => ({ serviceId: t.serviceId, name: t.name, kind: t.dental.consentKind }));
}

/**
 * Which consent they need where nobody named the treatment: as those of the price list that fit say,
 * «none» too; where none fits, by what it is on the chart.
 */
const kindIn = (fitting: readonly Fitting[], units: readonly ToothHeld[]): ConsentKind | null =>
  fitting.length === 0 ? kindOfRecords(units) : (kindsOf(fitting)[0] ?? null);
/** Those that treatments which fit the same records need, each once. */
const kindsOf = (fitting: readonly Fitting[]): readonly ConsentKind[] => [
  ...new Set(fitting.flatMap((f) => f.kind ?? [])),
];
export const kindOfUnits = (units: readonly ToothHeld[], fits: Fits): ConsentKind | null =>
  kindIn(fits(units), units);

/** What is known of records in no plan, beside what of the list fits them. */
interface KnownOf {
  /** Of work that is done: the kind it needed, and the treatment it was charged as, where one was named. */
  readonly work?: { readonly kind: ConsentKind; readonly serviceId: string | null } | undefined;
  /** The kind that is asked for: several treatments may fit, and need others. */
  readonly asked?: ConsentKind;
}
/** Records that are in no plan; what of the list fits them says which consent they need. */
function ofRecords(units: readonly ToothHeld[], fits: Fits, of: KnownOf = {}): Treatment {
  const { work, asked } = of;
  const fitting = fits(units);
  const isAsked = asked !== undefined && fitting.some((f) => f.kind === asked);
  const kind = work?.kind ?? (isAsked ? asked : kindIn(fitting, units));
  const [first] = units;
  const its = fitting.filter((f) => f.serviceId === work?.serviceId);
  const [only, ...others] = its.length > 0 ? its : fitting.filter((f) => f.kind === kind);
  return {
    planItemId: null,
    recordIds: units.map((u) => u.id),
    teeth: teethOf(units),
    area: first?.area ?? null,
    kind,
    name:
      (others.length === 0 ? only?.name : undefined) ??
      BY_ITEM[first?.values.item ?? 'watch'] ??
      OTHER,
  };
}
const ofLine = (line: PlanLine, now: ConsentsNow): Treatment => ({
  ...{ planItemId: line.id, recordIds: line.recordIds, teeth: line.teeth, area: line.area },
  ...{ name: line.name, kind: now.kindOf(line.serviceId, line.consentKind) },
});

const GONE: readonly ItemState[] = ['cancelled', 'impossible'];
/** Of a plan, those that still stand: as offered, else as the draft has them. */
function linesOf({ state, lines, draft }: PlanNow): PlanLine[] {
  const drafted = state === 'stopped' ? [] : (draft?.lines ?? []);
  const all = [...lines, ...drafted.filter((d) => lines.every((l) => l.id !== d.id))];
  return all.filter((l) => !GONE.includes(l.state) && (state !== 'stopped' || l.doneOn !== null));
}
const waits = ({ state, doneOn }: PlanLine) => doneOn === null && state !== 'declined';

/**
 * The treatments of the plans that are still to be done, each record in one of them: the plan that holds
 * it, else the newest that has it. Choices for one place name the same record.
 */
function waitingLines(all: ChartPlans): { readonly plan: PlanNow; readonly line: PlanLine }[] {
  const holder = new Map(all.held().map((h) => [h.recordId, h.planId]));
  return all.plans.flatMap((plan) => {
    const { id } = plan.kept.row;
    const own = linesOf(plan)
      .filter(waits)
      .filter((l) => l.recordIds.every((r) => (holder.get(r) ?? id) === id));
    for (const line of own) for (const r of line.recordIds) holder.set(r, id);
    return own.map((line) => ({ plan, line }));
  });
}

/** What is not done yet and needs a consent, and how each stands. */
export function needsOf(
  all: ChartPlans,
  now: ConsentsNow,
  fits: Fits,
  today: string,
): ConsentNeed[] {
  /** Of no plan: which treatment it will be is not said yet, so one that is signed for is enough. */
  const loose = (units: readonly ToothHeld[]): Treatment => {
    const first = ofRecords(units, fits);
    const isSigned = (t: Treatment) =>
      t.kind !== null && now.stands({ ...t, kind: t.kind }, today).word === 'signed';
    const others = kindsOf(fits(units)).map((asked) => ofRecords(units, fits, { asked }));
    return [first, ...others].find(isSigned) ?? first;
  };
  const need = (t: Treatment, planName: string | null, day: string): ConsentNeed[] => {
    const { kind } = t;
    if (kind === null) return [];
    const { word, consent } = now.stands({ ...t, kind }, day);
    return [
      {
        ...{ planItemId: t.planItemId, recordIds: [...t.recordIds], planName, name: t.name, kind },
        ...{ teeth: [...t.teeth], area: t.area, word, on: consent?.on ?? null },
        consentId: consent?.id ?? null,
      },
    ];
  };
  const lines = waitingLines(all);
  const taken = new Set([
    ...all.held().map((h) => h.recordId),
    ...lines.flatMap(({ line }) => line.recordIds),
  ]);
  return [
    ...lines.flatMap(({ plan, line }) => need(ofLine(line, now), plan.kept.row.name, plan.today)),
    ...all.places
      .filter((p) => !p.recordIds.some((id) => taken.has(id)))
      .flatMap((p) => need(loose(p.units), null, today)),
  ];
}

/**
 * Those a consent is started for, done or not, or the ids that are no treatment of this chart now. A
 * record of a bridge names the whole of it.
 */
export function chosenOf(
  all: ChartPlans,
  now: ConsentsNow,
  fits: Fits,
  {
    planItemIds,
    recordIds,
    kind,
  }: {
    readonly planItemIds: string[];
    readonly recordIds: string[];
    readonly kind: ConsentKind;
  },
): { chosen: Treatment[]; missing: { itemIds: string[]; recordIds: string[] } } {
  const lines = all.plans.flatMap(linesOf);
  const items = planItemIds.map((id) => lines.find((l) => l.id === id));
  // Said by its treatment of a plan already, or by another record of it.
  const seen = new Set(items.flatMap((l) => l?.recordIds ?? []));
  const records = recordIds.map((id): Treatment[] | null => {
    if (seen.has(id)) return [];
    const place = all.places.find((p) => p.recordIds.includes(id));
    const work = now.done.find((d) => d.recordIds.includes(id));
    const units = place?.units ?? unitsOf(all.records, work?.recordIds ?? [id]);
    const stands = place !== undefined || units.every((u) => u.values.status === 'done_here');
    if (units.length === 0 || !stands) return null;
    for (const u of units) seen.add(u.id);
    const named = ofRecords(units, fits, { work, asked: kind });
    // «General» for what may be one of several needs is for whichever it turns out to be.
    const isOpen = !work && kind === 'general' && kindsOf(fits(units)).length > 1;
    return [isOpen ? { ...named, kind: null } : named];
  });
  return {
    chosen: [
      ...items.flatMap((l) => (l ? [ofLine(l, now)] : [])),
      ...records.flatMap((found) => found ?? []),
    ],
    missing: {
      itemIds: planItemIds.filter((_, i) => !items[i]),
      recordIds: recordIds.filter((_, i) => records[i] === null),
    },
  };
}
