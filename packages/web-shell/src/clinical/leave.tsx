// Leaving a settings page with changes not saved (slice A-07-15; shared since A-08-08): asked once,
// never on the way to signing in.
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent } from '@shifa/ui';
import { useBlocker } from '@tanstack/react-router';
import { useUnsaved } from '../branch-change/unsaved.ts';
import { useSetupText } from './setup/text.ts';

export function Leave({ dirty }: { dirty: boolean }) {
  useUnsaved({ unsaved: () => dirty });
  const blocker = useBlocker({
    shouldBlockFn: ({ next }) => dirty && next.pathname !== '/sign-in',
    enableBeforeUnload: () => dirty,
    withResolver: true,
  });
  return (
    <AskLeave
      open={blocker.status === 'blocked'}
      onStay={() => blocker.reset?.()}
      onGo={() => blocker.proceed?.()}
    />
  );
}

/** The question itself, for a change that is not of the page: another branch chosen. */
export function AskLeave({
  open: asked,
  onStay,
  onGo,
}: {
  open: boolean;
  onStay: () => void;
  onGo: () => void;
}) {
  const text = useSetupText();
  return (
    <AlertDialog
      open={asked}
      onOpenChange={(open) => {
        if (!open) onStay();
      }}
    >
      <AlertDialogContent tone="danger" title={text('leaveTitle')} description={text('leaveText')}>
        <AlertDialogCancel>{text('leaveStay')}</AlertDialogCancel>
        <AlertDialogAction onAction={onGo}>{text('leaveGo')}</AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}
