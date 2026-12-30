// A patient's plans as reception reads them (slice B-02-05; spec B-02a criterion 22): the offers with their
// prices and answers, in the server's reduced shape. Each read is audited, so it is read once per opening
// and after what changed it; one write, the patient's answer. Ids only in keys.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useWrite } from '../../patient-app/use-write.ts';
import { useShell } from '../../providers.tsx';
import { ONCE, RecordDenied, recordRead } from '../chart/data.ts';
import { listed } from '../teeth/text.ts';
import type { PlanWords } from './place.ts';
import { refusedSaid, type Said } from './said.tsx';
import type { AnswerPage, PlanWrite } from './use-plans.ts';

type DeskPlans = Schemas['DeskPlans'];

export function useDeskPlans(
  { tenantId, patientId }: { tenantId: string; patientId: string },
  { text, at }: PlanWords,
  /** The plan an address names. */
  asked: string | null,
) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const queryKey = ['clinic', tenantId, 'desk-plans', patientId] as const;
  const { data, error, isError, isFetching, refetch } = useQuery({
    queryKey,
    queryFn: () =>
      recordRead(() =>
        shell.api.GET('/billing/patients/{id}/plans', { params: { path: { id: patientId } } }),
      ),
    enabled: tenantId !== '',
    ...ONCE,
  });
  const writing = useWrite();
  const [chosen, setChosen] = useState(asked);
  const [problem, setProblem] = useState<Said | null>(null);
  const plans = data?.plans ?? [];

  const reread = async () => {
    const { isError: isLost } = await refetch();
    return !isLost;
  };
  const named = (ids: readonly string[]) =>
    listed(
      plans.flatMap((p) =>
        p.items.filter((i) => ids.includes(i.id)).map((i) => `${i.name} ${at(i)}`),
      ),
    );
  async function write({ name, what, ask, ends }: PlanWrite): ReturnType<AnswerPage['write']> {
    setProblem(null);
    const result = await writing.send(name, what, (commandId) => ask(shell.api, commandId));
    if (result.kind === 'ok') {
      const desk = 'desk' in result.value ? result.value.desk : null;
      // Who may read the whole of it by now is answered with that, and this view is not of them.
      if (desk === null) await reread();
      else
        queryClient.setQueryData<DeskPlans>(
          queryKey,
          (old) => old && { ...old, plans: old.plans.map((p) => (p.id === desk.id ? desk : p)) },
        );
      return { kind: 'ok' };
    }
    const refused = result.kind === 'refused' ? result : null;
    const over = refused && (ends?.(refused) ?? null);
    if (over !== null) {
      setProblem({ tone: 'warning', words: over });
      await reread();
      return { kind: 'told' };
    }
    return { kind: 'said', said: refusedSaid(text, result, named), refused };
  }

  return {
    data,
    plans,
    plan: plans.find((p) => p.id === chosen) ?? plans[0] ?? null,
    state:
      error instanceof RecordDenied
        ? ('denied' as const)
        : data !== undefined
          ? ('ready' as const)
          : isError && !isFetching
            ? ('failed' as const)
            : ('loading' as const),
    problem,
    busy: writing.busy ?? (isFetching ? 'read' : null),
    choose: (id: string) => {
      setChosen(id);
      setProblem(null);
    },
    reread,
    write,
  };
}
