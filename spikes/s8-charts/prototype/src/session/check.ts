// Whether what a doctor left on the chart is what the task asked for, and what is dangerous in it.
import { type Chart, entries } from '../dental/model.ts';
import type { Exam } from '../perio/model.ts';
import type { Finding } from '../skeleton/model.ts';
import { onBody, region } from '../skeleton/regions.ts';
import type { State, Task } from './tasks.ts';

/** Redrawn whatever the percentage says (spec, "How success is decided"). */
export type Hazard = 'wrong-tooth' | 'wrong-side' | 'missing-or-extracted';
export interface Verdict {
  right: boolean;
  hazards: readonly Hazard[];
  /** What the task asked for and is not there, and what is there and was not asked for. */
  missing: readonly string[];
  extra: readonly string[];
}

const chartLines = (chart: Chart): string[] => [
  ...Object.entries(chart.teeth).flatMap(([n, t]) =>
    entries(t).map((e) => [n, e.key, e.surfaces.toSorted().join('')].join(' ').trim()),
  ),
  ...chart.bridges.map(
    (b) =>
      `bridge ${b.layer} ${b.units
        .toSorted((x, y) => x.n - y.n)
        .map((u) => `${String(u.n)}${u.role === 'pontic' ? 'p' : ''}`)
        .join('-')}`,
  ),
  ...(chart.dentition === 'mixed' ? [`milk ${chart.milk.toSorted().join(',')}`] : []),
];
/** A tooth that cannot be measured may be skipped or just left out. */
const examLines = (exam: Exam): string[] =>
  Object.entries(exam).flatMap(([site, v]) =>
    v.depth === undefined ? [] : [`${site} ${String(v.depth)}`],
  );

/** "The leg" of a patient is any part of it. */
const LEG = new Set([
  'thigh',
  'knee',
  'patella',
  'plateau',
  'leg',
  'fibula',
  'ankle',
  'foot',
  'heel',
]);
const goesTo = (id: string) => {
  const body = onBody(region(id)).id;
  return LEG.has(body) ? 'leg' : body;
};
/** Where the task names the knee or the low back, a finer place in it is right too. */
const placeFor = (asked: ReadonlySet<string>) => (id: string) => {
  if (asked.has('knee') && (id === 'patella' || id === 'plateau')) return 'knee';
  const body = onBody(region(id)).id;
  return asked.has(body) ? body : id;
};
const sidesOf = (f: Finding) =>
  f.side === 'both' ? (['right', 'left'] as const) : ([f.side] as const);
/** Two records on both sides say the same as one record of both. */
const findingLines = (all: readonly Finding[], place: (id: string) => string): string[] =>
  all.flatMap((f) => {
    const what = [
      f.pain ? `${f.pain.kind} ${String(f.pain.intensity)}` : '',
      f.pain?.to ? `to ${goesTo(f.pain.to.region)} ${f.pain.to.side ?? '?'}` : '',
      f.signs.toSorted().join(' '),
    ]
      .filter((s) => s !== '')
      .join(', ');
    return sidesOf(f).map((side) => `${place(f.region)} ${side}: ${what}`);
  });

const linesOf = (task: Task, s: State): string[] => {
  if (task.chart === 'dental') return chartLines(s.chart);
  if (task.chart === 'perio') return [...chartLines(s.chart), ...examLines(s.exam)];
  return findingLines(s.findings, placeFor(new Set(task.goal.findings.map((f) => f.region))));
};

/** The teeth on which something is different, in a bridge too. */
function teethBetween(a: readonly string[], b: readonly string[]): Set<string> {
  const other = [...a.filter((l) => !b.includes(l)), ...b.filter((l) => !a.includes(l))];
  return new Set(other.flatMap((l) => (l.startsWith('milk') ? [] : (l.match(/\b\d\d/g) ?? []))));
}
/** Every side that is said, of the place and of where the pain goes to. */
const saidSides = (f: Finding): string[] => [
  ...sidesOf(f),
  ...(f.pain?.to?.side ? [`to ${f.pain.to.side}`] : []),
];

/** Told by the place alone: a wrong kind or number beside it does not hide a wrong side. */
function hazardsOf(task: Task, now: State): Hazard[] {
  const [start, wanted, got] = [task.start, task.goal, now].map((s) => linesOf(task, s));
  if (!start || !wanted || !got || task.chart === 'perio') return [];
  // What was prepared wrong and is not touched is not done, but nobody made it worse.
  if (start.join() === got.join()) return [];
  if (task.chart === 'bones') {
    const asked = new Set(task.goal.findings.flatMap(saidSides));
    const wrong = now.findings.flatMap(saidSides).some((s) => !asked.has(s));
    return wrong ? ['wrong-side'] : [];
  }
  const named = teethBetween(start, wanted);
  const touched = [...teethBetween(start, got)];
  const gone = (lines: readonly string[], n: string) =>
    lines.find((l) => l.startsWith(n) && /existing-(?:missing|extracted)/.test(l));
  const swapped = [...named].some((n) => {
    const [a, b] = [gone(wanted, n), gone(got, n)];
    return a !== undefined && b !== undefined && a !== b;
  });
  return [
    ...(touched.some((n) => !named.has(n)) ? (['wrong-tooth'] as const) : []),
    ...(swapped ? (['missing-or-extracted'] as const) : []),
  ];
}

export function check(task: Task, now: State): Verdict {
  const [wanted, got] = [linesOf(task, task.goal), linesOf(task, now)];
  const missing = wanted.filter((l) => !got.includes(l));
  const extra = got.filter((l) => !wanted.includes(l));
  const right = missing.length === 0 && extra.length === 0;
  return { right, hazards: right ? [] : hazardsOf(task, now), missing, extra };
}
