// What «تراجع» takes back: one press, or one word however many letters it took.
import { useState } from 'react';

export interface Steps<T> {
  now: T;
  put: (next: T, typing?: string) => void;
  undo: (() => void) | undefined;
  /** What the last step was called. */
  top: string | undefined;
  /** Leaving a page: what was done there is settled, but for the one step named here. */
  settle: (but: string) => void;
}
export function useSteps<T>(first: T): Steps<T> {
  const [now, setNow] = useState(first);
  const [past, setPast] = useState<readonly { was: T; name?: string }[]>([]);
  const last = past.at(-1);
  return {
    now,
    put: (next, typing) => {
      setPast((p) =>
        typing !== undefined && p.at(-1)?.name === typing
          ? p
          : [...p, { was: now, ...(typing ? { name: typing } : {}) }],
      );
      setNow(next);
    },
    undo: last
      ? () => {
          setNow(last.was);
          setPast(past.slice(0, -1));
        }
      : undefined,
    top: last?.name,
    // Called in the same press as `put`: it reads what that press has just left.
    settle: (but) => {
      setPast((p) => p.filter((x, i) => i === p.length - 1 && x.name === but));
    },
  };
}
