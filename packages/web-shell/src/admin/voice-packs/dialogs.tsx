// The three questions of «حزم الصوت» (slice A-10-05; spec A-10 criteria 11, 45): publish to every clinic,
// return to an earlier version, stop one clip. Each is asked once; what another admin did
// meanwhile closes the question and the page reads what is there.
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent } from '@shifa/ui';
import { usePacksText, type WriteOutcome } from './data.ts';

/** `ask` answers what the write came to; only «no answer» keeps the question open. */
export function AskDialog<T>({
  title,
  description,
  action,
  danger = false,
  ask,
  onDone,
  onOvertaken,
  onClose,
}: {
  title: string;
  description: string;
  action: string;
  danger?: boolean;
  ask: () => Promise<WriteOutcome<T>>;
  onDone: (value: T) => void;
  onOvertaken: () => void;
  onClose: () => void;
}) {
  const text = usePacksText();
  const run = async () => {
    const outcome = await ask();
    if (outcome.kind === 'noAnswer') throw new Error('no answer');
    if (outcome.kind === 'ok') onDone(outcome.value);
    else onOvertaken();
  };
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AlertDialogContent tone={danger ? 'danger' : 'info'} title={title} description={description}>
        <AlertDialogCancel>{text('back')}</AlertDialogCancel>
        <AlertDialogAction
          variant={danger ? 'danger' : 'primary'}
          errorText={text('writeFailed')}
          onAction={run}
        >
          {action}
        </AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}
