// A question before something patients see changes (slice A-11a-03; the modals of `A11PublicPage` and
// `A11Online`): what will happen in one or two sentences, and why it did not when the answer is lost.
import { Button, Dialog, DialogActions, DialogClose, DialogContent } from '@shifa/ui';
import type { ReactNode } from 'react';
import type { Refused } from './data.ts';
import { RefusedNote } from './frame.tsx';
import { usePublicPageText } from './text.ts';

export function Confirm({
  title,
  about,
  children,
  action,
  danger = false,
  busy,
  refused,
  onGo,
  onClose,
}: {
  title: string;
  /** What it is asked about: the address, the doctor. */
  about?: ReactNode;
  children: ReactNode;
  action: string;
  danger?: boolean;
  busy: boolean;
  refused: Refused | null;
  onGo: () => void;
  onClose: () => void;
}) {
  const text = usePublicPageText();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent title={title} description={about} closeLabel={text('close')}>
        <div className="flex flex-col gap-3 text-data leading-body">{children}</div>
        <RefusedNote why={refused} />
        <DialogActions>
          <DialogClose>{text('back')}</DialogClose>
          <Button variant={danger ? 'danger' : 'primary'} loading={busy} onClick={onGo}>
            {action}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
