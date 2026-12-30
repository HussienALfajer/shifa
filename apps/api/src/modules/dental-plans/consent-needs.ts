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
  readonly name: string;
  readonly kind: ConsentKind | null;
}
export type Fits = (units: readonly ToothHeld[]) => readonly Fitting[];

export function fitsOf(branch: Pick<BranchFacts, 'listed'> | null): Fits {
  const listed = [...(branch?.listed.values() ?? [])].filter((t) => t.offered);
  return (units) =>
    listed
      .filter((t) => fitsRecords(t.dental, units))
      .map((t) => ({ name: t.name, kind: t.dental.consentKind }));
}

/**
 * Which consent they need where nobody named the treatment: as those of the price list that fit say,
 * «none» too; where none fits, by what it is on the chart.
 */
const kindIn = (fitting: readonly Fitting[], units: readonly ToothHeld[]): ConsentKind | null =>
  fitting.length === 0
    ? kindOfRecords(units)
    : (fitting.find((f) => f.kind !== null)?.kind ?? null);
export const kindOfUnits = (units: readonly ToothHeld[], fits: Fits): ConsentKind | null =>
  kindIn(fits(units), units);

/** Records that are in no plan; what of the list fits them says which consent they need. */
function ofRecords(units: readonly ToothHeld[], fits: Fits): Treatment {
  const fitting = fits(units);
  const kind = kindIn(fitting, units);
  const [first] = units;
  const [only, ...others] = fitting.filter((f) => f.kind === kind);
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

/** What is not done yet and needs a consent, and how each stands. */
export function needsOf(
  all: ChartPlans,
  now: ConsentsNow,
  fits: Fits,
  today: string,
): ConsentNeed[] {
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
  const held = new Set(all.held().map((h) => h.recordId));
  return [
    ...all.plans.flatMap((plan) =>
      linesOf(plan)
        .filter(waits)
        .flatMap((l) => need(ofLine(l, now), plan.kept.row.name, plan.today)),
    ),
    ...all.places
      .filter((p) => !p.recordIds.some((id) => held.has(id)))
      .flatMap((p) => need(ofRecords(p.units, fits), null, today)),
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
  { planItemIds, recordIds }: { readonly planItemIds: string[]; readonly recordIds: string[] },
): { chosen: Treatment[]; missing: { itemIds: string[]; recordIds: string[] } } {
  const lines = all.plans.flatMap(linesOf);
  const items = planItemIds.map((id) => lines.find((l) => l.id === id));
  const seen = new Set<string>();
  const records = recordIds.map((id): readonly ToothHeld[] | null => {
    if (seen.has(id)) return [];
    const place = all.places.find((p) => p.recordIds.includes(id));
    const work = now.done.find((d) => d.recordIds.includes(id));
    const units = place?.units ?? unitsOf(all.records, work?.recordIds ?? [id]);
    const stands = place !== undefined || units.every((u) => u.values.status === 'done_here');
    if (units.length === 0 || !stands) return null;
    for (const u of units) seen.add(u.id);
    return units;
  });
  return {
    chosen: [
      ...items.flatMap((l) => (l ? [ofLine(l, now)] : [])),
      ...records.flatMap((units) => (units && units.length > 0 ? [ofRecords(units, fits)] : [])),
    ],
    missing: {
      itemIds: planItemIds.filter((_, i) => !items[i]),
      recordIds: recordIds.filter((_, i) => records[i] === null),
    },
  };
}
