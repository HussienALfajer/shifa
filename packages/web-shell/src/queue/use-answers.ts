// The board's answers to its dialogs and to «حضر» (slice A-05-11): each sends its write through
// `useBoard` (the card drawn at once, a refusal said), then closes the dialog; «حضر» opens the
// ticket dialog with the arrival's ticket (A-05-07); the reprint opens the copy; the doctor's list
// is read and printed. The open dialog's target comes from `ask`. A-05-13: each write of
// criterion 22 carries its offline twin (queued offline or behind the outbox). A-05-16: an arrival
// queued offline opens its ticket «مؤقت», a number minted here reprints from the store, and the
// doctor's list prints from the offline day; a ticket printed online needs the network to reprint.
import type { Dispatch, SetStateAction } from 'react';
import { useSignedIn } from '../account/data.ts';
import { localList, offlineMarkOf, storedTicket, type TicketPlace } from '../offline/ticket.ts';
import { useClinicAppText } from '../patient-app/text.ts';
import type { QueueCard } from './data.ts';
import type { Ask, AskAnswers } from './dialogs.tsx';
import type { Printing } from './print-sheet.tsx';
import { untoldDelays } from './untold-delays.ts';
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
  /** The names and origin a ticket «مؤقت» prints (A-05-16); none on the doctor's own queue. */
  place?: TicketPlace,
): BoardAnswers {
  const { writes, write, twins, text, toast } = board;
  const appText = useClinicAppText();
  const offline = !board.offline.online;
  const done = () => {
    setAsk(null);
  };
  const target = ask !== null && 'id' in ask ? ask : null;
  const shown = () => (target ? cardOf(target.queueId) : undefined);
  const needsNetwork = () => {
    toast.show({ title: text('needsNetwork'), type: 'warning' });
  };
  const tenantId = useSignedIn()?.tenantId ?? '';
  /** Told or not, as far as this device knows: a write that got no answer may have told them. */
  const untold = (_: unknown, attempted: boolean) => {
    toast.show({ title: text(attempted ? 'delayUnsure' : 'delayUntold'), type: 'warning' });
  };
  const { db, local } = board.offline;
  const sendReprint = (appointmentId: string) => {
    void writes.ticket(appointmentId).then((result) => {
      if (result.kind === 'ok') {
        setPrinting({ kind: 'ticket', ticket: result.value, timeZone });
      } else board.refused('', result);
    });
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
          // The ticket «مؤقت» of the number just minted (A-05-16).
          if (!db || !place) return;
          void storedTicket(db, appointmentId, place).then((ticket) => {
            if (ticket) setAsk({ kind: 'ticket', name, ticket, timeZone });
          });
        },
      ).then((answer) => {
        if (answer) setAsk({ kind: 'ticket', name, ticket: answer.ticket, timeZone });
      });
    },
    reprint: (appointmentId) => {
      // Offline, a number minted here prints again «مؤقت» from the store (A-05-16).
      if (offline || local?.provisionalTickets.has(appointmentId)) {
        if (!db || !place) {
          needsNetwork();
          return;
        }
        void storedTicket(db, appointmentId, place).then((ticket) => {
          if (ticket) setPrinting({ kind: 'ticket', ticket: { ...ticket, copy: true }, timeZone });
          else if (offline) needsNetwork();
          else sendReprint(appointmentId);
        });
        return;
      }
      sendReprint(appointmentId);
    },
    printList: ({ queueId }) => {
      if (offline) {
        // The doctor's list from the offline day (A-05-16).
        const list = local ? localList(local, queueId) : null;
        if (local && list) setPrinting({ kind: 'list', list, offline: offlineMarkOf(local) });
        else needsNetwork();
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
        undefined,
        target.name,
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
    notHere: async () => {
      if (!target) return;
      // Which arrivals the patient recorded, only the server knows: never queued on the device.
      if (offline) {
        needsNetwork();
        return;
      }
      const { name, queueId, id } = target;
      const answer = await write(
        queueId,
        (env) => writes.undoArrival(id, board.versionOf(queueId), env),
        null,
      );
      if (answer) {
        toast.show({
          title: appText('arrivalUndone', { name }),
          description: appText('arrivalUndoneText'),
          type: 'success',
        });
      }
      done();
    },
    delay: async (delay) => {
      if (ask?.kind !== 'delay') return null;
      const { queueId } = ask;
      const card = cardOf(queueId);
      const notify = 'notify' in delay && delay.notify;
      const answer = await write(
        queueId,
        (env) => writes.setDelay(queueId, delay, env),
        card && twins
          ? twins.delay(
              card,
              'minutes' in delay ? { minutes: delay.minutes, reason: delay.reason } : delay,
            )
          : null,
        // Kept on this device: the board offers to tell them once it is sent (criterion "Offline").
        (view, attempted) => {
          if ('minutes' in delay) untoldDelays.add(tenantId, queueId, delay.minutes);
          if (notify) untold(view, attempted);
          else toast.show({ title: text('queuedOffline') });
        },
      );
      if (answer) untoldDelays.remove(tenantId, queueId);
      if (answer?.told) return { affectedCount: answer.affectedCount, told: answer.told };
      if (answer) toast.show({ title: text('delayAffected', { count: answer.affectedCount }) });
      done();
      return null;
    },
    clearDelay: async (notify) => {
      if (ask?.kind !== 'delay') return null;
      const card = cardOf(ask.queueId);
      const answer = await write(
        ask.queueId,
        (env) => writes.clearDelay(ask.queueId, notify, env),
        card && twins ? twins.clearDelay(card) : null,
        notify ? untold : undefined,
      );
      const told = answer?.told;
      if (told && told.automatic + told.manual + told.call > 0) {
        return { affectedCount: answer.affectedCount, told };
      }
      if (answer) toast.show({ title: text('delayCleared') });
      done();
      return null;
    },
  };
}
