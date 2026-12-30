// The open «الخطط» (slice B-02-03; the B-02 screen contract's «The plan» rows): which plan is in front,
// whether it is being changed, and one write at a time, each told apart by what it wanted: a plan that
// another device changed is never written over, and what was not kept is named, to be made again.
import type { Schemas } from '@shifa/api-client-ts';
import { useToast } from '@shifa/ui';
import { useRef, useState } from 'react';
import { useWrite } from '../../patient-app/use-write.ts';
import { useShell } from '../../providers.tsx';
import { RecordDenied } from '../chart/data.ts';
import type { ClinicalResult } from '../data.ts';
import { listed } from '../teeth/text.ts';
import {
  type PatientPlans,
  type PlansOf,
  pricedIn,
  treatmentsIn,
  usePlansRead,
  usePutPlan,
} from './data.ts';
import { type Edit, editOf, type Plan } from './draft.ts';
import type { PlanWords } from './place.ts';
import { refusedSaid, type Said } from './said.tsx';

type Api = ReturnType<typeof useShell>['shell']['api'];
type Refused = Extract<ClinicalResult<unknown>, { kind: 'refused' }>;
interface Answer<T> {
  data?: T | undefined;
  error?: unknown;
  response: Response;
}
/** The plan as it is now, the answer to it, or what became of it in the patient's app. */
type Written = Plan | Schemas['PlanAnswered'] | Schemas['PlanRelease'];

type NotKept =
  /** The page says it, over the plan as it is now. */
  | { readonly kind: 'told' }
  | { readonly kind: 'said'; readonly said: Said; readonly refused: Refused | null };
export type End = { readonly kind: 'ok'; readonly plan: Plan } | NotKept;
/** What a question needs of the plans it stands over, the dentist's and reception's alike. */
export interface AnswerPage {
  /** Which write is on its way; null: none. */
  readonly busy: string | null;
  readonly write: (of: PlanWrite) => Promise<{ readonly kind: 'ok' } | NotKept>;
}

export interface PlanWrite {
  /** Which button waits. */
  readonly name: string;
  /** Null: of a plan that is made. */
  readonly planId: string | null;
  /** What it wants, as it is named when it is not kept («إخراج معالجة لبّية 46»). */
  readonly did: string;
  readonly what: unknown;
  readonly ask: (api: Api, commandId: string) => Promise<Answer<Written>>;
  /** A refusal after which the question makes no sense: said by the page, the plan read again. */
  readonly ends?: (refused: Refused) => string | null;
  /** A refusal the question itself deals with, `stale` too. */
  readonly own?: (refused: Refused) => boolean;
}

export type PlansPage = ReturnType<typeof usePlans>;

