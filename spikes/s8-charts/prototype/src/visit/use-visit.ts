// The state of the mouth in one visit: its records, its steps back, and who is writing.
import { useState } from 'react';
import { type AnyItem, CHILD_FAVOURITES, FAVOURITES } from './catalogue.ts';
import { type Fact, type Mouth, TODAY } from './mouth.ts';
import { follow, signWords } from './past.ts';

export type Whose = 'adult' | 'child';
export function useVisit(
  start: Mouth,
  {
    me,
    readOnly,
    flat,
    listLive,
    thins,
    onStep,
  }: {
    me: string;
    readOnly: boolean;
    flat: boolean;
    listLive: boolean;
    thins: string | undefined;
    onStep: () => void;
  },
) {
  const [steps, setSteps] = useState<readonly Mouth[]>([start]);
  const [many, setMany] = useState<readonly number[] | undefined>(undefined);
  /** A milk tooth has a list of its own. */
  const [favourites, setFavourites] = useState<Readonly<Record<Whose, readonly AnyItem[]>>>({
    adult: FAVOURITES,
    child: CHILD_FAVOURITES,
  });
  /** Words begun and not saved, each under its own tooth: they never move to another. */
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({});
  const mouth = steps.at(-1) ?? start;
  const fact = (): Fact => ({ by: me, date: TODAY, now: true });
  return {
    mouth,
    me,
    readOnly,
    flat,
    listLive,
    /** A medicine against clotting, said again before a tooth is pulled. */
    thins,
    fact,
    /** `off`: something was taken off, so nothing of it stays in the history. */
    save: (next: Mouth, off = false) => {
      if (next === mouth) return;
      setSteps([...steps, follow(mouth, signWords(mouth, next, me), off)]);
      onStep();
    },
    drafts,
    draft: (key: string, text: string | undefined) => {
      setDrafts((old) => {
        const rest = Object.entries(old).filter(([k]) => k !== key);
        return Object.fromEntries(text === undefined ? rest : [...rest, [key, text]]);
      });
    },
    canUndo: steps.length > 1,
    undo: () => {
      if (steps.length > 1) setSteps(steps.slice(0, -1));
    },
    many,
    startMany: (n: number | undefined) => {
      setMany(n === undefined ? [] : [n]);
    },
    endMany: () => {
      setMany(undefined);
    },
    toggleMany: (n: number) => {
      if (many) setMany(many.includes(n) ? many.filter((x) => x !== n) : [...many, n]);
    },
    favourites,
    toggleFavourite: (whose: Whose, item: AnyItem) => {
      const mine = favourites[whose];
      setFavourites({
        ...favourites,
        [whose]: mine.includes(item) ? mine.filter((x) => x !== item) : [...mine, item],
      });
    },
  };
}
export type VisitState = ReturnType<typeof useVisit>;
