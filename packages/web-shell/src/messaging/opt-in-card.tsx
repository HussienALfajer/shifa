// The card reception turns to a patient (slice A-09-05; drawing `A09Poster`, state `card`; spec A-09
// criteria 15, 51): a large code that opens a chat with the clinic, its word already written, and the
// same by hand. A-09-06 opens it from the chart and the appointment too.
import { Dialog, DialogClose, DialogContent, QrCode } from '@shifa/ui';
import { nationalPhone } from '../patients/format.ts';
import type { OptInPoster } from './data.ts';
import { QR_BIG, QrPane } from './parts.tsx';
import { useMessagingText } from './text.ts';

export function OptInCardDialog({
  invite,
  onClose,
}: {
  invite: Pick<OptInPoster, 'link' | 'phone' | 'keyword'>;
  onClose: () => void;
}) {
  const text = useMessagingText();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent title={text('cardTitle')} closeLabel={text('close')}>
        <div className="flex flex-col items-center gap-4 text-center">
          <QrPane>
            <QrCode value={invite.link} label={text('tryQrLabel')} className={QR_BIG} />
          </QrPane>
          <p className="m-0 text-data leading-body">
            {text('cardScan')}
            <br />
            {text('cardByHand', { keyword: invite.keyword })}{' '}
            <bdi dir="ltr" className="font-semibold tabular-nums">
              {nationalPhone(invite.phone)}
            </bdi>
          </p>
          <p className="m-0 text-caption leading-body text-text-muted">{text('cardTurn')}</p>
          <DialogClose>{text('close')}</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
