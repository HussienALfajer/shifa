// What happened to a mouth over time: what gave way to what came after it, the mouth as it was
// recorded on a day, and the history of one tooth. Pure, so that the rules can be tested.
import { isPrimary, type Surface } from '../art/tooth.ts';
import { recordOn } from '../dental/done.ts';
import { addBridge, allTeeth, emptyChart, isGone, record, sharesPlace } from '../dental/model.ts';
import { DETAIL, isExtra } from './catalogue.ts';
import {
  addExtra,
  type Fact,
  type Line,
  linesOf,
  type Mouth,
  startMouth,
  statusOf,
  surfacesWords,
  TODAY,
  withChart,
} from './mouth.ts';

export interface Past {
  line: Line;
  /** The day it gave way. */
  until: string;
}
/** A photo or an x-ray of the visit's files, with the teeth it shows. */
export interface Photo {
  id: number;
  name: string;
  kind: 'xray' | 'photo';
  date: string;
  by: string;
  teeth: readonly number[];
}

/** 28/12/2026 as 20261228, so that days can be compared. */
export const dayKey = (d: string) => d.split('/').toReversed().join('');
export const later = (a: string, b: string) => dayKey(b).localeCompare(dayKey(a));

/** Every tooth that has something, the one that shares its place included. */
const everyTooth = (m: Mouth) => [
  ...new Set([...allTeeth(m.chart), ...Object.keys(m.chart.teeth).map(Number)]),
];
const allLines = (m: Mouth): Line[] => {
  const seen = new Set<string>();
  return everyTooth(m)
    .flatMap((n) => linesOf(m, n))
    .filter((l) => {
      if (seen.has(l.key)) return false;
      seen.add(l.key);
      return true;
    });
};

/** One step of the visit: what it ended stays in the history. */
export function follow(from: Mouth, to: Mouth, off = false): Mouth {
  const now = new Map(allLines(to).map((l) => [l.key, l]));
  const wrong = new Set(
    to.ended.filter((e) => e.kind !== 'replaced' && !from.ended.includes(e)).map((e) => e.n),
  );
  const lost = allLines(from).flatMap((l): Past[] => {
    const left = now.get(l.key);
    const gone = left ? l.surfaces.filter((s) => !left.surfaces.includes(s)) : l.surfaces;
    if (left && gone.length === 0) return [];
    return off || wrong.has(l.n) ? [] : [{ line: { ...l, surfaces: gone }, until: TODAY }];
  });
  const back = (p: Past) => p.until === TODAY && now.has(p.line.key) && off;
  const past = [...from.past.filter((p) => !back(p)), ...lost];
  return past.length === from.past.length && lost.length === 0 ? to : { ...to, past };
}

const since = (f: Fact | undefined) => f?.done ?? f?.date ?? TODAY;
/** A mouth made again from a list of records, the oldest first. */
function rebuild(m: Mouth, lines: readonly Line[]): Mouth {
  const { dentition, milk, sevens } = m.chart;
  let out = startMouth({
    ...emptyChart(dentition),
    milk,
    ...(sevens === undefined ? {} : { sevens }),
  });
  // On one day a bridge comes after the gap it fills, and a crown after what stands under it.
  const rank = (l: Line) =>
    l.item === 'bridge' ? 3 : isExtra(l.item) ? 2 : l.item === 'crown' ? 1 : 0;
  const order = lines.toSorted(
    (a, b) =>
      dayKey(since(a.fact)).localeCompare(dayKey(since(b.fact))) ||
      a.layer.localeCompare(b.layer) ||
      rank(a) - rank(b),
  );
  for (const l of order) {
    const fact = l.fact ?? { by: '', date: TODAY, now: false };
    if (l.item === 'bridge') {
      const units = (l.teeth ?? []).map((n) => ({
        n,
        role: isGone(record(out.chart, n)) ? ('pontic' as const) : ('abutment' as const),
      }));
      out = withChart(out, addBridge(out.chart, l.layer, units), fact);
    } else if (isExtra(l.item)) out = addExtra(out, l.n, l.layer, l.item, fact);
    else {
      const item = l.item;
      out = withChart(out, recordOn(out.chart, l.n, l.layer, item, l.surfaces), fact);
    }
  }
  return out;
}

