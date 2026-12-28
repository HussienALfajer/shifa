// What a key press does in a perio exam: the number goes to the cursor, the cursor goes on.
import { useState } from 'react';
import {
  changed,
  type Exam,
  erase,
  type Field,
  keyOf,
  MAX_DEPTH,
  nextEmpty,
  path,
  put,
  type SiteKey,
  type SiteValue,
  sameSite,
  step,
} from './model.ts';
import { place, placesOf } from './words.ts';

type Cursor = SiteKey | 'end' | undefined;
/** What the last press did instead of writing the next number: 0 is no depth, a tooth was skipped,
 * or something to be said as it stands. */
export type Note = 'zero' | number | { said: string } | undefined;

/** What an undo took back, so that nobody has to look for it. */
export function undoneWords(back: Before, exam: Exam, whole: readonly SiteKey[]): string {
  if (back.skipped !== undefined) {
    const n = String(back.skipped);
    return whole.some((s) => s.n === back.skipped)
      ? `أُلغيت إعادة السن ${n}: هو متخطّى من جديد.`
      : `أُلغي تخطّي السن ${n}: عاد إلى الفحص بأرقامه.`;
  }
  const sites = changed(exam, back.exam);
  const [at] = sites;
  if (!at) return 'أُلغي آخر إدخال.';
  if (sites.length > 1) return `أُلغي آخر إدخال (${placesOf(sites.length)}).`;
  const [now, then] = [exam[keyOf(at)], back.exam[keyOf(at)]];
  const f = (['depth', 'margin'] as const).find((k) => now?.[k] !== then?.[k]);
  const name = f === 'depth' ? 'العمق' : 'الحافة';
  const what =
    f === undefined
      ? now?.bleeding
        ? 'النزف'
        : then?.bleeding
          ? 'حذف النزف'
          : 'عدم النزف'
      : now?.[f] === undefined
        ? `حذف ${name}، وعاد ${String(then?.[f])}`
        : `${name} ${String(now[f])}${then?.[f] === undefined ? '' : `، وعاد ${String(then[f])}`}`;
  const hidden = whole.some((s) => sameSite(s, at)) ? '' : ' هذا السن غير معروض في الفحص الآن.';
  return `أُلغي: ${place(at)}، ${what}.${hidden}`;
}
/** One press, as undo needs it: how things stood before, and the tooth it skipped or took back. */
export interface Before {
  exam: Exam;
  at: Cursor;
  last: SiteKey | undefined;
  skipped?: number;
  /** One number was being corrected. */
  once?: boolean;
  /** Where the entry had stopped. */
  stop?: SiteKey | undefined;
}

