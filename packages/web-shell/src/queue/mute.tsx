// «اكتم الصوت» (slice A-10-04; spec A-10 criterion 41; drawing `A10Board` state `muteAsk`): the
// branch's screens stop speaking for a while and go on showing the numbers; the sound comes back by
// itself, or with «أعد الصوت الآن». For who runs the whole board, never a doctor held to their own
// queue (the server answers those 403).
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
import type { MuteFor } from './data.ts';
import { useQueueText } from './text.ts';
import type { Board } from './use-board.ts';

const CHOICES = ['15', '30', '60', 'day'] as const;
type Choice = (typeof CHOICES)[number];

const muteOf = (choice: Choice): MuteFor =>
  choice === 'day' ? { restOfDay: true } : { minutes: Number(choice) };

export interface Mute {
  /** The dialog is open. */
  asking: boolean;
  busy: boolean;
  ask: () => void;
  close: () => void;
  send: (how: MuteFor) => Promise<void>;
}

export function useMute(board: Board, branchId: string): Mute {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  return {
    asking,
    busy,
    ask: () => {
      setAsking(true);
    },
    close: () => {
      setAsking(false);
    },
    send: async (how) => {
      setBusy(true);
      const result = await board.writes.mute(branchId, how);
      if (result.kind === 'refused' && result.code === 'voice_off') {
        board.toast.show({ title: board.text('voiceOffNow'), type: 'warning' });
      } else board.refused('', result);
      if (result.kind !== 'noAnswer') {
        await board.refetch();
        setAsking(false);
      }
      setBusy(false);
    },
  };
}

export function MuteDialog({ mute, branchName }: { mute: Mute; branchName: string }) {
  const text = useQueueText();
  const [choice, setChoice] = useState<Choice>('15');
  const label = (c: Choice) =>
    c === 'day'
      ? text('muteDay')
      : c === '60'
        ? text('muteHour')
        : text('muteMinutes', { minutes: c });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) mute.close();
      }}
    >
      <DialogContent title={text('muteTitle')} description={text('muteBody')}>
        <RadioGroup
          label={text('muteFor')}
          orientation="horizontal"
          value={choice}
          onValueChange={(value) => {
            const next = CHOICES.find((c) => c === value);
            if (next) setChoice(next);
          }}
        >
          {CHOICES.map((c) => (
            <Radio key={c} value={c}>
              {label(c)}
            </Radio>
          ))}
        </RadioGroup>
        <p className="m-0 text-caption text-text-muted">
          {text('muteScope', { branch: branchName })}
        </p>
        <DialogActions>
          <DialogClose>{text('cancel')}</DialogClose>
          <Button
            variant="primary"
            loading={mute.busy}
            onClick={() => void mute.send(muteOf(choice))}
          >
            {text('mute')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
