// Admin web's reads and decisions about doctors and branch places (slice A-11a-03; the screen
// contract's rows of `A11VerifyQueue` and `A11VerifyOne`). Keyed under `['platform', …]`; a request
// is read once an opening, since every read is written in the platform's log. A name is searched in a
// body, never in an address. The first decision counts: a second one learns who decided and when.
import type { Schemas } from '@shifa/api-client-ts';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { type ClinicalResult, clinicalResult } from '../../clinical/data.ts';
import { useShell } from '../../providers.tsx';
import { FRESH, useCommandId } from '../../public-page/data.ts';

export type Queue = Schemas['VerificationQueue'];
export type QueueItem = Schemas['VerificationItem'];
export type QueueList = Schemas['VerificationListKey'];
export type Review = Schemas['VerificationReview'];
export type ReviewPaper = Schemas['ReviewPaper'];
export type PlaceReview = Schemas['PlaceReview'];

export const QUEUE_LISTS: readonly QueueList[] = ['waiting', 'places', 'licences', 'all'];

/** Two letters at least, as the API asks. */
export const isSearch = (term: string) => Array.from(term.trim()).length >= 2;

export function useQueue(list: QueueList, term: string) {
  const { shell } = useShell();
  const name = list === 'all' && isSearch(term) ? term.trim() : '';
  return useInfiniteQuery({
    queryKey: ['platform', 'verifications', list, name],
    queryFn: async ({ pageParam }): Promise<Queue> => {
      const { data } =
        name === ''
          ? await shell.api.GET('/platform/verifications', {
              params: { query: { list, ...(pageParam === null ? {} : { cursor: pageParam }) } },
            })
          : await shell.api.POST('/platform/verifications/search', { body: { name } });
      if (!data) throw new Error('GET /platform/verifications failed');
      return data;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next,
    ...FRESH,
  });
}

/** Null: nothing was ever sent under this id. */
async function found<T>(
  ask: Promise<{ data?: T | undefined; response: Response }>,
  what: string,
): Promise<T | null> {
  const { data, response } = await ask;
  if (data) return data;
  if (response.status === 404 || response.status === 400) return null;
  throw new Error(`${what} failed`);
}

export const reviewKey = (id: string) => ['platform', 'verification', id] as const;
export const placeKey = (id: string) => ['platform', 'place', id] as const;

export function useReview(id: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: reviewKey(id),
    queryFn: () =>
      found<Review>(
        shell.api.GET('/platform/verifications/{id}', { params: { path: { id } } }),
        'GET /platform/verifications/:id',
      ),
    ...FRESH,
  });
}

export function usePlaceReview(id: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: placeKey(id),
    queryFn: () =>
      found<PlaceReview>(
        shell.api.GET('/platform/places/{id}', { params: { path: { id } } }),
        'GET /platform/places/:id',
      ),
    ...FRESH,
  });
}

/** Why a decision was not taken: another came first, the page is old, no answer, or a refusal. */
export type Undecided =
  | { why: 'decided'; at: string | null; byName: string | null }
  | { why: 'stale' }
  | { why: 'lost' }
  | { why: 'refused' };

export function undecidedOf(result: Exclude<ClinicalResult<unknown>, { kind: 'ok' }>): Undecided {
  if (result.kind === 'noAnswer') return { why: 'lost' };
  if (result.code === 'already_decided')
    return {
      why: 'decided',
      at: result.error.decided?.at ?? null,
      byName: result.error.decided?.byName ?? null,
    };
  return { why: result.code === 'stale' ? 'stale' : 'refused' };
}

interface Answer<T> {
  data?: T | undefined;
  error?: unknown;
  response: Response;
}

/** One decision at a time; the answer is what the page shows next, a refusal reads it again. */
export function useDecision<T>(key: readonly unknown[]) {
  const queryClient = useQueryClient();
  const command = useCommandId();
  const [busy, setBusy] = useState(false);
  const [undecided, setUndecided] = useState<Undecided | null>(null);
  async function decide(
    what: unknown,
    ask: (commandId: string) => Promise<Answer<T>>,
  ): Promise<ClinicalResult<T>> {
    setBusy(true);
    setUndecided(null);
    const id = command.of(what);
    const result = await clinicalResult(() => ask(id));
    if (result.kind !== 'noAnswer') command.settled();
    if (result.kind === 'ok') queryClient.setQueryData(key, result.value);
    else {
      setUndecided(undecidedOf(result));
      if (result.kind === 'refused')
        await queryClient.invalidateQueries({ queryKey: key, exact: true });
    }
    setBusy(false);
    return result;
  }
  return {
    busy,
    undecided,
    clear: () => {
      setUndecided(null);
    },
    decide,
  };
}
export type Decision<T> = ReturnType<typeof useDecision<T>>;
