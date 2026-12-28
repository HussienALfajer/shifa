// The record of a mouth as it is shown: the marks on each tooth, and the same mouth once treated.
import { isPrimary, SURFACES, type Surface } from '../art/tooth.ts';
import {
  allTeeth,
  archTeeth,
  bridgesAt,
  type Chart,
  has,
  isGone,
  record,
  type SurfaceItem,
  type ToothLayer,
  type ToothRecord,
} from '../dental/model.ts';
import type { Along, Form } from '../jaw/types.ts';
import { type Exam, type Field, keyOf, path, type SiteKey, sitesOf } from '../perio/model.ts';

export interface Marks {
  fill: readonly Surface[];
  caries: readonly Surface[];
  planFill: readonly Surface[];
  crown: boolean;
  crownPlan: boolean;
  canal: boolean;
  canalPlan: boolean;
  implant: boolean;
  implantPlan: boolean;
  pontic: boolean;
  bridge: 'existing' | 'planned' | undefined;
  /** No tooth stands here, and why. */
  gone: 'missing' | 'extracted' | undefined;
  /** To be extracted. */
  out: boolean;
}
export type MouthMarks = Readonly<Record<number, Marks>>;

export function marks(chart: Chart): MouthMarks {
  return Object.fromEntries(
    allTeeth(chart).map((n): [number, Marks] => {
      const t = record(chart, n);
      const { existing, planned } = t;
      const units = bridgesAt(chart, n);
      const layers = units.map((u) => u.bridge.layer);
      const bridge = layers.includes('existing') ? 'existing' : layers[0];
      const on = (layer: ToothLayer, item: SurfaceItem) =>
        SURFACES.filter((s) => layer.surfaces[s]?.includes(item));
      return [
        n,
        {
          fill: on(existing, 'filling'),
          caries: on(existing, 'caries'),
          planFill: on(planned, 'filling'),
          crown: has(existing, 'crown') || bridge === 'existing',
          crownPlan: (has(planned, 'crown') && !isGone(t)) || layers.includes('planned'),
          canal: has(existing, 'rootCanal'),
          canalPlan: has(planned, 'rootCanal'),
          implant: has(existing, 'implant'),
          implantPlan: has(planned, 'implant'),
          pontic: units.some((u) => u.role === 'pontic'),
          bridge,
          gone: has(existing, 'missing')
            ? 'missing'
            : has(existing, 'extracted')
              ? 'extracted'
              : undefined,
          out: has(planned, 'extracted'),
        },
      ];
    }),
  );
}

/** An implant without a crown stands alone in the gum. */
export const formOf = (all: MouthMarks): Record<number, Form> =>
  Object.fromEntries(
    Object.entries(all).map(([n, r]) => [
      n,
      {
        gone: r.gone !== undefined || (r.implant && !r.crown && !r.crownPlan),
        implant: r.implant,
        implantPlan: r.implantPlan,
        pontic: r.pontic,
        bridge: r.bridge,
      },
    ]),
  );

/** No tooth in the mouth, and nothing that fills its place. */
export const openGap = (r: Marks | undefined) => r?.gone !== undefined && r.bridge !== 'existing';

/** The same mouth once everything planned has been done. */
export function treated(chart: Chart): Chart {
  const teeth = Object.entries(chart.teeth).map(([n, t]): [string, ToothRecord] => {
    const { planned, existing } = t;
    const surfaces = { ...existing.surfaces };
    for (const s of SURFACES) if (planned.surfaces[s]) surfaces[s] = ['filling'];
    // Nothing of the old tooth stands on its implant.
    const whole = has(planned, 'implant')
      ? planned.whole.filter((w) => w !== 'extracted')
      : [...new Set([...existing.whole, ...planned.whole])];
    const covered = has(planned, 'crown') || has(planned, 'extracted') || has(planned, 'implant');
    return [
      n,
      {
        existing: { surfaces: covered ? {} : surfaces, whole },
        planned: { surfaces: {}, whole: [] },
      },
    ];
  });
  return {
    ...chart,
    teeth: Object.fromEntries(teeth),
    bridges: chart.bridges.map((b) => ({ ...b, layer: 'existing' })),
  };
}

/** `here`: what this clinic did; only the visit knows it, and paints it itself. */
export type Shown = 'all' | 'existing' | 'planned' | 'here';
/** Only what is in the mouth, or only the plan on teeth as they stand: the crowns and bridges that
 * are there stay, or a restored tooth would look untouched and a filled gap open. */
export function only(chart: Chart, shown: Shown): Chart {
  if (shown === 'all' || shown === 'here') return chart;
  const none: ToothLayer = { surfaces: {}, whole: [] };
  const teeth = Object.entries(chart.teeth).map(([n, t]): [string, ToothRecord] => {
    if (shown === 'existing') return [n, { existing: t.existing, planned: none }];
    const whole = t.existing.whole.filter((w) => w !== 'rootCanal');
    return [n, { existing: { surfaces: {}, whole }, planned: t.planned }];
  });
  return {
    ...chart,
    teeth: Object.fromEntries(teeth),
    bridges: chart.bridges.filter((b) => shown === 'planned' || b.layer === 'existing'),
  };
}

/** Every site of the gum exam, in the order of the entry: the upper jaw, then the lower. */
export const measuredSites = (chart: Chart, skipped: readonly number[]): SiteKey[] =>
  [true, false].flatMap((upper) =>
    path(
      archTeeth(chart, upper).filter(
        (n) => !isPrimary(n) && !skipped.includes(n) && !isGone(record(chart, n)),
      ),
    ),
  );

/** Why a tooth is not measured; undefined when it is. */
export const notMeasured = (chart: Chart, skipped: readonly number[], n: number) =>
  isPrimary(n)
    ? 'لبني'
    : isGone(record(chart, n))
      ? 'غير موجود'
      : skipped.includes(n)
        ? 'متخطّى'
        : undefined;

/** A value of the exam along a tooth, from one side to the other. */
export function along(exam: Exam, field: Field): Along {
  return (n, side, at) => {
    const [a, b, c] = sitesOf(n).map((site) => exam[keyOf({ n, side, site })]?.[field] ?? 0);
    const x = Math.max(-1, Math.min(1, at));
    const mid = b ?? 0;
    return mid + ((x < 0 ? (a ?? 0) : (c ?? 0)) - mid) * Math.abs(x);
  };
}