export function useEntry({
  exam,
  whole,
  past,
  onPast,
  onExam,
  onSkip,
}: {
  exam: Exam;
  /** Every site that is measured, in the order of the entry. */
  whole: readonly SiteKey[];
  past: readonly Before[];
  onPast: (next: readonly Before[]) => void;
  onExam: (next: Exam) => void;
  onSkip: (n: number) => void;
}) {
  const [field, setField] = useState<Field>('depth');
  const [cursor, setCursor] = useState<Cursor>(undefined);
  /** The site measured last, until another one is pressed: bleeding shows a moment after. */
  const [last, setLast] = useState<SiteKey | undefined>(undefined);
  const [tens, setTens] = useState(false);
  const [minus, setMinus] = useState(false);
  const [note, setNote] = useState<Note>(undefined);
  /** One number was pressed to be corrected: after it the entry goes back to where it stopped. */
  const [once, setOnce] = useState(false);
  /** The empty place the entry was called away from, to look at one that has its number. */
  const [stop, setStop] = useState<SiteKey | undefined>(undefined);

  const known = cursor && cursor !== 'end' && whole.some((s) => sameSite(s, cursor));
  const at = known
    ? cursor
    : cursor === 'end'
      ? undefined
      : nextEmpty(whole, exam, field, undefined);
  const measured = last && whole.some((s) => sameSite(s, last)) ? last : undefined;
  const bleedAt = measured ?? (at && exam[keyOf(at)]?.depth !== undefined ? at : undefined);
  const again = at !== undefined && exam[keyOf(at)]?.[field] !== undefined;
  /** Where the entry goes on after this place: where it stopped, or the next gap. */
  const onward = (now: Exam) =>
    stop && whole.some((s) => sameSite(s, stop)) && now[keyOf(stop)]?.[field] === undefined
      ? stop
      : nextEmpty(whole, now, field, at);
  /** While a number is being corrected: where the entry stopped. */
  const resume = again ? onward(exam) : undefined;

  /** 1 and then 0 is ten, as anyone types it. */
  const toTen =
    field === 'depth' && !tens && measured && exam[keyOf(measured)]?.depth === 1
      ? measured
      : undefined;
  const settle = () => {
    setTens(false);
    setMinus(false);
    setNote(undefined);
  };
  const change = (next: Exam) => {
    onPast([...past, { exam, at: at ?? 'end', last, once, stop }]);
    onExam(next);
  };
  const go = (to: SiteKey | undefined, single = false, what: Field = field) => {
    settle();
    setLast(undefined);
    setCursor(to);
    setOnce(single);
    const filled = to !== undefined && exam[keyOf(to)]?.[what] !== undefined;
    setStop(filled && what === field ? (again ? stop : at) : undefined);
  };

  return {
    at,
    /** The number just entered. */
    last: measured,
    bleedAt,
    field,
    tens,
    minus,
    resume,
    note,
    /** 0 can be pressed: a margin, a ten, or the 1 before it becomes 10. */
    zero: field === 'margin' || tens || toTen !== undefined,
    canUndo: past.length > 0,
    setTens,
    setMinus,
    go: (to: SiteKey | undefined) => {
      go(to);
    },
    chooseField: (next: Field) => {
      if (next === field) return;
      // The same side of the same tooth, when it has been measured; otherwise the first gap.
      const here = at ? whole.filter((s) => s.n === at.n && s.side === at.side) : [];
      const stay = here.some((s) => exam[keyOf(s)]?.depth !== undefined);
      const open = here.find((s) => exam[keyOf(s)]?.[next] === undefined);
      const due = whole.find((s) => {
        const v = exam[keyOf(s)];
        return v?.depth !== undefined && v[next] === undefined;
      });
      go(stay ? (open ?? here[0]) : due, false, next);
      setField(next);
    },
    /** One number of the table. */
    pick: (site: SiteKey, what: Field) => {
      go(site, true, what);
      setField(what);
    },
    move: (by: 1 | -1) => {
      const to = at ? step(whole, at, by) : whole.at(-1);
      if (to) go(to, true);
    },
    enter: (digit: number) => {
      if (digit === 0 && field === 'depth' && !tens) {
        settle();
        if (toTen) change(put(exam, toTen, { depth: 10 }));
        else setNote('zero');
        return;
      }
      if (!at) return;
      const amount = tens ? 10 + digit : field === 'margin' && minus ? -digit : digit;
      if (amount > MAX_DEPTH) return;
      const next = put(exam, at, { [field]: amount });
      change(next);
      settle();
      setLast(at);
      const was = exam[keyOf(at)]?.[field];
      if (was !== undefined && was !== amount) {
        const name = field === 'depth' ? 'العمق' : 'الحافة';
        setNote({
          said: `صُحّح: ${place(at)}، ${name}: كان ${String(was)} وصار ${String(amount)}.`,
        });
      }
      // Numbers are called in threes: a tooth measured again stays on its side to the end.
      const beside = again && !once ? step(whole, at, 1) : undefined;
      const stay = beside?.n === at.n && beside.side === at.side;
      if (!stay) {
        setOnce(false);
        setStop(undefined);
      }
      setCursor(stay ? beside : (onward(next) ?? 'end'));
    },
    /** Takes back the number under the cursor, or else the one before it. */
    back: () => {
      settle();
      const filled = (s: SiteKey | undefined) => s && exam[keyOf(s)]?.[field] !== undefined;
      const before = measured ?? (at ? step(whole, at, -1) : whole.at(-1));
      const target = filled(at) ? at : before;
      if (!target || !filled(target)) return;
      change(erase(exam, target, field));
      // The number typed in its place sends the entry back to where it was called away from.
      if (at && !again) setStop(at);
      setLast(undefined);
      setCursor(target);
    },
    bleed: (site: SiteKey | undefined = bleedAt) => {
      if (!site) return;
      const value: SiteValue = { bleeding: exam[keyOf(site)]?.bleeding !== true };
      change(put(exam, site, value));
    },
    /** Healthy gum stands at the enamel's edge: the rest in one press. */
    restIsZero: () => {
      const open = whole.filter((s) => {
        const v = exam[keyOf(s)];
        return v?.depth !== undefined && v.margin === undefined;
      });
      change(open.reduce((e, s) => put(e, s, { margin: 0 }), exam));
      go(undefined);
    },
    /** Every measured place nobody spoke of did not bleed. */
    restIsDry: () => {
      const open = whole.filter((s) => {
        const v = exam[keyOf(s)];
        return v?.depth !== undefined && v.bleeding === undefined;
      });
      change(open.reduce((e, s) => put(e, s, { bleeding: false }), exam));
      settle();
      setNote({ said: `سُجّل: لا نزف في بقية ما قيس (${placesOf(open.length)}).` });
    },
    skip: (n: number) => {
      const rest = whole.filter((s) => s.n !== n);
      const after = whole.slice(at ? whole.findIndex((s) => sameSite(s, at)) : 0);
      const first = after.find((s) => s.n !== n && exam[keyOf(s)]?.[field] === undefined);
      settle();
      setNote(n);
      setLast(undefined);
      setOnce(false);
      setStop(undefined);
      // A skip while a number was being corrected goes back too.
      const went = again && resume && resume.n !== n ? resume : undefined;
      setCursor(went ?? first ?? nextEmpty(rest, exam, field, undefined) ?? 'end');
      onPast([...past, { exam, at: at ?? 'end', last, once, stop, skipped: n }]);
      onSkip(n);
    },
    /** The tooth is measured after all: from its first place without a number. */
    takeBack: (n: number) => {
      const sites = path([n]);
      go(sites.find((s) => exam[keyOf(s)]?.[field] === undefined) ?? sites[0]);
      onPast([...past, { exam, at: at ?? 'end', last, once, stop, skipped: n }]);
      onSkip(n);
    },
    undo: () => {
      const back = past.at(-1);
      if (!back) return;
      settle();
      setNote({ said: undoneWords(back, exam, whole) });
      onPast(past.slice(0, -1));
      setLast(back.last);
      setCursor(back.at);
      setOnce(back.once === true);
      setStop(back.stop);
      if (back.skipped === undefined) onExam(back.exam);
      else onSkip(back.skipped);
    },
  };
}
