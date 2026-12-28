// What a key press does in a perio exam: the number goes to the cursor, the cursor goes on.
import { useState } from 'react';
import {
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

type Cursor = SiteKey | 'end' | undefined;
/** One press, as undo needs it: how things stood before, and the tooth it skipped or took back. */
export interface Before {
  exam: Exam;
  at: Cursor;
  last: SiteKey | undefined;
  skipped?: number;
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
  /** What the last press did instead of writing a number: 0 is no depth, or a tooth was skipped. */
  const [note, setNote] = useState<'zero' | number | undefined>(undefined);

  const known = cursor && cursor !== 'end' && whole.some((s) => sameSite(s, cursor));
  const at = known
    ? cursor
    : cursor === 'end'
      ? undefined
      : nextEmpty(whole, exam, field, undefined);
  const measured = last && whole.some((s) => sameSite(s, last)) ? last : undefined;
  const bleedAt = measured ?? (at && exam[keyOf(at)]?.depth !== undefined ? at : undefined);
  const again = at !== undefined && exam[keyOf(at)]?.[field] !== undefined;
  /** While a number is being corrected: where the entry stopped. */
  const resume = again ? nextEmpty(whole, exam, field, at) : undefined;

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
    onPast([...past, { exam, at: at ?? 'end', last }]);
    onExam(next);
  };
  const go = (to: SiteKey | undefined) => {
    settle();
    setLast(undefined);
    setCursor(to);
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
    go,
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
      go(stay ? (open ?? here[0]) : due);
      setField(next);
    },
    pick: (site: SiteKey, what: Field) => {
      go(site);
      setField(what);
    },
    move: (by: 1 | -1) => {
      const to = at ? step(whole, at, by) : whole.at(-1);
      if (to) go(to);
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
      // Numbers are called in threes: a second measuring stays on the tooth's side to its end.
      const beside = again ? step(whole, at, 1) : undefined;
      const stay = beside?.n === at.n && beside.side === at.side;
      setCursor(stay ? beside : (nextEmpty(whole, next, field, at) ?? 'end'));
    },
    /** Takes back the number under the cursor, or else the one before it. */
    back: () => {
      settle();
      const filled = (s: SiteKey | undefined) => s && exam[keyOf(s)]?.[field] !== undefined;
      const before = measured ?? (at ? step(whole, at, -1) : whole.at(-1));
      const target = filled(at) ? at : before;
      if (!target || !filled(target)) return;
      change(erase(exam, target, field));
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
    skip: (n: number) => {
      const rest = whole.filter((s) => s.n !== n);
      const after = whole.slice(at ? whole.findIndex((s) => sameSite(s, at)) : 0);
      const first = after.find((s) => s.n !== n && exam[keyOf(s)]?.[field] === undefined);
      settle();
      setNote(n);
      setLast(undefined);
      setCursor(first ?? nextEmpty(rest, exam, field, undefined) ?? 'end');
      onPast([...past, { exam, at: at ?? 'end', last, skipped: n }]);
      onSkip(n);
    },
    /** The tooth is measured after all: from its first place without a number. */
    takeBack: (n: number) => {
      const sites = path([n]);
      go(sites.find((s) => exam[keyOf(s)]?.[field] === undefined) ?? sites[0]);
      onPast([...past, { exam, at: at ?? 'end', last, skipped: n }]);
      onSkip(n);
    },
    undo: () => {
      const back = past.at(-1);
      if (!back) return;
      settle();
      onPast(past.slice(0, -1));
      setLast(back.last);
      setCursor(back.at);
      if (back.skipped === undefined) onExam(back.exam);
      else onSkip(back.skipped);
    },
  };
}
