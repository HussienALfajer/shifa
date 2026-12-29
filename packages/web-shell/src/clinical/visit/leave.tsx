// Leaving a visit (slice A-07-11): what was typed is saved on the way out, or stays on the device
// and goes from there (A-07-16); the doctor is asked only when neither worked. A session that ended
// is never held back.
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent } from '@shifa/ui';
import { useBlocker } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useUnsaved } from '../../branch-change/unsaved.ts';
import type { KeptOnDevice } from '../device/use-open-page.ts';
import { useClinicalText } from '../text.ts';

/** One of the page's savers, the note's or the teeth's, with where it is kept meanwhile. */
export interface Leaving {
  readonly saver: { readonly unsaved: boolean; flush: () => Promise<string> };
  readonly kept: KeptOnDevice;
}

/** How long leaving waits for the last save before it asks. */
const WAIT_MS = 3000;

const saved = ({ saver }: Leaving): Promise<boolean> =>
  Promise.race([
    saver.flush().then((end) => end === 'saved'),
    new Promise<boolean>((resolve) => {
      setTimeout(() => {
        resolve(false);
      }, WAIT_MS);
    }),
  ]);

export function LeaveQuestion({
  parts,
  begun = false,
  online,
  writing,
}: {
  parts: readonly Leaving[];
  /** Words that nothing saves by itself: a note begun on a tooth. */
  begun?: boolean;
  online: boolean;
  /** A draft of one's own, found again in «بانتظار التوقيع». */
  writing: boolean;
}) {
  const text = useClinicalText();
  const unsaved = () => begun || parts.some((p) => p.saver.unsaved);
  const safe = async () => {
    const all = parts
      .filter((p) => p.saver.unsaved)
      .map(async (p) => (online && (await saved(p))) || (await p.kept.persist()));
    return (await Promise.all(all)).every(Boolean) && !begun;
  };
  useUnsaved({ unsaved, settle: safe, draft: writing, onDevice: !begun });
  const blocker = useBlocker({
    shouldBlockFn: async ({ next }) => next.pathname !== '/sign-in' && unsaved() && !(await safe()),
    enableBeforeUnload: () => begun || parts.some((p) => p.saver.unsaved && !p.kept.safe()),
    withResolver: true,
  });
  // Saved after all while the question was open.
  const done = !unsaved();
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
