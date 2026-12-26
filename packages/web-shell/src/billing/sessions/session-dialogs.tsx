// «الصناديق»'s dialogs (slice A-06-12; drawing `A06Sessions` state «موافقة على فرق»; criterion 24;
// OD-220): the approval of a session awaiting it, its cards per currency (counted, expected, the
// difference and whether it is above the threshold) and a required note, then «موافقة وإغلاق» or
// «إعادة للعدّ»; and an uncounted session's details (its expected balance now). The cashier's
// note with the count is not drawn: the API has none (OD-220).
import { Button, Dialog, DialogActions, DialogContent, Textarea } from '@shifa/ui';
import { useState } from 'react';
import { useShell } from '../../providers.tsx';
import { CurrencyCards, LateNote } from '../drawer/cards.tsx';
import type { Session } from '../drawer/drawer-data.ts';
import { DrawerProblem } from '../drawer/drawer-problem.tsx';
import type { BillingFailure } from '../errors.ts';
import { timeIn } from '../format.ts';
import { useBillingText } from '../text.ts';
import { sessionWrites } from './sessions-data.ts';
import { cashierOf } from './sessions-view.ts';

const NOTE_MAX = 200;

export type Decision = 'approved' | 'recount';

interface ApproveProps {
  session: Session;
  zone: string;
  onDecided: (decision: Decision) => void;
  /** A refusal that means the day changed meanwhile (`not_awaiting`): read it again. */
  onStale: () => void;
  onClose: () => void;
}

export function ApproveDialog({ session, zone, onDecided, onStale, onClose }: ApproveProps) {
  const text = useBillingText();
  const { shell } = useShell();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<BillingFailure | null>(null);
  const writes = sessionWrites(shell.api);
  const ready = note.trim() !== '' && !busy;
  const decide = async (decision: Decision) => {
    setBusy(true);
    setFailure(null);
    const outcome =
      decision === 'approved'
        ? await writes.approve(session.id, note.trim())
        : await writes.recount(session.id, note.trim());
    setBusy(false);
    if (outcome.ok) {
      onDecided(decision);
      return;
    }
    setFailure(outcome.failure);
    if (outcome.failure.kind === 'refused' && outcome.failure.code === 'not_awaiting') onStale();
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('approveTitle', { name: cashierOf(text, session) })}
        description={
          session.countedAt === null
            ? ''
            : text('approveSub', { time: timeIn(session.countedAt, zone) })
        }
        closeLabel={text('drawerDialogClose')}
        className="w-(--shifa-size-command)"
      >
        <div className="flex flex-col gap-4">
          {failure !== null && <DrawerProblem failure={failure} />}
          <LateNote list={session.perCurrency} words="lateNoteApprove" />
          <CurrencyCards list={session.perCurrency} inDialog />
          <Textarea
            label={text('approveNote')}
            hint={text('approveNoteHint')}
            required
            dir="auto"
            maxLength={NOTE_MAX}
            value={note}
            onValueChange={setNote}
          />
          <DialogActions>
            <Button variant="ghost" disabled={!ready} onClick={() => void decide('recount')}>
              {text('approveRecount')}
            </Button>
            <Button variant="primary" disabled={!ready} onClick={() => void decide('approved')}>
              {text('approveGo')}
            </Button>
          </DialogActions>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function DetailsDialog({
  session,
  hours,
  onClose,
}: {
  session: Session;
  hours: string;
  onClose: () => void;
}) {
  const text = useBillingText();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('sessionsDetailsTitle', { name: cashierOf(text, session) })}
        description={hours}
        closeLabel={text('drawerDialogClose')}
        className="w-(--shifa-size-command)"
      >
        <div className="flex flex-col gap-4">
          {/* The viewer's own drawer awaiting another's approval is read here too. */}
          <LateNote list={session.perCurrency} words="lateNoteAwaiting" />
          <CurrencyCards list={session.perCurrency} inDialog />
        </div>
      </DialogContent>
    </Dialog>
  );
}
