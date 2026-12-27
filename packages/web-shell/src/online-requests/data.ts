// The reads and commands of «طلبات الحجز» and of a chart an online booking made (slice A-11a-05; the
// screen contract's rows of `A11Requests` and `A11Marks`). Keys and URLs carry ids only; names and
// phones live in the answers. Comparing two charts is logged as both opened, so it is read once an
// opening and never kept.
import type { Schemas } from '@shifa/api-client-ts';
import { useInfiniteQuery, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { appointmentsKey } from '../appointments/data.ts';
import { BACKGROUND } from '../background.ts';
import { isSupport } from '../guard.ts';
import { QUIET } from '../messaging/data.ts';
import { holds, patientsKey } from '../patients/data.ts';
import { useShell } from '../providers.tsx';
import { queueKey } from '../queue/data.ts';
import type { SessionView } from '../session.ts';

export type OnlineRequest = Schemas['OnlineRequest'];
export type OnlineRequestList = Schemas['OnlineRequestList'];
export type DeclineReason = Schemas['DeclineReason'];
export type SimilarCharts = Schemas['SimilarCharts'];
export type ComparedChart = Schemas['ComparedChart'];
export type SimilarChart = Schemas['SimilarChart'];
export type RequestHandled = Schemas['RequestHandled'];

export const requestsKey = (tenantId: string) => ['clinic', tenantId, 'online-requests'] as const;

/** The list and the count, never an open comparison: each read of that one is logged. */
export const requestLists = (tenantId: string) => [
  [...requestsKey(tenantId), 'list'],
  [...requestsKey(tenantId), 'count'],
];

/** Who answers requests; a support session looks and answers none. */
export const decidesRequests = (session: SessionView | undefined): boolean =>
  holds(session, 'booking.requests.decide') && !isSupport(session);

const FIRST = null as string | null;

export function useRequests(tenantId: string, branchId: string | null) {
  const { shell } = useShell();
  return useInfiniteQuery({
    queryKey: [...requestsKey(tenantId), 'list', branchId],
    queryFn: async ({ pageParam }): Promise<OnlineRequestList> => {
      const cursor = pageParam === null ? {} : { cursor: pageParam };
      const { data } = await shell.api.GET('/booking/requests', {
        params: { query: { branchId: branchId ?? '', ...cursor } },
      });
      if (!data) throw new Error('GET /booking/requests failed');
      return data;
    },
    initialPageParam: FIRST,
    getNextPageParam: (last) => last.nextCursor,
    enabled: branchId !== null && tenantId !== '',
    ...QUIET,
  });
}

/** How many wait in these branches, and whether the menu shows the page at all: one of them takes requests. */
export function useRequestCounts(
  tenantId: string,
  branchIds: readonly string[],
  enabled: boolean,
): { count: number; show: boolean } {
  const { shell } = useShell();
  return useQueries({
    queries: branchIds.map((branchId) => ({
      queryKey: [...requestsKey(tenantId), 'count', branchId],
      queryFn: async () => {
        const { data } = await shell.api.GET('/booking/requests/count', {
          params: { query: { branchId }, header: BACKGROUND },
        });
        if (!data) throw new Error('GET /booking/requests/count failed');
        return data;
      },
      enabled: enabled && tenantId !== '',
      ...QUIET,
      // The frame is drawn again on every page.
      staleTime: 10_000,
    })),
    combine: (reads) => ({
      count: reads.reduce((n, read) => n + (read.data?.count ?? 0), 0),
      show: reads.some((read) => read.data?.show === true),
    }),
  });
}

/** Null: joined, or said to be two people, since. */
export function useSimilar(tenantId: string, patientId: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...requestsKey(tenantId), 'similar', patientId],
    queryFn: async (): Promise<SimilarCharts | null> => {
      const { data, response } = await shell.api.GET(
        '/booking/online-patients/{patientId}/similar',
        { params: { path: { patientId } } },
      );
      if (response.status === 404) return null;
      if (!data) throw new Error('GET similar failed');
      return data;
    },
    ...QUIET,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
  });
}

/** What an answer, a join or «شخصان مختلفان» makes old: never a chart itself, whose read is logged. */
export function useReread(tenantId: string): () => Promise<void> {
  const queryClient = useQueryClient();
  return async () => {
    const old = [...requestLists(tenantId), appointmentsKey(tenantId), queueKey(tenantId)];
    await Promise.all(old.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    await queryClient.invalidateQueries({ queryKey: [...patientsKey(tenantId), 'count'] });
  };
}
