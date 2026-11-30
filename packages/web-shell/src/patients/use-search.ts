// The search box's request (slice A-03-09; contract row "Results"): `POST /patients/search` with
// the term in the body only, a moment after the typing stops (or at once on Enter); a term that is
// too short is never sent (criterion 21). Answers are held in this hook's state, never in the
// query cache or a URL; an answer to an older term is dropped.
import { useCallback, useEffect, useRef, useState } from 'react';
import { errorFacts } from '../client.ts';
import { useShell } from '../providers.tsx';
import type { SearchResults } from './data.ts';
import { termProblem } from './format.ts';

export type SearchState =
  | { kind: 'idle' }
  | { kind: 'short' }
  | { kind: 'loading' }
  | { kind: 'done'; answer: SearchResults; term: string }
  | { kind: 'rate' }
  | { kind: 'error' };

export const SEARCH_PAUSE_MS = 300;

/**
 * `mergeFrom`: the merge picker's search (A-03-10, contract row "Pick the other chart"): this chart
 * left out, merged charts never returned, archived ones only on an exact file number.
 */
export function useSearch(term: string, includeArchived: boolean, mergeFrom?: string) {
  const { shell } = useShell();
  const [state, setState] = useState<SearchState>({ kind: 'idle' });
  const asked = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const run = useCallback(
    async (typed: string, archived: boolean) => {
      const problem = termProblem(typed);
      if (problem !== null) {
        asked.current += 1;
        setState({ kind: problem === 'empty' ? 'idle' : 'short' });
        return;
      }
      const ticket = ++asked.current;
      setState({ kind: 'loading' });
      const trimmed = typed.trim();
      try {
        const { data, error, response } = await shell.api.POST('/patients/search', {
          body:
            mergeFrom === undefined
              ? { term: trimmed, includeArchived: archived }
              : { term: trimmed, excludeId: mergeFrom, forMerge: true },
        });
        if (ticket !== asked.current) return;
        if (data) setState({ kind: 'done', answer: data, term: trimmed });
        else if (response.status === 429 || errorFacts(error).code === 'rate_limited') {
          setState({ kind: 'rate' });
        } else if (response.status === 400) setState({ kind: 'short' });
        else setState({ kind: 'error' });
      } catch {
        if (ticket === asked.current) setState({ kind: 'error' });
      }
    },
    [shell, mergeFrom],
  );

  useEffect(() => {
    const problem = termProblem(term);
    if (problem !== null) {
      asked.current += 1;
      setState({ kind: problem === 'empty' ? 'idle' : 'short' });
      return undefined;
    }
    timer.current = setTimeout(() => {
      void run(term, includeArchived);
    }, SEARCH_PAUSE_MS);
    return () => {
      clearTimeout(timer.current);
    };
  }, [term, includeArchived, run]);

  /** Enter or «إعادة المحاولة»: at once, and the pending one dropped. */
  const now = useCallback(() => {
    clearTimeout(timer.current);
    void run(term, includeArchived);
  }, [run, term, includeArchived]);

  return { state, now };
}
