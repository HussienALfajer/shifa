// A treatment recorded as in the mouth ends what it treated: the caries under it and its own plan.
import { SURFACES, type Surface } from '../art/tooth.ts';
import {
  addSurfaces,
  type Bridge,
  type Chart,
  type Entry,
  entries,
  has,
  type Layer,
  record,
  type SurfaceItem,
  type ToothLayer,
  type ToothRecord,
  toggleWhole,
  type Whole,
  whyNot,
} from './model.ts';

const without = (
  surfaces: ToothLayer['surfaces'],
  on: readonly Surface[],
  item: SurfaceItem,
): ToothLayer['surfaces'] =>
  Object.fromEntries(
    SURFACES.map(
      (s) => [s, (surfaces[s] ?? []).filter((i) => i !== item || !on.includes(s))] as const,
    ).filter(([, items]) => items.length > 0),
  );

/** One record on a tooth, and what it ends. The chart itself when nothing is new. */
export function recordOn(
  chart: Chart,
  n: number,
  layer: Layer,
  item: SurfaceItem | Whole,
  surfaces: readonly Surface[],
): Chart {
  if (whyNot(chart, n, layer, item)) return chart;
  const next =
    item === 'caries' || item === 'filling'
      ? addSurfaces(chart, n, layer, surfaces, item)
      : has(record(chart, n)[layer], item)
        ? chart
        : toggleWhole(chart, n, layer, item);
  if (layer === 'planned' || (item !== 'filling' && item !== 'crown' && item !== 'rootCanal'))
    return next;
  const t = record(next, n);
  // An old crown pressed once more is not a new one, unless a new one was planned.
  if (next === chart && item !== 'filling' && !has(t.planned, item)) return chart;
  // A crown covers the whole tooth. New caries at its edge is recorded after it.
  const over = item === 'crown' ? SURFACES : item === 'filling' ? surfaces : [];
  const existing = { ...t.existing, surfaces: without(t.existing.surfaces, over, 'caries') };
  const rest = (plan: ToothLayer): ToothLayer => ({
    surfaces: without(plan.surfaces, over, 'filling'),
    whole: plan.whole.filter((w) => w !== item),
  });
  // Nor does the plan come back with a tooth that is kept after all.
  const before = t.before && { ...t.before, planned: rest(t.before.planned) };
  const now = { ...t, existing, planned: rest(t.planned), ...(before ? { before } : {}) };
  const all = (x: ToothRecord) => sum(entries(x)) + (x.before ? sum(entries(x.before)) : 0);
  if (all(now) === all(t)) return next;
  return { ...next, teeth: { ...next.teeth, [n]: now } };
}
const sum = (all: readonly Entry[]) => all.reduce((k, e) => k + 1 + e.surfaces.length, 0);

/** What of the old record of a tooth is no longer there, with the surfaces it is gone from. */
export function ended(from: Chart, to: Chart, n: number): Entry[] {
  const now = entries(record(to, n));
  return entries(record(from, n)).flatMap((e) => {
    const left = now.find((x) => x.key === e.key);
    if (!left) return [e];
    const off = e.surfaces.filter((s) => !left.surfaces.includes(s));
    return off.length > 0 ? [{ ...e, surfaces: off }] : [];
  });
}

/** A bridge that is now in the mouth ends the planned one for the same gap. */
export function endPlanned(chart: Chart, built: Bridge | undefined): Chart {
  if (built?.layer !== 'existing') return chart;
  const filled = new Set(built.units.filter((u) => u.role === 'pontic').map((u) => u.n));
  const same = (b: Bridge) =>
    b.layer === 'planned' && b.units.some((u) => u.role === 'pontic' && filled.has(u.n));
  return { ...chart, bridges: chart.bridges.filter((b) => !same(b)) };
}
