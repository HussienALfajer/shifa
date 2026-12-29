// The visit's records as lines for its note (spec B-01b criteria 5, 16, 17): one for each tooth, only
// what this visit recorded and the note does not have yet. The dentist adds them with a press and
// may change them: what is in the note is never touched from here, only pointed at when it no longer
// holds. The names come from the texts of the namespace `dental` through `say`.
import { type Held, recordsOf, type ToothEvent, type ToothValues } from './events.ts';
import { ITEM_RULES } from './items.ts';
import { sideOf } from './marks.ts';
import { isPlanned, type Mouth, samePlace, standing, type ToothHeld } from './mouth.ts';
import { SURFACES } from './teeth.ts';
import { placesIn } from './tell.ts';

/** A translator bound to `dental`. */
export type SayName = (key: string, values?: Record<string, string>) => string;
/** A record in the note, as it was when its line was added. */
export interface NotedRecord {
  readonly recordId: string;
  readonly version: number;
}
export interface NoteLine {
  readonly records: readonly NotedRecord[];
  /** Null: of an area. */
  readonly tooth: number | null;
  readonly text: string;
}

const list = (words: readonly string[]) => words.filter((w) => w !== '').join('، ');
/** 28/12/2026, as the note writes a day. */
const dayWords = (day: string) => day.split('-').toReversed().join('/');

const nameOf = (say: SayName, { item, status, role }: ToothValues) => {
  if (item === 'bridge' && role !== null) return say(role);
  return say(status === 'planned' && item === 'extracted' ? 'extraction' : `item_${item}`);
};
/** Crowns are masculine: «مؤقت» and not «مؤقتة». */
const detailWord = (say: SayName, { item, detail, detailText }: ToothValues) => {
  if (detail === null) return detailText ?? '';
  const crown = detail === 'temporary' && (item === 'crown' || item === 'bridge');
  return say(crown ? 'detailTemporaryCrown' : `detail_${detail}`);
};
function phrase(say: SayName, tooth: number, v: ToothValues): string {
  const detail = detailWord(say, v);
  const reason = v.reason === null ? (v.reasonText ?? '') : say(`reason_${v.reason}`);
  const more = list([
    ...SURFACES.filter((s) => v.surfaces.includes(s)).map((s) =>
      say(`surface_${sideOf(tooth, s)}`),
    ),
    detail === '' ? '' : `${ITEM_RULES[v.item].details ? `${say(`ask_${v.item}`)} ` : ''}${detail}`,
    reason === '' ? '' : `بسبب ${reason}`,
    isPlanned(v) && v.referred ? 'محوّل إلى طبيب آخر' : '',
  ]);
  return `${nameOf(say, v)}${more === '' ? '' : ` (${more})`}`;
}
const wideName = (say: SayName, { item, detail }: ToothValues) => {
  if (item !== 'denture') return say('wideScaling');
  return say(detail === 'full' ? 'wideFull' : detail === 'partial' ? 'widePartial' : 'wideDenture');
};

/** How a record is said in the note: under which heading, and its words. */
interface Saying {
  readonly title: string;
  readonly words: string;
}
/** `day`: of the visit whose note it is. */
function sayingOf(say: SayName, r: Pick<ToothHeld, 'tooth' | 'values' | 'since'>, day: string) {
  const { values: v, tooth, since } = r;
  const done = v.status === 'done_here';
  // A treatment that was there before must not read as found, or as done by who writes.
  const isGone = v.status === 'existing' && v.item === 'extracted';
  const there = v.status === 'finding' || isGone ? '' : 'علاج سابق:';
  const when = done ? (since === day ? 'تم اليوم' : `تم في ${dayWords(since)}`) : there;
  if (tooth === null) {
    const how = isPlanned(v) ? 'مخطط له' : done ? when : 'موجود';
    return { title: how, words: wideName(say, v) };
  }
  return { title: isPlanned(v) ? 'الخطة' : when, words: phrase(say, tooth, v) };
}

const isTooth = (r: Held | undefined): r is ToothHeld => r?.subject === 'tooth';
/** The record as it was at an earlier version. */
function heldAt({ events }: ToothHeld, version: number): ToothHeld | null {
  const [was] = recordsOf(events.slice(0, version) as readonly ToothEvent[]);
  return isTooth(was) && was.ended === null ? was : null;
}

interface In {
  readonly visitId: string;
  /** The visit's own day. */
  readonly day: string;
  /** What its note has already. */
  readonly noted: readonly NotedRecord[];
}
const same = (a: Saying, b: Saying) => a.title === b.title && a.words === b.words;

