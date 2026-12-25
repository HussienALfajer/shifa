// «رفض الطلب» (slice A-11a-05; `A11Requests` state `decline`): one of four reasons, in the words the
// patient reads. There is no free text, so that nothing medical can reach a message.
import {
  Button,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  Radio,
  RadioGroup,
} from '@shifa/ui';
import { useState } from 'react';
import type { DeclineReason } from './data.ts';
import { REASON, useRequestText } from './text.ts';

const REASONS = Object.keys(REASON) as DeclineReason[];

export function DeclineDialog({
  about,
  move,
  busy,
  onDecline,
  onClose,
}: {
  /** «كريم خالد العمر · الخميس 24/12، 12:30». */
  about: string;
  /** A move keeps the old time: other times are not shown. */
  move: boolean;
  busy: boolean;
  onDecline: (reason: DeclineReason) => void;
  onClose: () => void;
}) {
  const text = useRequestText();
  const [reason, setReason] = useState<DeclineReason>('doctor_unavailable');
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent title={text('declineTitle')} description={about} closeLabel={text('close')}>
        <RadioGroup
          label={text('reasonLabel')}
          value={reason}
          onValueChange={(value) => {
            setReason(value as DeclineReason);
          }}
        >
          {REASONS.map((key) => (
            <Radio key={key} value={key}>
              {text(REASON[key])}
            </Radio>
          ))}
        </RadioGroup>
        <p className="m-0 text-caption leading-body text-text-muted">
          {text(move ? 'reasonNoteMove' : 'reasonNote')}
        </p>
        <DialogActions>
          <DialogClose>{text('back')}</DialogClose>
          <Button
            variant="danger"
            loading={busy}
            onClick={() => {
              onDecline(reason);
            }}
          >
            {text('declineConfirm')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
