// The state of the mouth in one visit: its records, its steps back, and who is writing.
import { useState } from 'react';
import { type AnyItem, FAVOURITES } from './catalogue.ts';
import { type Fact, type Mouth, TODAY } from './mouth.ts';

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
  const [favourites, setFavourites] = useState<readonly AnyItem[]>(FAVOURITES);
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
    save: (next: Mouth) => {
      if (next === mouth) return;
      setSteps([...steps, next]);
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
    toggleFavourite: (item: AnyItem) => {
      setFavourites(
        favourites.includes(item) ? favourites.filter((x) => x !== item) : [...favourites, item],
      );
    },
  };
}
export type VisitState = ReturnType<typeof useVisit>;
