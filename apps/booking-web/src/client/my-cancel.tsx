'use client';
// Cancelling from «مواعيدي» (slice A-11a-05, drawing `A11My`: `cancelAsk`, `dayCancel`): asked once, sent with
// one id however often the line is lost.
import type { MyAppointment } from '@shifa/contracts';
import { Button, Callout, Dialog, DialogActions, DialogContent } from '@shifa/ui/booking';
import { useState } from 'react';
import { call, newId } from './call.ts';
import { doctorOf } from './facts.tsx';
import { text, whenOf } from './when.ts';

type Key = Parameters<typeof text>[0];
const WORDS = {
  time: ['cancelTitle', 'cancelBody', 'keepIt', 'cancelIt'],
  number: ['cancelNumberTitle', 'cancelNumberBody', 'keepNumber', 'cancelNumberIt'],
  request: ['cancelRequestTitle', 'cancelRequestBody', 'keepRequest', 'cancelRequest'],
} as const satisfies Record<string, readonly [Key, Key, Key, Key]>;

const REFUSED: Record<string, Key> = {
  too_late: 'tooLate',
  already_called: 'alreadyCalled',
  stale: 'changedMeanwhile',
  call_clinic: 'moveOff',
};

export function CancelDialog({
  of,
  open,
  onClose,
  onCancelled,
  onStale,
}: {
  of: MyAppointment;
  open: boolean;
  onClose: () => void;
  onCancelled: (next: MyAppointment) => void;
  onStale: () => void;
}) {
  const [commandId, setCommandId] = useState(newId);
  const [error, setError] = useState<Key | null>(null);
  const [busy, setBusy] = useState(false);
  const kind = of.state === 'waiting_approval' ? 'request' : of.queue === null ? 'time' : 'number';
  const [title, body, keep, go] = WORDS[kind];
  const send = async () => {
    setBusy(true);
    setError(null);
    const answer = await call<MyAppointment>('POST', `/patient/appointments/${of.id}/cancel`, {
      commandId,
      expectedUpdatedAt: of.updatedAt,
    });
    setBusy(false);
    if (answer.kind === 'ok') {
      onCancelled(answer.data);
      return;
    }
    if (answer.kind === 'lost') {
      setError('notSent');
      return;
    }
    setError(REFUSED[answer.error.code] ?? 'notSent');
    setCommandId(newId());
    onStale();
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setError(null);
          onClose();
        }
      }}
    >
      <DialogContent
        title={text(title)}
        description={[
          whenOf(of.branch.timeZone, of),
          doctorOf(of.doctor.name),
          of.person.name.given,
        ].join(' · ')}
        closeLabel={text('close')}
      >
        <p className="m-0 text-data leading-body">{text(body)}</p>
        {error !== null && (
          <div role="alert">
            <Callout tone="danger" icon="warning">
              {text(error)}
            </Callout>
          </div>
        )}
        <DialogActions>
          <Button
            onClick={() => {
              setError(null);
              onClose();
            }}
          >
            {text(keep)}
          </Button>
          <Button variant="danger" loading={busy} onClick={() => void send()}>
            {text(go)}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
