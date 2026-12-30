// The list of «ردود جديدة من التطبيق» and «تمت متابعته» (slice B-02-05; spec B-02a criteria 20, 25). The
// page asks again each minute by itself, marked so that it keeps no session alive; a support session,
// whose every request is a line of the clinic's record, never does. Ids only in keys and addresses.
import type { Schemas } from '@shifa/api-client-ts';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { isSupport } from '../guard.ts';
import { useWrite } from '../patient-app/use-write.ts';
import { holds } from '../patients/data.ts';
import { useShell } from '../providers.tsx';
import type { SessionView } from '../session.ts';
import { useWatched } from '../watched.ts';

export type AppAnswer = Schemas['AppAnswerRow'];
type AppAnswers = Schemas['AppAnswers'];

/** Who records patients' answers; a support session looks. */
export const opensAnswers = (session: SessionView | undefined): boolean =>
  holds(session, 'dental.plans.accept') || isSupport(session);

const answersKey = (tenantId: string, branchId: string | null) =>
  ['clinic', tenantId, 'plan-answers', branchId] as const;

/** `branchId` null: every branch the member works in. */
export function useAnswers(tenantId: string, branchId: string | null, asksAgain: boolean) {
  const { shell } = useShell();
  return useWatched({
    queryKey: answersKey(tenantId, branchId),
    read: async ({ mark, signal }): Promise<AppAnswers> => {
      const { data } = await shell.api.GET('/billing/plan-answers', {
        params: { query: branchId === null ? {} : { branchId }, ...mark },
        signal,
      });
      if (!data) throw new Error('GET /billing/plan-answers failed');
      return data;
    },
    enabled: tenantId !== '',
    asksAgain,
  });
}

export type FollowedUp =
  | { readonly kind: 'done'; readonly answer: AppAnswer }
  | {
      readonly kind: 'first';
      readonly answer: AppAnswer;
      readonly at: string;
      readonly byName: string | null;
    }
  /** Not there any more: the member lost sight of the chart, or the plan of its branch. */
  | { readonly kind: 'gone' | 'forbidden' | 'lost'; readonly answer: AppAnswer };

/** «تمت متابعته», one at a time: a row leaves when the server said so. */
export function useFollowUp(tenantId: string, branchId: string | null) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const { send } = useWrite();
  const [busy, setBusy] = useState<string | null>(null);
  const [said, say] = useState<FollowedUp | null>(null);
  const queryKey = answersKey(tenantId, branchId);
  async function followUp(answer: AppAnswer): Promise<void> {
    if (busy !== null) return;
    setBusy(answer.id);
    // A list on its way may be of before this answer.
    await queryClient.cancelQueries({ queryKey });
    const result = await send(answer.id, answer.id, (commandId) =>
      shell.api.POST('/billing/plan-answers/{id}/handled', {
        params: { path: { id: answer.id } },
        body: { commandId },
      }),
    );
    if (result.kind === 'ok') {
      say({ kind: 'done', answer });
      queryClient.setQueryData<AppAnswers>(
        queryKey,
        (old) =>
          old && {
            rows: old.rows.filter((r) => r.id !== answer.id),
            count: Math.max(0, old.count - 1),
          },
      );
    } else if (result.kind === 'noAnswer') {
      say({ kind: 'lost', answer });
    } else {
      const by = result.error.answerHandled;
      if (by) say({ kind: 'first', answer, ...by });
      else say({ kind: result.status === 403 ? 'forbidden' : 'gone', answer });
    }
    setBusy(null);
    // The rest of a long list moves up, and what came meanwhile is there.
    if (result.kind !== 'noAnswer') await queryClient.invalidateQueries({ queryKey });
  }
  return { busy, said, followUp };
}
