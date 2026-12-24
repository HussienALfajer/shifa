// What the doctor changes in the draft, and the last change that can be taken back (slice A-08-06):
// a line deleted, lines copied, the visit's advice. The way back holds until the next change.
import { useState } from 'react';
import type { DraftSaver } from './draft-saver.ts';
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

export function useUndo(saver: DraftSaver): {
  change: Change;
  undo: Undo | null;
  close: () => void;
} {
  const [undo, setUndo] = useState<Undo | null>(null);
  const change: Change = (next, options = {}, words) => {
    if (next === null) {
      setUndo(words === undefined ? null : { words, back: null });
      return;
    }
    const { lines, advice } = saver.view();
    saver.change(next, options);
    setUndo(
      words === undefined
        ? null
        : {
            words,
            back: () => {
              saver.change(() => ({ lines, advice }), { now: true });
              setUndo(null);
            },
          },
    );
  };
  return {
    change,
    undo,
    close: () => {
      setUndo(null);
    },
  };
}
