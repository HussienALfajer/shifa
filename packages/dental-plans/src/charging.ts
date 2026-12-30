// What the work of one command is charged as (spec B-02b criteria 1, 5–7, 11; slice B-02-07; the screen
// contract's «Done» row). Each unit of work belongs to the one treatment of a plan it carried out;
// what belongs to none, or to one of several, is what the dentist is asked about, and what waits in
// «حسابات تحتاج مراجعة» when nobody can ask. No price is known here.
import { countOf, fitsRecords, type Per, type Treatment } from './treatments.ts';
import { keysOf, type Work } from './work.ts';

/** A treatment of a plan that can still be done: neither done nor taken off. */
export interface OpenItem {
  readonly id: string;
  /** None: it is not on the chart. */
  readonly records: readonly string[];
  readonly accepted: boolean;
  /** What it is, for one that is not on the chart; null: its service is gone. */
  readonly treatment: Treatment | null;
  readonly per: Per;
  readonly count: number;
}
/** As the contract's `ToothCharge`. */
export interface ChargeAnswer {
  readonly planItemId?: string | undefined;
  readonly serviceId?: string | undefined;
  readonly free?: true | undefined;
  readonly count?: number | undefined;
}
export interface Listed {
  readonly id: string;
  readonly treatment: Treatment;
}

/** The work that belongs to one treatment. */
export interface ItemPart {
  readonly item: OpenItem;
  readonly works: readonly Work[];
}
export interface Sorted {
  readonly parts: readonly ItemPart[];
  /** Of no plan, or of one of `among`. */
  readonly rest: readonly Work[];
  readonly among: readonly OpenItem[];
}

const only = <T>(all: readonly T[]): T | null => (all.length === 1 ? (all[0] ?? null) : null);
/** The one the patient said yes to; without any, the only one there is. */
const oneOf = (items: readonly OpenItem[]): OpenItem | null => {
  const accepted = items.filter((i) => i.accepted);
  return only(accepted.length > 0 ? accepted : items);
};
const unitsOfWork = (works: readonly Work[]) => works.map((w) => w.record);

/** Which treatment each unit of work belongs to. `places`: `placesOf`. */
export function sortWork(places: readonly (readonly Work[])[], items: readonly OpenItem[]): Sorted {
  const parts = new Map<OpenItem, Work[]>();
  const among = new Set<OpenItem>();
  const give = (item: OpenItem, works: readonly Work[]) =>
    parts.set(item, [...(parts.get(item) ?? []), ...works]);
  const rest: Work[] = [];
  let free: Work[] = [];
  for (const place of places) {
    const bare: Work[] = [];
    const taken = new Set<OpenItem>();
    let unsure = false;
    for (const work of place) {
      const hits = items.filter((i) => i.records.some((id) => keysOf(work).includes(id)));
      const item = oneOf(hits);
      if (item) {
        taken.add(item);
        give(item, [work]);
      } else if (hits.length > 0) {
        unsure = true;
        for (const hit of hits) among.add(hit);
        rest.push(work);
      } else bare.push(work);
    }
    // A bridge with one more unit is the same treatment (criterion 7).
    const whole = only([...taken]);
    if (whole && !unsure) give(whole, bare);
    else if (unsure && taken.size === 0) rest.push(...bare);
    else free = [...free, ...bare];
  }
  // Done on the chart though it was planned beside it: scaling, whitening.
  const fits = items.filter(
    (i) => i.records.length === 0 && i.treatment && fitsRecords(i.treatment, unitsOfWork(free)),
  );
  const item = oneOf(fits);
  if (item) give(item, free);
  else {
    for (const fit of fits) among.add(fit);
    rest.push(...free);
  }
  return {
    parts: [...parts].map(([of, works]) => ({ item: of, works })),
    rest,
    among: [...among],
  };
}

/** How many of its unit the work makes; what cannot be counted on the teeth is as it was planned. */
export const countFor = (
  { per, count }: Pick<OpenItem, 'per' | 'count'>,
  works: readonly Work[],
): number => countOf(per, unitsOfWork(works)) || count;
export const fitting = <T extends Listed>(listed: readonly T[], works: readonly Work[]): T[] =>
  works.length === 0 ? [] : listed.filter((s) => fitsRecords(s.treatment, unitsOfWork(works)));

/** A treatment that was carried out, and what it is charged as. */
export type Carried = { readonly works: readonly Work[]; readonly count: number } & (
  | { readonly as: 'item'; readonly item: OpenItem }
  | { readonly as: 'service'; readonly serviceId: string }
  | { readonly as: 'free' }
  /** `serviceId`: the only one that fits, to begin from. */
  | { readonly as: 'review'; readonly serviceId: string | null }
  | { readonly as: 'no_price' }
);

/**
 * What the work is charged as; null: the dentist is asked first, only with `ask`. An answer that does
 * not fit the work (the plan changed since it was asked) is no answer.
 */
export function carriedAs(
  { parts, rest, among }: Sorted,
  {
    answers,
    ask,
    listed,
  }: {
    readonly answers: readonly ChargeAnswer[] | undefined;
    readonly ask: boolean;
    /** The treatments of the price list that have a price. */
    readonly listed: readonly Listed[];
  },
): Carried[] | null {
  const fits = fitting(listed, rest);
  const named = new Map(
    (answers ?? []).flatMap((a) => (a.planItemId === undefined ? [] : [[a.planItemId, a]])),
  );
  const other = answers?.find((a) => a.planItemId === undefined);
  const isOf = (item: OpenItem) => (work: Work) =>
    item.records.length === 0 || item.records.some((id) => keysOf(work).includes(id));
  let left = rest;
  const all: { item: OpenItem; works: readonly Work[] }[] = [...parts];
  for (const item of among) {
    if (!named.has(item.id)) continue;
    const works = left.filter(isOf(item));
    if (works.length === 0) continue;
    // The units of its place that no treatment had go with it.
    const own = new Set(works);
    const bare = left.filter((w) => !own.has(w) && !among.some((o) => isOf(o)(w)));
    all.push({ item, works: [...works, ...bare] });
    left = left.filter((w) => !own.has(w) && !bare.includes(w));
  }
  const known = new Set(all.map((p) => p.item.id));
  const service = listed.find((s) => s.id === other?.serviceId);
  const wrong =
    [...named.keys()].some((id) => !known.has(id)) ||
    (other !== undefined && (left.length === 0 || (other.free === undefined && !service)));
  if (wrong && ask) return null;
  const carried: Carried[] = [];
  for (const { item, works } of all) {
    const said = named.get(item.id)?.count;
    const count = countFor(item, works);
    if (ask && said === undefined && !named.has(item.id) && count !== item.count) return null;
    carried.push({ as: 'item', item, works, count: said ?? count });
  }
  if (left.length === 0) return carried;
  const works = left;
  const per = (s: Listed | null | undefined) =>
    s ? countFor({ per: s.treatment.per, count: 1 }, works) : works.length;
  if (other?.free) carried.push({ as: 'free', works, count: other.count ?? per(null) });
  else if (service) {
    const count = other?.count ?? per(service);
    carried.push({ as: 'service', serviceId: service.id, works, count });
  } else if (fits.length === 0 && among.length === 0) {
    carried.push({ as: 'no_price', works, count: per(null) });
  } else if (ask) return null;
  else {
    const fit = among.length === 0 ? only(fits) : null;
    carried.push({ as: 'review', serviceId: fit?.id ?? null, works, count: per(fit) });
  }
  return carried;
}
