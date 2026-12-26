// The board's dialogs (slice A-05-11; `A05Board` states `urgentAsk`, `moveAsk`, `delayAsk`,
// `noShowAsk`, `ticket`): «طارئ» with a reason key (criterion 8), the order (up, down, «تخطٍّ»),
// the delay (G1; `delay-dialog.tsx`), a manual no-show and «أعِده
// للانتظار» asked once (G10, G14), and the ticket after «حضر» with «طباعة» / «دون طباعة». Each
// dialog only gathers the answer: the board sends it and draws the result.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  Radio,
  RadioGroup,
} from '@shifa/ui';
import { useState } from 'react';
import type { PrintTicket } from '../offline/ticket.ts';
import { latin, useClinicAppText } from '../patient-app/text.ts';
import type { DelayReason, DelayTold, EmergencyReason, MoveTo, SetDelay } from './data.ts';
import { DelayDialog } from './delay-dialog.tsx';
import { EMERGENCY_WORD, useQueueText } from './text.ts';
import { TicketView } from './ticket-view.tsx';

const EMERGENCY_REASONS: readonly EmergencyReason[] = ['pain', 'trauma', 'bleeding', 'other'];

export type Ask =
  | { kind: 'emergency'; queueId: string; id: string; name: string }
  | { kind: 'move'; queueId: string; id: string; name: string }
  | { kind: 'noShow'; queueId: string; id: string; name: string }
  | { kind: 'back'; queueId: string; id: string; name: string }
  /** The patient recorded the arrival and is not in the hall (A-11b-06). */
  | {
      kind: 'notHere';
      queueId: string;
      id: string;
      name: string;
      time: string;
      number: string | null;
    }
  | {
      kind: 'delay';
      queueId: string;
      doctor: string;
      /** The shift's hours: «09:00–13:00». */
      hours: string;
      timeZone: string;
      hasDelay: boolean;
      /** People were told of the delay that stands (A-09-06). */
      told: boolean;
      /** The delay that stands: the dialog starts from it. */
      minutes: number | null;
      reason: DelayReason | null;
    }
  | { kind: 'ticket'; name: string; ticket: PrintTicket; timeZone: string };

/** What a delay began: whose time moved, and who hears of it how. */
export interface DelayDone {
  affectedCount: number;
  told: DelayTold;
}

export interface AskAnswers {
  emergency: (reason: EmergencyReason) => Promise<void>;
  move: (to: MoveTo) => Promise<void>;
  noShow: () => Promise<void>;
  back: () => Promise<void>;
  notHere: () => Promise<void>;
  /** Null: said and closed; otherwise the dialog shows who is told. */
  delay: (delay: SetDelay) => Promise<DelayDone | null>;
  clearDelay: (notify: boolean) => Promise<DelayDone | null>;
  print: () => void;
}

const close = (onClose: () => void) => (open: boolean) => {
  if (!open) onClose();
};

