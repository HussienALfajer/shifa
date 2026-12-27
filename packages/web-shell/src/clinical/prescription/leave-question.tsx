// Leaving a draft (slice A-08-06; spec A-08 criterion 5): what was typed is saved on the way out, also
// when the way out is «خروج», or stays on the device and goes from there (A-08-08), where «خروج»
// has its own question; the doctor is asked only when neither worked.
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent } from '@shifa/ui';
import { useBlocker } from '@tanstack/react-router';
import { useCallback, useEffect, useState } from 'react';
import { useUnsaved } from '../../branch-change/unsaved.ts';
import { holdSignOut } from '../../sign-out-guard.tsx';
import type { KeptOnDevice } from '../device/use-open-page.ts';
import { useRxText } from './text.ts';

/** How long leaving waits for the last save before it asks. */
const LEAVE_MS = 3000;

/** A draft's saver, of a prescription or of a report (A-08-07). */
interface Leaves {
  readonly unsaved: boolean;
  flush: () => Promise<boolean>;
}
export interface LeaveWords {
  title: string;
  text: string;
  stay: string;
  go: string;
}

export function LeaveQuestion({
  saver,
  view,
  online,
  words,
  kept,
  draft = false,
}: {
  saver: Leaves;
  view: { state: { kind: string } };
  online: boolean;
  /** A prescription's when left out. */
  words?: LeaveWords;
  /** Left out where nothing is kept on the device: a report is not. */
  kept?: KeptOnDevice;
  /** A draft of a visit's or a chart's paper, for the words after a change of branch. */
  draft?: boolean;
}) {
  const text = useRxText();
  const { title, stay, go, ...said } = words ?? {
    title: text('leaveTitle'),
    text: text('leaveText'),
    stay: text('leaveStay'),
    go: text('leaveGo'),
  };
  const safe = useCallback(async () => {
    const done = () => !saver.unsaved;
    if (done()) return true;
    if (online) {
      const late = new Promise<void>((resolve) => {
        setTimeout(resolve, LEAVE_MS);
      });
      await Promise.race([saver.flush(), late]);
    }
    return done() || (kept?.persist() ?? false);
  }, [saver, online, kept]);
  useUnsaved({ unsaved: () => saver.unsaved, settle: safe, draft });
  const blocker = useBlocker({
    // The session is over, or its end was agreed to below.
    shouldBlockFn: async ({ next }) => next.pathname !== '/sign-in' && !(await safe()),
    enableBeforeUnload: () => saver.unsaved && kept?.safe() !== true,
    withResolver: true,
  });
  const [signingOut, setSigningOut] = useState<{ answer: (leave: boolean) => void } | null>(null);
  useEffect(
    () =>
      holdSignOut(
        async () =>
          (await safe()) ||
          new Promise<boolean>((resolve) => {
            setSigningOut({ answer: resolve });
          }),
      ),
    [safe],
  );
  const answer = (leave: boolean) => {
    signingOut?.answer(leave);
    setSigningOut(null);
    if (blocker.status !== 'blocked') return;
    if (leave) blocker.proceed();
    else blocker.reset();
  };
  const done = view.state.kind === 'saved';
  const { status, proceed } = blocker;
  useEffect(() => {
    if (!done) return;
    if (status === 'blocked') proceed();
    if (signingOut !== null) {
      signingOut.answer(true);
      setSigningOut(null);
    }
  }, [status, done, proceed, signingOut]);
  if (blocker.status !== 'blocked' && signingOut === null) return null;
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) answer(false);
      }}
    >
      <AlertDialogContent tone="danger" title={title} description={said.text}>
        <AlertDialogCancel>{stay}</AlertDialogCancel>
        <AlertDialogAction
          variant="danger"
          onAction={() => {
            answer(true);
          }}
        >
          {go}
        </AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}