/** What the visit recorded and its note does not say yet, the teeth from the right to the left. */
export function noteLines(mouth: Mouth, { visitId, day, noted }: In, say: SayName): NoteLine[] {
  const byId = new Map(mouth.records.map((r) => [r.id, r]));
  const saying = (r: ToothHeld) => sayingOf(say, r, day);
  /** The note says this very thing of it. */
  const written = (r: ToothHeld) =>
    noted.some(({ recordId, version }) => {
      const was = recordId === r.id ? heldAt(r, version) : null;
      return was !== null && same(saying(was), saying(r));
    });
  const fresh = standing(mouth.records).filter((r) => r.said?.visitId === visitId && !written(r));
  const refs = (own: readonly ToothHeld[]) =>
    own.map((r) => ({ recordId: r.id, version: r.version }));
  const told = new Set(noted.map((n) => byId.get(n.recordId)?.tooth));

  const teeth = placesIn(mouth).flatMap(({ tooth, beside }): NoteLine[] => {
    const own = fresh.filter((r) => r.tooth === tooth && r.beside === beside);
    if (own.length === 0) return [];
    const groups = Map.groupBy(own, (r) => saying(r).title);
    // What was found, what was there before, what was done, then the plan.
    const order = (t: string) => (t === '' ? 0 : t === 'الخطة' ? 3 : t.startsWith('تم') ? 2 : 1);
    const parts = [...groups]
      .toSorted(([a], [b]) => order(a) - order(b))
      .map(([title, all]) =>
        [title, list([...new Set(all.map((r) => saying(r).words))])]
          .filter((w) => w !== '')
          .join(' '),
      );
    const name = say(beside ? 'besideShort' : 'toothShort', { number: String(tooth) });
    const again = told.has(tooth) ? 'تصحيح أو إضافة، ' : '';
    return [{ records: refs(own), tooth, text: `${again}${name}: ${parts.join('. ')}.` }];
  });
  const wide = fresh.flatMap((r): NoteLine[] => {
    if (r.tooth !== null || r.area === null) return [];
    const { title, words } = saying(r);
    return [
      { records: refs([r]), tooth: null, text: `${words}، ${say(`area_${r.area}`)}: ${title}.` },
    ];
  });
  return [...teeth, ...wide];
}

/** The words of the teeth in a note stand as whole numbers: «السن 3» is not in «السن 36». */
const names = (text: string, name: string) =>
  text.split(name).some((after, i) => i > 0 && !/^\d/.test(after));
/** A line of the note names the place of this record and says it: other teeth may have the same words. */
function isSaid(say: SayName, { tooth, beside, area }: ToothHeld, words: string, text: string) {
  const at =
    tooth === null
      ? say(`area_${area ?? 'mouth'}`)
      : say(beside ? 'besideShort' : 'toothShort', { number: String(tooth) });
  return text.split('\n').some((line) => names(line, at) && line.includes(words));
}

/** The note as a whole, and what is known of the records it names. */
export interface WholeNote extends Pick<In, 'day' | 'noted'> {
  readonly text: string;
  /** Records that the mouth had and has no more: one that the server did not take. */
  readonly lost?: ReadonlyMap<string, ToothHeld>;
}

/**
 * Of the note's records, those whose line is still in it: as it was written, or changed by the dentist
 * and still about that tooth. A line that was deleted is offered again. `text`: the whole note.
 */
export function stillNoted(
  mouth: Mouth,
  { day, noted, text, lost }: WholeNote,
  say: SayName,
): NotedRecord[] {
  const byId = new Map(mouth.records.map((r) => [r.id, r]));
  return noted.filter((n) => {
    const held = byId.get(n.recordId) ?? lost?.get(n.recordId);
    const was = held ? heldAt(held, n.version) : null;
    if (was === null || isSaid(say, was, sayingOf(say, was, day).words, text)) return true;
    const { tooth, beside } = was;
    if (tooth === null) return false;
    return names(text, say(beside ? 'besideShort' : 'toothShort', { number: String(tooth) }));
  });
}

/**
 * Those of the note's records that it still names and that no longer hold: changed, or taken off. A
 * later line about the same tooth corrects them. `text`: the whole note as it stands.
 */
export function staleInNote(
  mouth: Mouth,
  { day, noted, text, lost }: WholeNote,
  say: SayName,
): NotedRecord[] {
  const byId = new Map(mouth.records.map((r) => [r.id, r]));
  const orderOf = new Map(mouth.events.map((e, i) => [e.id, i]));
  /** When the record came to its nth event. */
  const cameAt = (r: ToothHeld | undefined, n: number) =>
    orderOf.get(r?.events[n - 1]?.id ?? '') ?? -1;
  return noted.filter((n) => {
    const held = byId.get(n.recordId);
    const known = held ?? lost?.get(n.recordId);
    const was = known ? heldAt(known, n.version) : null;
    if (was === null) return false;
    const old = sayingOf(say, was, day);
    if (!isSaid(say, was, old.words, text)) return false;
    // It never joined the chart: the words hold only if another record says the same there.
    if (!held)
      return !standing(mouth.records).some(
        (r) => samePlace(r, was) && same(old, sayingOf(say, r, day)),
      );
    if (held.ended === null && same(old, sayingOf(say, held, day))) return false;
    const changed = cameAt(held, n.version + 1);
    return !noted.some((x) => {
      const by = byId.get(x.recordId);
      return by !== undefined && samePlace(by, held) && cameAt(by, x.version) >= changed;
    });
  });
}