export function usePlans(
  of: PlansOf,
  opened: boolean,
  { text, at }: PlanWords,
  /** The plan an address names; the first one while it is not among them. */
  asked: string | null = null,
) {
  const { shell } = useShell();
  const toast = useToast();
  const read = usePlansRead(of, opened);
  const put = usePutPlan(of);
  const writing = useWrite();
  const [reading, setReading] = useState(false);
  const [chosen, setChosen] = useState(asked);
  const [editing, setEditing] = useState<string | null>(null);
  const [conflict, setConflict] = useState<{ planId: string; did: string } | null>(null);
  const [problem, setProblem] = useState<{ said: Said; again: (() => void) | null } | null>(null);
  /** Something was written: what is free to be planned is not what was read. */
  const [isBehind, setBehind] = useState(false);
  /** The message whose «تراجع» holds only until the next change. */
  const undoing = useRef<string | null>(null);

  const { data, refetch } = read;
  const plans = data?.plans ?? [];
  const plan = plans.find((p) => p.id === chosen) ?? plans[0] ?? null;
  const writer = plan?.allowed.includes('write') === true;
  const clash = conflict !== null && conflict.planId === plan?.id ? conflict : null;
  const isEditing =
    plan !== null &&
    writer &&
    (plan.offer === null || plan.draftOf !== null || editing === plan.id);

  const reread = async (): Promise<PatientPlans | null> => {
    setReading(true);
    const again = await refetch();
    setReading(false);
    if (again.isError || again.data === undefined) return null;
    setBehind(false);
    return again.data;
  };
  /** `now` with the clinic's list as `branchId` prices it, which is what a plan of that branch takes. */
  const pricedFor = async (branchId: string, now: PatientPlans): Promise<PatientPlans | null> => {
    if (branchId === of.branchId) return now;
    setReading(true);
    const items = await treatmentsIn(shell.api, branchId);
    setReading(false);
    return items && pricedIn(now, items);
  };
  const named = (ids: readonly string[]) => {
    const all = plans.flatMap((p) => [...p.items, ...((p.draftOf ?? p.renewal)?.items ?? [])]);
    return listed(
      [...new Set(ids)].flatMap((id) => {
        const item = all.find((i) => i.id === id);
        return item ? [`${item.name} ${at(item)}`] : [];
      }),
    );
  };

  const inApp = (id: string | null, app: Schemas['PlanRelease']): Plan | null => {
    const of = plans.find((p) => p.id === id);
    return of === undefined ? null : { ...of, app };
  };

  async function write({ name, planId, did, what, ask, ends, own }: PlanWrite): Promise<End> {
    if (undoing.current !== null) toast.dismiss(undoing.current);
    undoing.current = null;
    setProblem(null);
    const result = await writing.send(name, what, (commandId) => ask(shell.api, commandId));
    if (result.kind === 'ok') {
      const { value } = result;
      const isApp = 'sentOffer' in value;
      const next = isApp ? inApp(planId, value) : 'desk' in value ? value.plan : value;
      if (next === null) return { kind: 'told' };
      put(next);
      // Sending it changes nothing on the teeth.
      if (!isApp) setBehind(true);
      return { kind: 'ok', plan: next };
    }
    const refused = result.kind === 'refused' ? result : null;
    if (refused !== null && own?.(refused) !== true) {
      const over = ends?.(refused) ?? null;
      if (over !== null) {
        setProblem({ said: { tone: 'warning', words: over }, again: null });
        await reread();
        return { kind: 'told' };
      }
      if (refused.code === 'stale' && planId !== null) {
        setConflict({ planId, did });
        return { kind: 'told' };
      }
    }
    return { kind: 'said', said: refusedSaid(text, result, named), refused };
  }

  /** The whole of what is not settled yet. */
  const save = (of: Plan, edit: Edit, did: string) =>
    write({
      ...{ name: 'save', planId: of.id, did, what: [of.id, of.version, edit] },
      ask: (api, commandId) =>
        api.PUT('/clinical/plans/{id}', {
          params: { path: { id: of.id } },
          body: { ...edit, commandId, expectVersion: of.version },
        }),
    });
  /** From the page itself, without a question: what went wrong stands over the plan. */
  async function now(run: () => Promise<End>): Promise<Plan | null> {
    const end = await run();
    if (end.kind === 'ok') return end.plan;
    if (end.kind === 'said')
      setProblem({ said: end.said, again: end.said.isLost ? () => void now(run) : null });
    return null;
  }
  const change = (edit: Edit, did: string) =>
    plan === null ? Promise.resolve(null) : now(() => save(plan, edit, did));

  /** Taken out at once, and brought back by one press as long as nothing else was changed. */
  const takeOut = async (edit: Edit, name: string, did: string) => {
    if (plan === null) return;
    const before = editOf(plan);
    const after = await change(edit, did);
    if (after === null) return;
    undoing.current = toast.show({
      title: text('removed', { name }),
      action: {
        label: text('undo'),
        onAction: () => {
          undoing.current = null;
          return now(() => save(after, before, text('didUndo')));
        },
      },
    });
  };
  const simple = (name: 'discard' | 'take-over', did: string) => {
    if (plan === null) return Promise.resolve(null);
    const { id, version } = plan;
    return now(() =>
      write({
        ...{ name, planId: id, did, what: [id, version] },
        ask: (api, commandId) => {
          const init = {
            params: { path: { id } },
            body: { commandId, expectVersion: version },
          };
          return name === 'discard'
            ? api.POST('/clinical/plans/{id}/draft/discard', init)
            : api.POST('/clinical/plans/{id}/take-over', init);
        },
      }),
    );
  };

  return {
    of,
    data,
    plans,
    plan,
    writer,
    isEditing,
    conflict: clash,
    problem,
    busy: writing.busy ?? (reading ? 'read' : null),
    isBehind,
    state:
      // The plans leave the screen with the right to see them.
      read.error instanceof RecordDenied
        ? ('denied' as const)
        : data !== undefined
          ? ('ready' as const)
          : read.isError && !read.isFetching
            ? ('failed' as const)
            : ('loading' as const),
    choose: (id: string) => {
      setChosen(id);
      setEditing(null);
      setProblem(null);
    },
    reread,
    pricedFor,
    tellConflict: (planId: string, did: string) => {
      setConflict({ planId, did });
    },
    /** Over the plan: what went wrong before anything was asked. */
    tell: (said: Said) => {
      setProblem({ said, again: null });
    },
    /** The newer version of a plan that changed elsewhere. */
    openNewer: async () => {
      if ((await reread()) !== null) setConflict(null);
    },
    startEditing: () => {
      setEditing(plan?.id ?? null);
    },
    stopEditing: () => {
      setEditing(null);
    },
    /** «تراجع عن التعديل». */
    undoEdit: async () => {
      if (plan?.draftOf && (await simple('discard', text('didUndo'))) === null) return;
      setEditing(null);
    },
    takeOver: async () => {
      if ((await simple('take-over', text('didTakeOver'))) !== null)
        toast.show({ type: 'success', title: text('tookOver') });
    },
    write,
    save,
    change,
    takeOut,
  };
}