function EmergencyDialog({
  name,
  onDone,
  onClose,
}: {
  name: string;
  onDone: AskAnswers['emergency'];
  onClose: () => void;
}) {
  const text = useQueueText();
  const [reason, setReason] = useState<EmergencyReason>('pain');
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={close(onClose)}>
      <DialogContent title={text('emergencyTitle', { name })} description={text('emergencyBody')}>
        <RadioGroup
          label={text('emergencyReason')}
          required
          orientation="horizontal"
          value={reason}
          onValueChange={(v) => {
            const next = EMERGENCY_REASONS.find((r) => r === v);
            if (next) setReason(next);
          }}
        >
          {EMERGENCY_REASONS.map((r) => (
            <Radio key={r} value={r}>
              {text(EMERGENCY_WORD[r])}
            </Radio>
          ))}
        </RadioGroup>
        <DialogActions>
          <DialogClose>{text('cancel')}</DialogClose>
          <Button
            variant="danger"
            loading={busy}
            onClick={() => {
              setBusy(true);
              void onDone(reason).finally(() => {
                setBusy(false);
              });
            }}
          >
            {text('emergencyConfirm')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

function MoveDialog({
  name,
  onDone,
  onClose,
}: {
  name: string;
  onDone: AskAnswers['move'];
  onClose: () => void;
}) {
  const text = useQueueText();
  const [busy, setBusy] = useState<MoveTo | null>(null);
  const press = (to: MoveTo) => {
    setBusy(to);
    void onDone(to).finally(() => {
      setBusy(null);
    });
  };
  return (
    <Dialog open onOpenChange={close(onClose)}>
      <DialogContent title={text('moveTitle', { name })} description={text('moveBody')}>
        <div className="flex flex-col gap-2">
          <Button
            variant="secondary"
            startIcon="caret-up"
            loading={busy === 'up'}
            onClick={() => {
              press('up');
            }}
          >
            {text('moveUp')}
          </Button>
          <Button
            variant="secondary"
            startIcon="caret-down"
            loading={busy === 'down'}
            onClick={() => {
              press('down');
            }}
          >
            {text('moveDown')}
          </Button>
          <Button
            variant="secondary"
            loading={busy === 'skip'}
            onClick={() => {
              press('skip');
            }}
          >
            {text('moveSkip')}
          </Button>
        </div>
        <DialogActions>
          <DialogClose>{text('cancel')}</DialogClose>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

function AskOnce({
  title,
  body,
  confirm,
  onConfirm,
  onClose,
}: {
  title: string;
  body: string;
  confirm: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const text = useQueueText();
  return (
    <AlertDialog open onOpenChange={close(onClose)}>
      <AlertDialogContent title={title} description={body} tone="danger">
        <AlertDialogCancel>{text('cancel')}</AlertDialogCancel>
        <AlertDialogAction onAction={onConfirm}>{confirm}</AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** The ticket after «حضر» (also from A-04's list and detail, A-05-14). */
export function TicketDialog({
  name,
  ticket,
  timeZone,
  onPrint,
  onClose,
}: {
  name: string;
  ticket: PrintTicket;
  timeZone: string;
  onPrint: () => void;
  onClose: () => void;
}) {
  const text = useQueueText();
  return (
    <Dialog open onOpenChange={close(onClose)}>
      <DialogContent
        title={text('ticketTitle', { name, number: ticket.ticketNumber })}
        description={text('ticketDescription')}
      >
        <div data-testid="queue-ticket" className="flex justify-center">
          <TicketView ticket={ticket} timeZone={timeZone} />
        </div>
        <DialogActions>
          <DialogClose>{text('ticketSkip')}</DialogClose>
          <Button variant="primary" startIcon="printer" onClick={onPrint}>
            {text('ticketPrint')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

/** The open dialog of the board, or nothing. */
export function BoardDialog({
  ask,
  answers,
  onClose,
}: {
  ask: Ask | null;
  answers: AskAnswers;
  onClose: () => void;
}) {
  const text = useQueueText();
  const appText = useClinicAppText();
  if (ask === null) return null;
  switch (ask.kind) {
    case 'emergency':
      return <EmergencyDialog name={ask.name} onDone={answers.emergency} onClose={onClose} />;
    case 'move':
      return <MoveDialog name={ask.name} onDone={answers.move} onClose={onClose} />;
    case 'delay':
      return <DelayDialog ask={ask} answers={answers} onClose={onClose} />;
    case 'noShow':
      return (
        <AskOnce
          title={text('noShowAsk', { name: ask.name })}
          // The board asks it of a waiting row only.
          body={text('noShowBody')}
          confirm={text('noShowConfirm')}
          onConfirm={answers.noShow}
          onClose={onClose}
        />
      );
    case 'back':
      return (
        <AskOnce
          title={text('backTitle', { name: ask.name })}
          body={text('backBody')}
          confirm={text('backConfirm')}
          onConfirm={answers.back}
          onClose={onClose}
        />
      );
    case 'notHere':
      return (
        <AskOnce
          title={appText('arrivalTitle', { name: ask.name })}
          body={
            ask.number === null
              ? appText('arrivalTextNoNumber', { time: latin(ask.time) })
              : appText('arrivalText', { time: latin(ask.time), number: latin(ask.number) })
          }
          confirm={appText('arrivalSend')}
          onConfirm={answers.notHere}
          onClose={onClose}
        />
      );
    case 'ticket':
      return (
        <TicketDialog
          name={ask.name}
          ticket={ask.ticket}
          timeZone={ask.timeZone}
          onPrint={answers.print}
          onClose={onClose}
        />
      );
  }
}