/** The mouth as it was recorded at the end of a day. What was ended as wrong is not in it. */
export function mouthOn(m: Mouth, day: string): Mouth {
  const upTo = (d: string) => dayKey(d) <= dayKey(day);
  return rebuild(m, [
    ...allLines(m).filter((l) => upTo(since(l.fact))),
    ...m.past.filter((p) => upTo(since(p.line.fact)) && !upTo(p.until)).map((p) => p.line),
  ]);
}
const isHere = (l: Line) =>
  l.fact?.where === 'here' || (l.fact?.done !== undefined && !l.fact.other);
/** Only what this clinic did, on the teeth as they stand. */
export const doneHere = (m: Mouth): Mouth =>
  rebuild(
    m,
    allLines(m).filter(
      (l) =>
        l.layer === 'existing' && (isHere(l) || l.item === 'extracted' || l.item === 'missing'),
    ),
  );
/** The days on which something was recorded, the newest first. */
export const recordedDays = (m: Mouth): string[] =>
  [
    ...new Set([
      ...allLines(m).map((l) => since(l.fact)),
      ...m.past.flatMap((p) => [since(p.line.fact), p.until]),
    ]),
  ].toSorted(later);

export interface Event {
  id: string;
  /** The tooth it was recorded on: its milk tooth has a number of its own. */
  n: number;
  date: string;
  what: string;
  more: string;
  by: string;
  tone: 'found' | 'plan' | 'done' | 'wrong' | 'photo' | 'words';
  photo?: Photo;
}
const detailOf = (n: number, l: Line) => {
  const ask = DETAIL[l.item]?.ask;
  const on: readonly Surface[] = l.surfaces;
  return [
    surfacesWords(n, on),
    l.fact?.detail ? (ask ? `${ask}: ${l.fact.detail}` : l.fact.detail) : '',
    l.fact?.reason ? `السبب: ${l.fact.reason}` : '',
  ]
    .filter((w) => w !== '')
    .join(' · ');
};
/** Everything known of a place in the mouth, the newest first. */
export function historyOf(m: Mouth, n: number): Event[] {
  const teeth = [n, ...(n % 10 <= 5 ? [sharesPlace(n)] : [])];
  const event = (l: Line, until?: string): Event => ({
    id: `${l.key}${l.surfaces.join('')}${until ?? ''}`,
    n: l.n,
    date: since(l.fact),
    what: l.name,
    more: [
      detailOf(l.n, l),
      l.layer === 'existing' && l.fact?.done === undefined ? '' : statusOf(l),
      until
        ? l.layer === 'planned'
          ? `أُنجز أو تغيّر في ${until}`
          : ['extracted', 'missing'].includes(l.item)
            ? `حتى ${until}`
            : `عولج في ${until}`
        : '',
    ]
      .filter((w) => w !== '')
      .join(' · '),
    by: l.fact?.by ?? '',
    tone: l.layer === 'planned' ? 'plan' : l.fact?.done ? 'done' : 'found',
  });
  const known = teeth.flatMap((t) => [
    ...linesOf(m, t).map((l) => event(l)),
    ...m.past.filter((p) => p.line.n === t).map((p) => event(p.line, p.until)),
    ...m.ended
      .filter((e) => e.n === t)
      .map(
        (e): Event => ({
          id: `${e.words}${e.kind}${e.date}`,
          n: t,
          date: e.date,
          what: e.words,
          more:
            e.kind === 'wrong'
              ? `سُجّل خطأً: ${e.why}`
              : e.kind === 'replaced'
                ? 'حلّ محله ما بعده'
                : 'لم يُختر عند التعارض',
          by: e.by,
          tone: 'wrong',
        }),
      ),
    ...m.photos
      .filter((p) => p.teeth.includes(t))
      .map(
        (photo): Event => ({
          id: `photo${String(photo.id)}`,
          n: t,
          date: photo.date,
          what: photo.name,
          more: photo.teeth.length > 1 ? `تظهر فيها الأسنان ${photo.teeth.join('، ')}` : '',
          by: photo.by,
          tone: 'photo',
          photo,
        }),
      ),
  ]);
  return known.toSorted(
    (a, b) => later(a.date, b.date) || Number(isPrimary(a.n)) - Number(isPrimary(b.n)),
  );
}
