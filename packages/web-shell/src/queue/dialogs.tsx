// The board's dialogs (slice A-05-11; `A05Board` states `urgentAsk`, `moveAsk`, `delayAsk`,
// `noShowAsk`, `ticket`): «طارئ» with a reason key (criterion 8), the order (up, down, «تخطٍّ»),
// the delay in minutes or «بدأ الطبيب» with a reason key (G1), a manual no-show and «أعِده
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
  NumberInput,
  Radio,
  RadioGroup,
  Ticket,
} from '@shifa/ui';
import { useState } from 'react';
import { wallClock } from '../appointments/time.ts';
import {
  type DelayReason,
  type EmergencyReason,
  type MoveTo,
  QUEUE_LIMITS,
  type QueueTicket,
} from './data.ts';
import { DELAY_REASON_WORD, EMERGENCY_WORD, useQueueText } from './text.ts';

const EMERGENCY_REASONS: readonly EmergencyReason[] = ['pain', 'trauma', 'bleeding', 'other'];
const DELAY_REASONS: readonly DelayReason[] = [
  'late_start',
  'emergency_case',
  'long_procedure',
  'other',
];

export type Ask =
  | { kind: 'emergency'; queueId: string; id: string; name: string }
  | { kind: 'move'; queueId: string; id: string; name: string }
  | { kind: 'noShow'; queueId: string; id: string; name: string }
  | { kind: 'back'; queueId: string; id: string; name: string }
  | { kind: 'delay'; queueId: string; doctor: string; hasDelay: boolean }
  | { kind: 'ticket'; name: string; ticket: QueueTicket; timeZone: string };

export interface AskAnswers {
  emergency: (reason: EmergencyReason) => Promise<void>;
  move: (to: MoveTo) => Promise<void>;
  noShow: () => Promise<void>;
  back: () => Promise<void>;
  delay: (
    delay: { minutes: number; reason: DelayReason } | { started: true; reason?: DelayReason },
  ) => Promise<void>;
  clearDelay: () => Promise<void>;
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

function DelayDialog({
  doctor,
  hasDelay,
  answers,
  onClose,
}: {
  doctor: string;
  hasDelay: boolean;
  answers: AskAnswers;
  onClose: () => void;
}) {
  const text = useQueueText();
  const [minutes, setMinutes] = useState<number | null>(15);
  const [reason, setReason] = useState<DelayReason>('late_start');
  const [busy, setBusy] = useState(false);
  const valid =
    minutes !== null && minutes >= QUEUE_LIMITS.delayMin && minutes <= QUEUE_LIMITS.delayMax;
  const run = (send: () => Promise<void>) => {
    setBusy(true);
    void send().finally(() => {
      setBusy(false);
    });
  };
  return (
    <Dialog open onOpenChange={close(onClose)}>
      <DialogContent title={text('delayTitle', { name: doctor })} description={text('delayBody')}>
        <NumberInput
          label={text('delayMinutesLabel')}
          hint={text('delayMinutesHint', {
            min: QUEUE_LIMITS.delayMin,
            max: QUEUE_LIMITS.delayMax,
          })}
          min={QUEUE_LIMITS.delayMin}
          max={QUEUE_LIMITS.delayMax}
          step={5}
          value={minutes}
          onValueChange={setMinutes}
        />
        <RadioGroup
          label={text('delayReasonLabel')}
          value={reason}
          onValueChange={(v) => {
            const next = DELAY_REASONS.find((r) => r === v);
            if (next) setReason(next);
          }}
        >
          {DELAY_REASONS.map((r) => (
            <Radio key={r} value={r}>
              {text(DELAY_REASON_WORD[r])}
            </Radio>
          ))}
        </RadioGroup>
        <DialogActions>
          {hasDelay && (
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => {
                run(answers.clearDelay);
              }}
            >
              {text('delayClear')}
            </Button>
          )}
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => {
              run(() => answers.delay({ started: true, reason }));
            }}
          >
            {text('delayStartedNow')}
          </Button>
          <Button
            variant="primary"
            loading={busy}
            disabled={!valid}
            onClick={() => {
              if (minutes !== null) run(() => answers.delay({ minutes, reason }));
            }}
          >
            {text('delaySave')}
          </Button>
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

function TicketDialog({
  name,
  ticket,
  timeZone,
  onPrint,
  onClose,
}: {
  name: string;
  ticket: QueueTicket;
  timeZone: string;
  onPrint: () => void;
  onClose: () => void;
}) {
  const text = useQueueText();
  const printed = wallClock(ticket.printedAt, timeZone);
  return (
    <Dialog open onOpenChange={close(onClose)}>
      <DialogContent
        title={text('ticketTitle', { name, number: ticket.ticketNumber })}
        description={text('ticketDescription')}
      >
        <div data-testid="queue-ticket" className="flex justify-center">
          <Ticket
            width={Number(ticket.width) === 58 ? 58 : 80}
            variant={ticket.provisional ? 'provisional' : ticket.copy ? 'copy' : 'normal'}
            clinic={ticket.clinicName}
            branch={ticket.branchName}
            number={ticket.ticketNumber}
            label={ticket.label}
            ahead={ticket.ahead ?? 0}
            eta={ticket.expectedAt ? wallClock(ticket.expectedAt, timeZone) : '—'}
            url={ticket.url}
            printedAt={printed}
          />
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
  if (ask === null) return null;
  switch (ask.kind) {
    case 'emergency':
      return <EmergencyDialog name={ask.name} onDone={answers.emergency} onClose={onClose} />;
    case 'move':
      return <MoveDialog name={ask.name} onDone={answers.move} onClose={onClose} />;
    case 'delay':
      return (
        <DelayDialog
          doctor={ask.doctor}
          hasDelay={ask.hasDelay}
          answers={answers}
          onClose={onClose}
        />
      );
    case 'noShow':
      return (
        <AskOnce
          title={text('noShowAsk', { name: ask.name })}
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
