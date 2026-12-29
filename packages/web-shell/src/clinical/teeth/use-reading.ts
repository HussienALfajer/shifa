// What of the mouth is shown, and what of it is open (slice B-01-07; spec B-01b criteria 1–4, 7): a
// filter, an old day, the history of a tooth, a photo to add, the paper, the explanation. Nothing
// here writes on the teeth: an old day is the same mouth as it was then, only to be read, while the
// bar, the note and signing go on with the mouth of today.
import {
  type Listener,
  type Mouth,
  mouthOn,
  type Shown,
  shownOf,
  standing,
  type Told,
} from '@shifa/dental-chart';
import { useMemo, useState } from 'react';
import type { TeethPage } from './use-teeth.ts';

export type Reads =
  | { readonly kind: 'day' | 'print' | 'told' }
  | { readonly kind: 'history'; readonly tooth: number }
  /** `tooth`: what it is taken for, as was chosen on the mouth. */
  | { readonly kind: 'photo'; readonly tooth: number | null };

export interface Telling {
  /** The mouth that is told: it stays the same while the patient looks at it. */
  readonly mouth: Mouth;
  readonly list: readonly Told[];
  /** The tooth it opens on. */
  readonly first: Told | null;
}

/** The age on that day. The birthday is not known here, so a year is told by the day of the read. */
export function ageAt(age: number | null, today: string, day: string): number | null {
  if (age === null) return null;
  const years = Number(today.slice(0, 4)) - Number(day.slice(0, 4));
  const isFull = today.slice(5) >= day.slice(5);
  return Math.max(0, age - (isFull ? years : years - 1));
}

/** Who is told: a child is told of to whoever came with them, as in what the patient is sent. */
export const listenerOf = (age: number | null, sex: 'male' | 'female'): Listener =>
  age === null || age >= 18 ? 'self' : sex === 'male' ? 'son' : 'daughter';

const idsOf = (mouth: Mouth | null) =>
  new Set(mouth === null ? [] : standing(mouth.records).map((r) => r.id));

export function useReading(live: TeethPage) {
  const [picked, setDay] = useState<string | null>(null);
  const [shown, setShown] = useState<Shown>('all');
  const [open, setOpen] = useState<Reads | null>(null);
  const [telling, setTelling] = useState<Telling | null>(null);
  const { mouth, read } = live.view;
  const today = read?.today ?? null;
  const day = picked !== null && today !== null && picked < today ? picked : null;
  // What was just recorded is never hidden by a filter chosen before it.
  const [known, setKnown] = useState(mouth);
  if (known !== mouth) {
    setKnown(mouth);
    const before = idsOf(known);
    if (known !== null && mouth !== null && shown !== 'all') {
      const visible = new Set(shownOf(mouth.records, shown).map((r) => r.id));
      const isHidden = standing(mouth.records).some((r) => !before.has(r.id) && !visible.has(r.id));
      if (isHidden) setShown('all');
    }
  }
  const page = useMemo<TeethPage>(() => {
    if (day === null || mouth === null || read === null) return live;
    const then = mouthOn(mouth, day, ageAt(read.ageYears, read.today, day));
    return { ...live, view: { ...live.view, mouth: then } };
  }, [live, mouth, read, day]);
  return { live, page, day, goTo: setDay, shown, setShown, open, setOpen, telling, setTelling };
}
export type Reading = ReturnType<typeof useReading>;
