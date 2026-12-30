// «حسابات تحتاج مراجعة» (slice B-02-08; spec B-02b criterion 9): the treatments whose work and invoice do
// not agree, and the one way each of them ends. The page asks again each minute by itself; a support
// session never does. Ids only in keys and addresses.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ONCE } from '../../clinical/chart/data.ts';
import type { ClinicalResult } from '../../clinical/data.ts';
import { isSupport } from '../../guard.ts';
import { useWrite } from '../../patient-app/use-write.ts';
import { holds } from '../../patients/data.ts';
import { useShell } from '../../providers.tsx';
import type { SessionView } from '../../session.ts';
import { useWatched } from '../../watched.ts';
import { settleInvoices } from '../account-data.ts';
import { billingKey } from '../data.ts';

export type ReviewRow = Schemas['ReviewRow'];
export type ReviewDone = Schemas['ReviewDone'];
export type ReviewEnded = Schemas['ReviewEnded'];
type Reviews = Schemas['Reviews'];
/** How a row ends, without the command's id. */
export type Ending = Omit<Schemas['EndReviewRequest'], 'commandId'>;
export type NotEnded = Exclude<ClinicalResult<ReviewDone>, { kind: 'ok' }>;

/** Who charges; a support session looks. */
export const opensReviews = (session: SessionView | null | undefined): boolean =>
  holds(session ?? undefined, 'billing.charge') || isSupport(session ?? undefined);

const reviewsKey = (tenantId: string, branchId: string | null) =>
  [...billingKey(tenantId), 'reviews', branchId] as const;

/** `branchId` null: every branch the member works in. */
export function useReviews(tenantId: string, branchId: string | null, asksAgain: boolean) {
  const { shell } = useShell();
  return useWatched({
    queryKey: reviewsKey(tenantId, branchId),
    read: async ({ mark, signal }): Promise<Reviews> => {
      const { data } = await shell.api.GET('/billing/reviews', {
        params: { query: branchId === null ? {} : { branchId }, ...mark },
        signal,
      });
      if (!data) throw new Error('GET /billing/reviews failed');
      return data;
    },
    enabled: tenantId !== '',
    asksAgain,
  });
}

/** What the row's work may be charged as, counted on it by the server; read once for each question. */
export function usePrices(tenantId: string, rowId: string) {
  const { shell } = useShell();
  const { data, isError, refetch } = useQuery({
    queryKey: [...billingKey(tenantId), 'review-prices', rowId],
    queryFn: async (): Promise<Schemas['ReviewPrice'][]> => {
      const read = await shell.api.GET('/billing/reviews/{id}/prices', {
        params: { path: { id: rowId } },
      });
      if (!read.data) throw new Error('GET /billing/reviews/:id/prices failed');
      return read.data.items;
    },
    ...ONCE,
  });
  return { items: data, isLost: isError && data === undefined, again: () => void refetch() };
}

/** One row at a time: it leaves the list when the server said that it ended, by whomever. */
export function useEnding(tenantId: string, branchId: string | null) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const { send } = useWrite();
  const [busy, setBusy] = useState<string | null>(null);
  const queryKey = reviewsKey(tenantId, branchId);
  async function end(row: ReviewRow, how: Ending): Promise<ClinicalResult<ReviewDone>> {
    setBusy(row.id);
    // A list on its way may be of before this.
    await queryClient.cancelQueries({ queryKey });
    const result = await send(row.id, [row.id, how], (commandId) =>
      shell.api.POST('/billing/reviews/{id}/end', {
        params: { path: { id: row.id } },
        body: { commandId, ...how },
      }),
    );
    const isGone =
      result.kind === 'ok' ||
      (result.kind === 'refused' && (result.code === 'ended' || result.status === 404));
    if (isGone)
      queryClient.setQueryData<Reviews>(
        queryKey,
        (old) =>
          old && {
            rows: old.rows.filter((r) => r.id !== row.id),
            count: Math.max(0, old.count - 1),
          },
      );
    // The invoices, and this list with them: its rest moves up, and what came meanwhile is there.
    if (result.kind !== 'noAnswer') settleInvoices(queryClient, tenantId, []);
    setBusy(null);
    return result;
  }
  return { busy, end };
}
