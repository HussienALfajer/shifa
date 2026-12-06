// The board's answers to its dialogs and to «حضر» (slice A-05-11): each sends its write through
// `useBoard` (the card drawn at once, a refusal said), then closes the dialog; «حضر» opens the
// ticket dialog with the arrival's ticket (A-05-07); the reprint opens the copy; the doctor's list
// is read and printed. The open dialog's target comes from `ask`. A-05-13: each write of
// criterion 22 carries its offline twin (queued offline or behind the outbox); the reprint and the
// doctor's list need the network and say so offline.
import type { Dispatch, SetStateAction } from 'react';
import type { QueueCard } from './data.ts';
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
  /** The card the board shows now (the twins are built from it). */
  cardOf: (queueId: string) => QueueCard | undefined,
): BoardAnswers {
  const { writes, write, twins, text, toast } = board;
  const offline = !board.offline.online;
  const done = () => {
    setAsk(null);
  };
  const target = ask !== null && 'id' in ask ? ask : null;
  const shown = () => (target ? cardOf(target.queueId) : undefined);
  const needsNetwork = () => {
    toast.show({ title: text('needsNetwork'), type: 'warning' });
  };

  return {
    arrive: (queueId, appointmentId, name) => {
      const card = cardOf(queueId);
      void write(
        queueId,
        (env) => writes.arrive(appointmentId, env),
        card && twins ? twins.arrive(card, appointmentId) : null,
        (view) => {
          toast.show({
            title: text('arrivedOffline', { name, number: view.number ?? '—' }),
            type: 'success',
          });
        },
      ).then((answer) => {
        if (answer) setAsk({ kind: 'ticket', name, ticket: answer.ticket, timeZone });
      });
    },
    reprint: (appointmentId) => {
      if (offline) {
        needsNetwork();
        return;
      }
      void writes.ticket(appointmentId).then((result) => {
        if (result.kind === 'ok') {
          setPrinting({ kind: 'ticket', ticket: result.value, timeZone });
        } else board.refused('', result);
      });
    },
    printList: ({ queueId }) => {
      if (offline) {
        needsNetwork();
        return;
      }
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
    emergency: async (reason) => {
      const card = shown();
      if (!target) return;
      await write(
        target.queueId,
        (env) => writes.emergency(target.id, reason, env),
        card && twins ? twins.emergency(card, target.id, reason) : null,
      );
      done();
    },
    move: async (to) => {
      const card = shown();
      if (!target) return;
      await write(
        target.queueId,
        (env) => writes.move(target.id, to, board.versionOf(target.queueId), env),
        card && twins ? twins.move(card, target.id, to) : null,
      );
      done();
    },
    noShow: async () => {
      const card = shown();
      if (!target) return;
      await write(
        target.queueId,
        (env) => writes.noShow(target.id, env),
        card && twins ? twins.noShow(card, target.id) : null,
      );
      done();
    },
    back: async () => {
      const card = shown();
      if (!target) return;
      await write(
        target.queueId,
        (env) => writes.backToWaiting(target.id, env),
        card && twins ? twins.back(card, target.id) : null,
      );
      done();
    },
    delay: async (delay) => {
      if (ask?.kind !== 'delay') return;
      const card = cardOf(ask.queueId);
      const answer = await write(
        ask.queueId,
        (env) => writes.setDelay(ask.queueId, delay, env),
        card && twins ? twins.delay(card, delay) : null,
      );
      if (answer) toast.show({ title: text('delayAffected', { count: answer.affectedCount }) });
      done();
    },
    clearDelay: async () => {
      if (ask?.kind !== 'delay') return;
      const card = cardOf(ask.queueId);
      const answer = await write(
        ask.queueId,
        (env) => writes.clearDelay(ask.queueId, env),
        card && twins ? twins.clearDelay(card) : null,
      );
      if (answer) toast.show({ title: text('delayCleared') });
      done();
    },
  };
}
