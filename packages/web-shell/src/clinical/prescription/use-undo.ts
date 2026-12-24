// What the doctor changes in the draft, and the last change that can be taken back (slice A-08-06):
// a line deleted, lines copied, the visit's advice. The way back holds until the next change, or
// until a version saved elsewhere is taken: going back past it would erase what it brought.
import { useState } from 'react';
import type { DraftSaver, DraftView } from './draft-saver.ts';
import type { DraftContent } from './model.ts';

export interface Undo {
  /** What was done. */
  words: string;
  /** Null when nothing changed: only told. */
  back: (() => void) | null;
}

export type Change = (
  /** Null: nothing changes, `words` only says why. */
  next: ((content: DraftContent) => DraftContent) | null,
  options?: { now?: boolean; templateId?: string },
  words?: string,
) => void;

export function useUndo(
  saver: DraftSaver,
  { taken }: Pick<DraftView, 'taken'>,
): {
  change: Change;
  undo: Undo | null;
  close: () => void;
} {
  const [held, setHeld] = useState<(Undo & { taken: number }) | null>(null);
  const change: Change = (next, options = {}, words) => {
    const { lines, advice, taken: now } = saver.view();
    if (next === null) {
      setHeld(words === undefined ? null : { words, back: null, taken: now });
      return;
    }
    saver.change(next, options);
    setHeld(
      words === undefined
        ? null
        : {
            words,
            taken: now,
            back: () => {
              if (saver.view().taken === now)
                saver.change(() => ({ lines, advice }), { now: true });
              setHeld(null);
            },
          },
    );
  };
  return {
    change,
    undo: held?.taken === taken ? held : null,
    close: () => {
      setHeld(null);
    },
  };
}
