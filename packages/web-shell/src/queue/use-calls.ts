// The board's two calls (slice A-05-11; split from the page in A-10-04): «التالي», also from F1–F4
// for the first four cards (I7), and «إعادة نداء», pressed on the card, in its notice «لم يؤكَّد
// سماع النداء» or in the alert above the cards.
import { useCallback, useEffect } from 'react';
import type { QueueCard, QueueToday } from './data.ts';
import type { Board } from './use-board.ts';
import { isEnded } from './view.ts';

const KEYS = ['F1', 'F2', 'F3', 'F4'] as const;

export interface Calls {
  next: (card: QueueCard) => void;
  recall: (card: QueueCard) => void;
}

/** `keys`: the day F1–F4 call from; null while they rest (read only, a dialog open). */
export function useCalls(board: Board, keys: QueueToday | null): Calls {
  const { text } = board;
  const next = useCallback(
    (card: QueueCard) => {
      void board
        .write(
          card.queueId,
          (env) => board.writes.next(card.queueId, card.version, env),
          board.twins?.next(card) ?? null,
          (view) => {
            board.toast.show({
              title: view.number
                ? text('calledOffline', { number: view.number })
                : text('nobodyWaitingOffline'),
            });
          },
        )
        .then((answer) => {
          if (!answer) return;
          if (answer.call) board.announce(card.queueId, answer.call);
          else if (answer.done?.ticketNumber) {
            board.toast.show({ title: text('finished', { number: answer.done.ticketNumber }) });
          }
        });
    },
    [board, text],
  );

  const recall = (card: QueueCard) => {
    const said = (number: string | number) => {
      board.toast.show({ title: text('recalledToast', { number }) });
    };
    void board
      .write(
        card.queueId,
        (env) => board.writes.recall(card.queueId, env),
        board.twins?.recall(card) ?? null,
        (view) => {
          said(view.number ?? '');
        },
      )
      .then((answer) => {
        if (answer) said(answer.call.ticketNumber);
      });
  };

  useEffect(() => {
    if (!keys) return;
    const onKey = (event: KeyboardEvent) => {
      // A held key repeats: only the first press calls (each repeat would call the next patient).
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      const index = KEYS.indexOf(event.key as (typeof KEYS)[number]);
      if (index < 0) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      const card = keys.cards[index];
      if (!card || isEnded(card) || (card.inRoom === null && card.waiting.length === 0)) return;
      if (board.busy.has(card.queueId)) return;
      event.preventDefault();
      next(card);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [keys, board.busy, next]);

  return { next, recall };
}
