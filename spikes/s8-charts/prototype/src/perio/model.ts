// The six-site perio chart: what is entered, where the cursor goes next, and what is computed.

export type Side = 'buccal' | 'lingual';
export const SITES = ['D', 'C', 'M'] as const;
export type SiteName = (typeof SITES)[number];
export interface SiteKey {
  n: number;
  side: Side;
  site: SiteName;
}
export interface SiteValue {
  depth?: number;
  /** The gum's edge from the enamel's edge: above 0 it has receded, below 0 it covers the crown. */
  margin?: number;
  /** Undefined while nobody said whether it bled. */
  bleeding?: boolean;
}
export type Exam = Readonly<Record<string, SiteValue>>;
export type Field = 'depth' | 'margin';

export const DEEP = 4;
export const VERY_DEEP = 6;
export const MAX_DEPTH = 15;
/** A change of 2 mm or more is more than two examiners differ by. */
export const REAL_CHANGE = 2;

export const keyOf = ({ n, side, site }: SiteKey) => `${String(n)}-${side}-${site}`;
export const sameSite = (a: SiteKey, b: SiteKey) => keyOf(a) === keyOf(b);

const onRight = (n: number) => [1, 4].includes(Math.floor(n / 10));
/** The sites of a tooth as they stand on the chart, from the patient's right to left. */
export const sitesOf = (n: number): SiteName[] => (onRight(n) ? ['D', 'C', 'M'] : ['M', 'C', 'D']);

/** The way the cursor goes: along the cheek side, then back along the tongue side. */
export function path(teeth: readonly number[]): SiteKey[] {
  const row = (side: Side) =>
    teeth.flatMap((n) => sitesOf(n).map((site): SiteKey => ({ n, side, site })));
  return [...row('buccal'), ...row('lingual').toReversed()];
}

export function step(way: readonly SiteKey[], from: SiteKey, by: 1 | -1): SiteKey | undefined {
  const i = way.findIndex((s) => sameSite(s, from));
  return i < 0 ? way[0] : way[i + by];
}

/** The next site without a number, on from `after` and then round from the start. */
export function nextEmpty(
  way: readonly SiteKey[],
  exam: Exam,
  field: Field,
  after: SiteKey | undefined,
): SiteKey | undefined {
  const i = after ? way.findIndex((s) => sameSite(s, after)) + 1 : 0;
  return [...way.slice(i), ...way.slice(0, i)].find((s) => exam[keyOf(s)]?.[field] === undefined);
}

export const attachmentLoss = (v: SiteValue | undefined): number | undefined =>
  v?.depth === undefined || v.margin === undefined ? undefined : Math.max(0, v.depth + v.margin);

export function put(exam: Exam, at: SiteKey, change: SiteValue): Exam {
  return { ...exam, [keyOf(at)]: { ...exam[keyOf(at)], ...change } };
}
export function erase(exam: Exam, at: SiteKey, field: Field): Exam {
  const rest = Object.entries(exam[keyOf(at)] ?? {}).filter(([name]) => name !== field);
  return { ...exam, [keyOf(at)]: Object.fromEntries(rest) };
}

export interface Summary {
  measured: number;
  total: number;
  deep: number;
  veryDeep: number;
  bled: number;
  /** Measured, and nobody said yet whether it bled. */
  unasked: number;
  /** Percent of the measured sites; undefined until it is known of every one of them. */
  bleeding: number | undefined;
}
export function summary(exam: Exam, way: readonly SiteKey[]): Summary {
  const values = way.map((s) => exam[keyOf(s)]).filter((v) => v?.depth !== undefined);
  const count = (test: (v: SiteValue) => boolean) => values.filter((v) => v && test(v)).length;
  const bled = count((v) => v.bleeding === true);
  const unasked = count((v) => v.bleeding === undefined);
  return {
    measured: values.length,
    total: way.length,
    deep: count((v) => (v.depth ?? 0) >= DEEP),
    veryDeep: count((v) => (v.depth ?? 0) >= VERY_DEEP),
    bled,
    unasked,
    bleeding:
      values.length === 0 || unasked > 0 ? undefined : Math.round((100 * bled) / values.length),
  };
}

/** The places two exams differ in. */
export const changed = (a: Exam, b: Exam): SiteKey[] =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((key) => {
    const [n, side, site] = key.split('-');
    const same = (['depth', 'margin', 'bleeding'] as const).every(
      (f) => a[key]?.[f] === b[key]?.[f],
    );
    return same ? [] : [{ n: Number(n), side: side as Side, site: site as SiteName }];
  });

/** The sites whose pocket is deeper by 2 mm or more than last time. */
export const worse = (now: Exam, before: Exam, way: readonly SiteKey[]) =>
  way.filter((s) => {
    const a = now[keyOf(s)]?.depth;
    const b = before[keyOf(s)]?.depth;
    return a !== undefined && b !== undefined && a - b >= REAL_CHANGE;
  });
/** The sites whose pocket is shallower by 2 mm or more. */
export const better = (now: Exam, before: Exam, way: readonly SiteKey[]) => worse(before, now, way);

const inOrder = (way: readonly SiteKey[], like: SiteKey) => [
  ...new Set(
    way
      .filter(
        (s) => s.side === like.side && Math.floor(s.n / 10) < 3 === Math.floor(like.n / 10) < 3,
      )
      .map((s) => s.n),
  ),
];
/** The teeth of this jaw in the order they are measured on this side, and which one it is. */
export function onTheWay(way: readonly SiteKey[], at: SiteKey) {
  const teeth = inOrder(way, at);
  return { teeth, i: teeth.indexOf(at.n) };
}
/** The three places of a side in the order they are called out: the tongue side runs back. */
export const called = (n: number, side: Side) =>
  side === 'buccal' ? sitesOf(n) : sitesOf(n).toReversed();
/** The teeth beside a tooth of this jaw as they stand on the chart: left of it, and right. */
export function beside(jaw: readonly number[], n: number) {
  const i = jaw.indexOf(n);
  return [jaw[i - 1], jaw[i + 1]] as const;
}

/** How many measured teeth have a pocket, and how many have none. */
export function teethWithPockets(exam: Exam, way: readonly SiteKey[]) {
  const deepest = new Map<number, number>();
  for (const s of way) {
    const depth = exam[keyOf(s)]?.depth;
    if (depth !== undefined) deepest.set(s.n, Math.max(depth, deepest.get(s.n) ?? 0));
  }
  const pockets = [...deepest.values()].filter((d) => d >= DEEP).length;
  return { measured: deepest.size, pockets };
}
