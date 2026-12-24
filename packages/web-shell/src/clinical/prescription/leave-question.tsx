// Leaving a draft (slice A-08-06; spec A-08 criterion 5): what was typed is saved on the way out, also
// when the way out is «خروج», or stays on the device and goes from there (A-08-08), where «خروج»
// has its own question; the doctor is asked only when neither worked.
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent } from '@shifa/ui';
import { useBlocker } from '@tanstack/react-router';
import { useCallback, useEffect, useState } from 'react';
import { holdSignOut } from '../../sign-out-guard.tsx';
import type { KeptOnDevice } from '../device/use-open-page.ts';
import type { DraftSaver, DraftView } from './draft-saver.ts';
import { useRxText } from './text.ts';

/** How long leaving waits for the last save before it asks. */
const LEAVE_MS = 3000;

export function LeaveQuestion({
  saver,
  view,
  online,
  kept,
}: {
  saver: DraftSaver;
  view: DraftView;
  online: boolean;
  kept: KeptOnDevice;
}) {
  const text = useRxText();
  const safe = useCallback(async () => {
    const done = () => !saver.unsaved;
    if (done()) return true;
    if (online) {
      const late = new Promise<void>((resolve) => {
        setTimeout(resolve, LEAVE_MS);
      });
      await Promise.race([saver.flush(), late]);
    }
    return done() || kept.persist();
  }, [saver, online, kept]);
  const blocker = useBlocker({
    // The session is over, or its end was agreed to below.
    shouldBlockFn: async ({ next }) => next.pathname !== '/sign-in' && !(await safe()),
    enableBeforeUnload: () => saver.unsaved && !kept.safe(),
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
      <AlertDialogContent tone="danger" title={text('leaveTitle')} description={text('leaveText')}>
        <AlertDialogCancel>{text('leaveStay')}</AlertDialogCancel>
        <AlertDialogAction
          variant="danger"
          onAction={() => {
            answer(true);
          }}
        >
          {text('leaveGo')}
        </AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}
