// The chooser's switch (slice A-01-07 checkpoint 4; the switch row of the slice's API table):
// POST /me/switch with the clinic (and the branch when the person picked one), then the session
// re-read and put in the cache, which the router sees as a new clinic: it drops every other cached
// query and goes home. The server's refusals become what the page shows: 403 `clinic_suspended`
// (the card turns suspended), 403 `branch_not_held` and 409 `branch_archived` (the list reloaded,
// an archived branch leaves it at once), 400 `branch_required` (the branch step), 404 (the list
// reloaded); after no answer or a 5xx the session says whether the switch was taken, and if not the
// choice is kept for «إعادة المحاولة». One switch at a time.
import { useToast } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { switchingHere } from '../branch-change/unsaved.ts';
import { errorFacts } from '../client.ts';
import { useDevice } from '../clinical/device/provider.tsx';
import { useClinicalText } from '../clinical/text.ts';
import { useShell } from '../providers.tsx';
import {
  askUntilAnswered,
  fetchSession,
  noteSwitch,
  type SessionState,
  sessionQueryKey,
  useSession,
} from '../session.ts';
import { announceSwitch } from '../tabs.ts';

/** How long the words being typed may take to be saved before the switch. */
const SETTLE_MS = 3000;

export type SwitchProblem =
  | 'suspended'
  | 'notHeld'
  | 'archived'
  | 'gone'
  | 'refused'
  /** Words of an open visit are neither saved nor kept on this device (A-07-16). */
  | 'unsaved'
  | 'network'
  /** Neither the switch nor the session after it was answered: nobody knows which place it is. */
  | 'unknown'
  | 'server';

const placeOf = (state: SessionState | undefined): string =>
  state?.kind === 'signed-in'
    ? `${state.session.tenantId ?? ''}|${state.session.branchId ?? ''}`
    : '';

interface Choice {
  tenantId: string;
  branchId: string | null;
}

export interface ClinicSwitchOptions {
  reload: () => void;
  askBranch: (tenantId: string) => void;
  backToClinics: () => void;
  /** After the session names the new clinic (the header switcher's «أنت الآن في …»). */
  onSwitched?: (tenantId: string, branchId: string | null) => void;
  /** The header switcher: the page stays where a change of branch leaves it. */
  stays?: boolean;
}

export function useClinicSwitch({
  reload,
  askBranch,
  backToClinics,
  onSwitched,
  stays = false,
}: ClinicSwitchOptions) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const session = useSession(shell);
  const { device } = useDevice();
  const text = useClinicalText();
  const toast = useToast();
  const tenantId = session?.kind === 'signed-in' ? session.session.tenantId : null;
  const kept = useRef({ device, tenantId });
  kept.current = { device, tenantId };
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<SwitchProblem | undefined>();
  const [suspended, setSuspended] = useState<ReadonlySet<string>>(new Set());
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const last = useRef<Choice | null>(null);
  const running = useRef(false);

  const send = async (choice: Choice) => {
    if (running.current) return;
    running.current = true;
    last.current = choice;
    setBusy(true);
    setProblem(undefined);
    // Whoever is on the page was asked, or has nothing to lose: the router does not ask again.
    const over = switchingHere();
    try {
      // What is being typed is saved, or kept here for this clinic, before it is left (A-07-16).
      const leaves = kept.current.tenantId !== choice.tenantId;
      if (leaves && (await kept.current.device?.settle(SETTLE_MS)) === false) {
        // Neither on the server nor here: the switch would lose it.
        setProblem('unsaved');
        return;
      }
      const waits = leaves && (kept.current.device?.waiting() ?? false);
      const body =
        choice.branchId === null
          ? { tenantId: choice.tenantId }
          : { tenantId: choice.tenantId, branchId: choice.branchId };
      // Another read of the session may name the new place before this answer comes.
      const from = placeOf(queryClient.getQueryData<SessionState>(sessionQueryKey));
      const answer = await shell.api.POST('/me/switch', { body }).catch(() => undefined);
      const taken = answer?.data !== undefined;
      // No answer is no refusal: the server may have moved the session before the answer was lost, so
      // it says itself where the person is, here and in the other tabs (A-13 audit).
      if (taken || answer === undefined || answer.response.status >= 500) {
        announceSwitch();
        // What was asked before the switch still names the old branch.
        noteSwitch();
        await queryClient.cancelQueries({ queryKey: sessionQueryKey });
        let next: SessionState;
        try {
          next = await fetchSession(shell);
        } catch {
          void askUntilAnswered(shell, queryClient);
          setProblem('unknown');
          return;
        }
        if (next.kind === 'signed-in') queryClient.setQueryData(sessionQueryKey, next);
        const now = next.kind === 'signed-in' ? next.session : null;
        const there =
          now?.tenantId === choice.tenantId &&
          (choice.branchId === null || now.branchId === choice.branchId);
        if (!taken && (!there || placeOf(next) === from)) {
          setProblem(answer === undefined ? 'network' : 'server');
          return;
        }
        onSwitched?.(choice.tenantId, taken ? choice.branchId : (now?.branchId ?? null));
        if (waits)
          toast.show({
            type: 'warning',
            title: text('keptSwitched'),
            description: text('keptSwitchedText'),
          });
        // A change is the router's to follow: home, or the same page of another branch (A-13-04).
        if (stays || placeOf(next) !== from) return;
        await navigate({ to: '/' });
        return;
      }
      const { code } = errorFacts(answer.error);
      if (code === 'clinic_suspended') {
        setSuspended((s) => new Set([...s, choice.tenantId]));
        setProblem('suspended');
        backToClinics();
      } else if (code === 'branch_not_held') {
        setProblem('notHeld');
        reload();
      } else if (code === 'branch_archived') {
        const { branchId } = choice;
        if (branchId !== null) setGone((s) => new Set([...s, branchId]));
        setProblem('archived');
        reload();
      } else if (code === 'branch_required') {
        askBranch(choice.tenantId);
        reload();
      } else if (answer.response.status === 404) {
        setProblem('gone');
        backToClinics();
        reload();
      } else {
        // Any other refusal (a 4xx no row of the table names) is not a lost connection: no retry
        // of the same request, the list reloaded (review finding 5).
        setProblem('refused');
        reload();
      }
    } catch {
      setProblem('network');
    } finally {
      over();
      running.current = false;
      setBusy(false);
    }
  };

  return {
    busy,
    problem,
    suspended,
    gone,
    choose: (tenantId: string, branchId: string | null) => {
      void send({ tenantId, branchId });
    },
    retry: () => {
      if (last.current) void send(last.current);
    },
    clear: () => {
      setProblem(undefined);
    },
    backToClinics: () => {
      setProblem(undefined);
      backToClinics();
    },
  };
}
