// A question of the patient app's clinic screens before something is sent (slice A-11b-06; the dialogs of
// `A11bAccount`, `A11bRelease` and `A11bArrival`): what is asked, why a press changed nothing, the
// press itself and the way back.
import { Button, Dialog, DialogActions, DialogClose, DialogContent } from '@shifa/ui';
import type { ReactNode } from 'react';
import { useClinicAppText } from './text.ts';

export function AskDialog({
  title,
  description,
  send,
  danger = false,
  back,
  busy,
  disabled = false,
  problem,
  onSend,
  onClose,
  children,
}: {
  title: string;
  description?: string | undefined;
  /** The words of the press. */
  send: string;
  danger?: boolean;
  /** The words that leave it; «تراجع» else. */
  back?: string;
  busy: boolean;
  disabled?: boolean;
  /** Why the last press changed nothing. */
  problem: string | null;
  onSend: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  const text = useClinicAppText();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent title={title} description={description} closeLabel={text('close')}>
        {children}
        {problem !== null && (
          <p role="alert" className="m-0 text-data leading-body text-status-danger-fg">
            {problem}
          </p>
        )}
        <DialogActions>
          <DialogClose variant="ghost">{back ?? text('back')}</DialogClose>
          <Button
            variant={danger ? 'danger' : 'primary'}
            loading={busy}
            disabled={disabled}
            onClick={onSend}
          >
            {send}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
