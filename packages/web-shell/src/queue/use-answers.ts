// The board's answers to its dialogs and to «حضر» (slice A-05-11): each sends its write through
// `useBoard` (the card drawn at once, a refusal said), then closes the dialog; «حضر» opens the
// ticket dialog with the arrival's ticket (A-05-07); the reprint opens the copy; the doctor's list
// is read and printed. The open dialog's target comes from `ask`.
import type { Dispatch, SetStateAction } from 'react';
import type { Ask, AskAnswers } from './dialogs.tsx';
import type { Printing } from './print-sheet.tsx';
import type { Board } from './use-board.ts';

export interface BoardAnswers extends AskAnswers {
  arrive: (queueId: string, appointmentId: string, name: string) => void;
  reprint: (appointmentId: string) => void;
  printList: (card: { queueId: string }) => void;
}

export function useBoardAnswers(
  board: Board,
  ask: Ask | null,
  setAsk: Dispatch<SetStateAction<Ask | null>>,
  setPrinting: Dispatch<SetStateAction<Printing | null>>,
  timeZone: string,
): BoardAnswers {
  const { writes, run, text, toast } = board;
  const done = () => {
    setAsk(null);
  };
  const target = ask !== null && 'id' in ask ? ask : null;
  const onEntry = async (send: (id: string) => Promise<unknown>) => {
    if (!target) return;
    await send(target.id);
    done();
  };

  return {
    arrive: (queueId, appointmentId, name) => {
      void run(queueId, () => writes.arrive(appointmentId)).then((answer) => {
        if (answer) setAsk({ kind: 'ticket', name, ticket: answer.ticket, timeZone });
      });
    },
    reprint: (appointmentId) => {
      void writes.ticket(appointmentId).then((result) => {
        if (result.kind === 'ok') {
          setPrinting({ kind: 'ticket', ticket: result.value, timeZone });
        } else board.refused('', result);
      });
    },
    printList: ({ queueId }) => {
      void writes.list(queueId).then((result) => {
        if (result.kind === 'ok') setPrinting({ kind: 'list', list: result.value });
        else toast.show({ title: text('printFailed'), type: 'error' });
      });
    },
    print: () => {
      if (ask?.kind === 'ticket') {
        setPrinting({ kind: 'ticket', ticket: ask.ticket, timeZone: ask.timeZone });
      }
      done();
    },
    emergency: (reason) =>
      onEntry((id) => run(target?.queueId ?? '', () => writes.emergency(id, reason))),
    move: (to) =>
      onEntry((id) =>
        run(target?.queueId ?? '', () =>
          writes.move(id, to, board.versionOf(target?.queueId ?? '')),
        ),
      ),
    noShow: () => onEntry((id) => run(target?.queueId ?? '', () => writes.noShow(id))),
    back: () => onEntry((id) => run(target?.queueId ?? '', () => writes.backToWaiting(id))),
    delay: async (delay) => {
      if (ask?.kind !== 'delay') return;
      const answer = await run(ask.queueId, () => writes.setDelay(ask.queueId, delay));
      if (answer) toast.show({ title: text('delayAffected', { count: answer.affectedCount }) });
      done();
    },
    clearDelay: async () => {
      if (ask?.kind !== 'delay') return;
      const answer = await run(ask.queueId, () => writes.clearDelay(ask.queueId));
      if (answer) toast.show({ title: text('delayCleared') });
      done();
    },
  };
}
