// Leaving a visit (slice A-07-11): what was typed is saved on the way out, or stays on the device
// and goes from there (A-07-16); the doctor is asked only when neither worked. A session that ended
// is never held back.
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent } from '@shifa/ui';
import { useBlocker } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useUnsaved } from '../../branch-change/unsaved.ts';
import type { KeptOnDevice } from '../device/use-open-page.ts';
import { useClinicalText } from '../text.ts';
import type { NoteSaver, NoteView } from './note-saver.ts';

/** How long leaving waits for the last save before it asks. */
const WAIT_MS = 3000;

const saved = (saver: NoteSaver): Promise<boolean> =>
  Promise.race([
    saver.flush().then((end) => end === 'saved'),
    new Promise<boolean>((resolve) => {
      setTimeout(() => {
        resolve(false);
      }, WAIT_MS);
    }),
  ]);

export function LeaveQuestion({
  saver,
  view,
  online,
  kept,
  writing,
}: {
  saver: NoteSaver;
  view: NoteView;
  online: boolean;
  kept: KeptOnDevice;
  /** A draft of one's own, found again in «بانتظار التوقيع». */
  writing: boolean;
}) {
  const text = useClinicalText();
  const safe = async () => (online && (await saved(saver))) || (await kept.persist());
  useUnsaved({ unsaved: () => saver.unsaved, settle: safe, draft: writing, onDevice: true });
  const blocker = useBlocker({
    shouldBlockFn: async ({ next }) =>
      next.pathname !== '/sign-in' && saver.unsaved && !(await safe()),
    enableBeforeUnload: () => saver.unsaved && !kept.safe(),
    withResolver: true,
  });
  // Saved after all while the question was open.
  const done = view.state.kind === 'saved';
  const { status, proceed } = blocker;
  useEffect(() => {
    if (status === 'blocked' && done) proceed();
  }, [status, done, proceed]);
  if (blocker.status !== 'blocked') return null;
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) blocker.reset();
      }}
    >
      <AlertDialogContent tone="danger" title={text('leaveTitle')} description={text('leaveText')}>
        <AlertDialogCancel>{text('leaveStay')}</AlertDialogCancel>
        <AlertDialogAction variant="danger" onAction={blocker.proceed}>
          {text('leaveGo')}
        </AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}
