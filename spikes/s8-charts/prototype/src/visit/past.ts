// What happened to a mouth over time: what gave way to what came after it, the mouth as it was
// recorded on a day, and the history of one tooth. Pure, so that the rules can be tested.
import { isPrimary, type Surface } from '../art/tooth.ts';
import { recordOn } from '../dental/done.ts';
import { addBridge, allTeeth, emptyChart, isGone, record, sharesPlace } from '../dental/model.ts';
import { DETAIL, isExtra } from './catalogue.ts';
import {
  addExtra,
  type Ended,
  type Fact,
  isTreatment,
  type Line,
  linesOf,
  type Mouth,
  startMouth,
  statusOf,
  surfacesWords,
  TODAY,
  wideFact,
  withChart,
} from './mouth.ts';

export interface Past {
  line: Line;
  /** The day it gave way. */
  until: string;
  /** What ended it: a treatment, or the tooth is no longer there. */
  how?: 'treated' | 'extracted' | 'fell';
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
    const how = isGone(record(to.chart, l.n)) ? 'extracted' : 'treated';
    return off || wrong.has(l.n) ? [] : [{ line: { ...l, surfaces: gone }, until: TODAY, how }];
  });
  const back = (p: Past) => p.until === TODAY && now.has(p.line.key) && off;
  const past = [...from.past.filter((p) => !back(p)), ...lost];
  return past.length === from.past.length && lost.length === 0 ? to : { ...to, past };
}
/** A note or a diagnosis that was written now carries who wrote it, and when. */
export function signWords(from: Mouth, to: Mouth, by: string): Mouth {
  if (from.notes === to.notes && from.diagnoses === to.diagnoses) return to;
  const said = { ...to.said };
  for (const n of Object.keys(to.notes).map(Number))
    if (to.notes[n] !== from.notes[n]) said[`note:${String(n)}`] = { by, date: TODAY };
  for (const n of Object.keys(to.diagnoses).map(Number))
    if (to.diagnoses[n] !== from.diagnoses[n]) said[`dx:${String(n)}`] = { by, date: TODAY };
  return { ...to, said };
}

