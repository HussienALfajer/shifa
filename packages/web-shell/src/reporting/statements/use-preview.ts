// A payment worked out by the server while it is written (slice A-12-06; screen contract A-12, "Pay,
// preview"; spec A-12 criteria 20, 48): its rate, what the cash unit makes of it and whether it
// closes the statement. The screen computes nothing: until the answer to what is typed now has come,
// there is nothing to pay.
import { useEffect, useRef, useState } from 'react';
import type { BillingFailure } from '../../billing/errors.ts';
import { useShell } from '../../providers.tsx';
import { type PayoutAsk, type PayoutPreview, type Statement, statementWrites } from './data.ts';

/** A pause in typing before the server is asked. */
export const PREVIEW_WAIT_MS = 350;

export interface Previewed {
  /** The answer to what is asked now. */
  preview: PayoutPreview | null;
  failure: BillingFailure | null;
  /** Asks again, for the same words. */
  again: () => void;
}

export function usePreview(statement: Statement, ask: PayoutAsk | null): Previewed {
  const { shell } = useShell();
  const [round, setRound] = useState(0);
  const words = ask === null ? null : JSON.stringify([ask, statement.version, round]);
  const [answer, setAnswer] = useState<{
    words: string;
    preview: PayoutPreview | null;
    failure: BillingFailure | null;
  } | null>(null);
  const now = useRef({ statement, ask });
  now.current = { statement, ask };
  const first = useRef(true);
  useEffect(() => {
    if (words === null) return undefined;
    let left = false;
    const timer = setTimeout(
      () => {
        const { statement: s, ask: body } = now.current;
        if (body === null) return;
        void statementWrites(shell.api)
          .preview(s, body)
          .then((got) => {
            // Another amount was typed meanwhile: its own answer is on the way.
            if (left) return;
            setAnswer(
              got.ok
                ? { words, preview: got.data, failure: null }
                : { words, preview: null, failure: got.failure },
            );
          });
      },
      first.current ? 0 : PREVIEW_WAIT_MS,
    );
    first.current = false;
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [words, shell.api]);
  const current = answer !== null && answer.words === words ? answer : null;
  return {
    preview: current?.preview ?? null,
    failure: current?.failure ?? null,
    again: () => {
      setRound((n) => n + 1);
    },
  };
}
