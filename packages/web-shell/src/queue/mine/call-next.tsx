// «التالي» of a doctor's own queue (slice A-05-15; moved here in A-07-11 so «دوري» and the open visit
// press the same one): names the number it calls, with «تراجع» for 8 s (I8), and asks once when the
// patient entered under a minute ago (I20). The answer is about the patients the question named: when
// somebody else is in the room or first by then, nothing is sent and the doctor is told.
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import type { QueueCard } from '../data.ts';
import { useQueueText } from '../text.ts';
import type { Board } from '../use-board.ts';
import type { MineRead, mineKey } from './mine-data.ts';
import { useMyQueueText } from './text.ts';

/** A press this soon after the patient entered is asked once (I20). */
const QUICK_MS = 60_000;

/** What the button says: who is called, or that the last visit ends. */
export function useNextLabel() {
  const text = useMyQueueText();
  return (card: QueueCard): string => {
    const first = card.waiting[0];
    if (first) return text('next', { number: first.ticketNumber ?? '—' });
    return card.inRoom ? text('finish') : text('nextPlain');
  };
}

interface Quick {
  card: QueueCard;
  seconds: number;
}

/** Whether «التالي» still ends the same visit and calls the same patient. */
const isSameAsk = (a: QueueCard, b: QueueCard) =>
  a.queueId === b.queueId &&
  a.inRoom?.appointmentId === b.inRoom?.appointmentId &&
  a.waiting[0]?.appointmentId === b.waiting[0]?.appointmentId;

export function useCallNext({
  board,
  queryKey,
  onCalled,
}: {
  board: Board;
  queryKey: ReturnType<typeof mineKey>;
  /** The queue moved: the card as it is after. */
  onCalled?: (card: QueueCard) => void;
}): { press: (read: MineRead, card: QueueCard) => void; question: ReactNode } {
  const words = useQueueText();
  const queryClient = useQueryClient();
  const [quick, setQuick] = useState<Quick | null>(null);
  const call = (target: QueueCard) => {
    void board
      .run(target.queueId, () => board.writes.next(target.queueId, target.version))
      .then((answer) => {
        if (!answer) return;
        if (answer.call) board.announce(target.queueId, answer.call);
        else if (answer.done?.ticketNumber) {
          board.toast.show({ title: words('finished', { number: answer.done.ticketNumber }) });
        }
        onCalled?.(answer.card);
      });
  };
  const press = (read: MineRead, card: QueueCard) => {
    const since = card.inRoom?.inRoomSince;
    // The server's clock at the press (the page renders only every 30 s).
    const pressed = Date.parse(read.mine.now) + (Date.now() - read.receivedAt);
    const elapsed = since ? pressed - Date.parse(since) : Number.POSITIVE_INFINITY;
    if (elapsed < QUICK_MS) setQuick({ card, seconds: Math.max(0, Math.round(elapsed / 1000)) });
    else call(card);
  };
  const question = quick && (
    <QuickAsk
      quick={quick}
      onClose={() => {
        setQuick(null);
      }}
      onConfirm={() => {
        setQuick(null);
        // The card held now: a live update while the question was open moved its version.
        const held = queryClient.getQueryData<MineRead>(queryKey)?.mine.card ?? quick.card;
        // The server refuses an older version only after a call, not after a reopened visit or a
        // new order: what the question said is compared here.
        if (isSameAsk(held, quick.card)) call(held);
        else board.toast.show({ title: words('stale'), type: 'warning' });
      }}
    />
  );
  return { press, question };
}

/** «إنهاء زيارة الرقم 12 بعد 40 ثانية؟» (I20). */
function QuickAsk({
  quick,
  onClose,
  onConfirm,
}: {
  quick: Quick;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const text = useMyQueueText();
  const { card, seconds } = quick;
  const inRoom = card.inRoom;
  const first = card.waiting[0];
  const next = first ? text('next', { number: first.ticketNumber ?? '—' }) : text('finish');
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AlertDialogContent
        tone="info"
        title={text('quickTitle', { number: inRoom?.ticketNumber ?? '—', seconds })}
        description={
          first
            ? text('quickBody', {
                name: inRoom?.patient.displayName ?? '',
                number: first.ticketNumber ?? '—',
              })
            : text('quickBodyFinish', { name: inRoom?.patient.displayName ?? '' })
        }
      >
        <AlertDialogCancel>{text('quickBack')}</AlertDialogCancel>
        <AlertDialogAction onAction={onConfirm}>{next}</AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}