const since = (f: Fact | undefined) => f?.done ?? f?.date ?? TODAY;
/** A mouth made again from a list of records, the oldest first. */
function rebuild(m: Mouth, lines: readonly Line[], milk = m.chart.milk): Mouth {
  const { dentition, sevens } = m.chart;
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

/** The mouth as it was recorded at the end of a day, with what was known then. What was ended as
 * wrong later is not drawn; it stays readable on its tooth. */
export function mouthOn(m: Mouth, day: string): Mouth {
  const upTo = (d: string) => dayKey(d) <= dayKey(day);
  // A milk tooth that has fallen since then still stood where its permanent tooth is now.
  const fallen = m.past
    .filter((p) => p.how === 'fell' && upTo(since(p.line.fact)) && !upTo(p.until))
    .map((p) => sharesPlace(p.line.n));
  const out = rebuild(
    m,
    [
      ...allLines(m).filter((l) => upTo(since(l.fact))),
      ...m.past.filter((p) => upTo(since(p.line.fact)) && !upTo(p.until)).map((p) => p.line),
    ],
    [...new Set([...m.chart.milk, ...fallen])],
  );
  const known = (key: string) => upTo(m.said[key]?.date ?? TODAY);
  const words = <T>(all: Readonly<Record<number, T>>, kind: string) =>
    Object.fromEntries(Object.entries(all).filter(([n]) => known(`${kind}:${n}`)));
  const wide = m.wide.filter((w) => upTo(since(wideFact(m, w))));
  return {
    ...out,
    wide,
    facts: {
      ...out.facts,
      ...Object.fromEntries(
        wide.map((w) => [`w${String(w.id)}`, m.facts[`w${String(w.id)}`] ?? []]),
      ),
    },
    notes: words(m.notes, 'note'),
    diagnoses: words(m.diagnoses, 'dx'),
    said: m.said,
    ended: m.ended.filter((e) => upTo(e.was?.date ?? e.date)),
    past: m.past.filter((p) => upTo(p.until)),
    photos: m.photos.filter((p) => upTo(p.date)),
  };
}
/** Records of that day which were ended as wrong afterwards. */
export const wrongSince = (m: Mouth, day: string) =>
  m.ended.filter((e) => e.was && dayKey(e.was.date) <= dayKey(day) && dayKey(e.date) > dayKey(day));
export const isBare = (m: Mouth) =>
  m.wide.length + m.extras.length + m.chart.bridges.length + Object.keys(m.chart.teeth).length ===
  0;
/** Why an old day shows nothing: before the first record, or all of it had ended. */
export function whyBare(live: Mouth, day: string): string {
  const first = recordedDays(live).at(-1);
  return first === undefined || dayKey(day) < dayKey(first)
    ? `لا سجلات على الأسنان قبل ${first ?? TODAY}، فيظهر الفم بلا علامات.`
    : 'لا شيء قائم على الأسنان في هذا اليوم.';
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
      ...m.wide.map((w) => since(wideFact(m, w))),
      ...m.ended.flatMap((e) => (e.was ? [e.was.date] : [])),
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
/** A record ended as wrong is two events: the day it was made, and the day it was ended. */
function endedEvents(e: Ended, n: number): Event[] {
  const id = `${e.words}${e.kind}${e.date}`;
  const why = { wrong: `سُجّل خطأً: ${e.why}`, replaced: 'حلّ محله ما بعده' };
  const end: Event = {
    id,
    n,
    date: e.date,
    what: e.words,
    more: e.kind === 'unchosen' ? 'لم يُختر عند التعارض' : why[e.kind],
    by: e.by,
    tone: 'wrong',
  };
  if (!e.was) return [end];
  const made = { ...end, id: `${id}was`, ...e.was, more: `أُنهي في ${e.date} لأنه خطأ` };
  return [end, { ...made, tone: 'found' }];
}
const wordsOf = (m: Mouth, n: number): Event[] =>
  [
    { key: `note:${String(n)}`, what: 'ملاحظة', more: m.notes[n] ?? '' },
    { key: `dx:${String(n)}`, what: 'تشخيص', more: (m.diagnoses[n] ?? []).join('، ') },
  ]
    .filter((w) => w.more !== '')
    .map(({ key, what, more }) => ({
      id: key,
      n,
      date: m.said[key]?.date ?? TODAY,
      by: m.said[key]?.by ?? '',
      what,
      more,
      tone: 'words',
    }));
const ENDS = { treated: 'عولج في', extracted: 'انتهى بقلع السن في', fell: 'انتهى بسقوط السن في' };
/** Everything known of a place in the mouth, the newest first. */
export function historyOf(m: Mouth, n: number): Event[] {
  const teeth = [n, ...(n % 10 <= 5 ? [sharesPlace(n)] : [])];
  const event = (l: Line, until?: string, how: Past['how'] = 'treated'): Event => ({
    id: `${l.key}${l.surfaces.join('')}${until ?? ''}`,
    n: l.n,
    date: since(l.fact),
    what: l.name,
    more: [
      detailOf(l.n, l),
      l.layer === 'planned' || l.fact?.done || (isTreatment(l.item) && l.fact?.where)
        ? statusOf(l)
        : '',
      until
        ? l.layer === 'planned'
          ? `أُنجز أو تغيّر في ${until}`
          : ['extracted', 'missing'].includes(l.item)
            ? `حتى ${until}`
            : `${ENDS[how]} ${until}`
        : '',
    ]
      .filter((w) => w !== '')
      .join(' · '),
    by: l.fact?.by ?? '',
    tone: l.layer === 'planned' ? 'plan' : l.fact?.done ? 'done' : 'found',
  });
  const known = teeth.flatMap((t) => [
    ...linesOf(m, t).map((l) => event(l)),
    ...m.past.filter((p) => p.line.n === t).map((p) => event(p.line, p.until, p.how)),
    ...m.ended.filter((e) => e.n === t).flatMap((e) => endedEvents(e, t)),
    ...wordsOf(m, t),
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
