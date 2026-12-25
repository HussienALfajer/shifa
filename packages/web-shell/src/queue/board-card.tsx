// One doctor's card on «الدور اليوم» (slice A-05-11): QueueCard from @shifa/ui fed by `cardView`,
// with each press sent through the board (`useBoard`) and the sentence a refusal left above it
// (the other device's call, a refused arrival). Read only (accountant, support) shows no action.
import {
  CallConfirm,
  Callout,
  QueueCard,
  type QueueCardAction,
  type QueueRowAction,
} from '@shifa/ui';
import { wallClock } from '../appointments/time.ts';
import { useKeptAppointments, withVitals } from '../clinical/vitals/queue-vitals.tsx';
import type { QueueCard as Card, QueueEntry, QueueToday } from './data.ts';
import type { Ask } from './dialogs.tsx';
import { unheardOf } from './heard.ts';
import { UntoldDelay } from './untold-delay.tsx';
import type { Board } from './use-board.ts';
import { cardView, hoursOf, isEnded, type OfflineMarks, type ViewClock } from './view.ts';
import { callNoticeText } from './voice-alert.tsx';

export interface CardActions {
  /** «التالي» of this card (also F1–F4). */
  next: (card: Card) => void;
  /** «إعادة نداء», also from the notice «لم يؤكَّد سماع النداء». */
  recall: (card: Card) => void;
  arrive: (card: Card, id: string) => void;
  /** «إعادة طباعة التذكرة»: the copy of the ticket (`GET /queue/entries/:id/ticket`). */
  reprint: (id: string) => void;
  ask: (ask: Ask) => void;
  walkIn: (doctorMemberId: string) => void;
  printList: (card: Card) => void;
  /** «العلامات الحيوية» of a patient here; undefined for who records none (A-07-12). */
  vitals: ((entry: QueueEntry) => void) | undefined;
}

export function BoardCard({
  card,
  index,
  clock,
  board,
  readOnly,
  rooms,
  actions,
  marks,
  sound,
}: {
  card: Card;
  index: number;
  clock: ViewClock;
  board: Board;
  /** Offline: the rows waiting to sync and the numbers minted on this device (A-05-13). */
  marks?: OfflineMarks | undefined;
  /** The day with its screens, which says why a call was not heard; null offline (A-10-04). */
  sound: QueueToday | null;
  readOnly: boolean;
  rooms: readonly { value: string; label: string }[];
  actions: CardActions;
}) {
  const { text, writes, write, twins, announce, toast } = board;
  const keptVitals = useKeptAppointments();
  const shown = cardView(card, clock, text, marks);
  const view = actions.vitals ? withVitals(shown, card, marks?.pending, keptVitals) : shown;
  const entryName = (id: string) =>
    [...card.waiting, card.inRoom, ...card.notArrived, ...card.exits].find(
      (e) => e?.appointmentId === id,
    )?.patient.displayName ?? '';
  const notice = board.notices[card.queueId];
  const unheard = sound ? unheardOf(card, clock.now) : null;
  const recall = () => {
    actions.recall(card);
  };

  const onRowAction = (action: QueueRowAction, id: string) => {
    const name = entryName(id);
    const queueId = card.queueId;
    switch (action) {
      case 'call':
        void write(
          queueId,
          (env) => writes.callEntry(id, card.version, env),
          twins?.call(card, id) ?? null,
          (v) => {
            toast.show({ title: text('calledOffline', { number: v.number ?? '' }) });
          },
        ).then((answer) => {
          if (answer?.call) announce(queueId, answer.call);
        });
        return;
      case 'urgent':
        actions.ask({ kind: 'emergency', queueId, id, name });
        return;
      case 'move':
        actions.ask({ kind: 'move', queueId, id, name });
        return;
      case 'skip':
        void write(
          queueId,
          (env) => writes.move(id, 'skip', card.version, env),
          twins?.move(card, id, 'skip') ?? null,
        );
        return;
      case 'no-show':
        actions.ask({ kind: 'noShow', queueId, id, name });
        return;
      case 'ticket':
        actions.reprint(id);
        return;
    }
  };

  const onCardAction = (action: QueueCardAction) => {
    switch (action) {
      case 'walk-in':
        actions.walkIn(card.doctor.memberId);
        return;
      case 'delay':
        actions.ask({
          kind: 'delay',
          queueId: card.queueId,
          doctor: card.doctor.name,
          hours: hoursOf(card, clock.timeZone),
          timeZone: clock.timeZone,
          hasDelay: card.delay !== null,
          told: (card.delay?.told ?? null) !== null,
          minutes: card.delay?.minutes ?? null,
          reason: card.delay?.reason ?? null,
        });
        return;
      case 'back-to-waiting':
        if (card.inRoom) {
          actions.ask({
            kind: 'back',
            queueId: card.queueId,
            id: card.inRoom.appointmentId,
            name: card.inRoom.patient.displayName,
          });
        }
        return;
      case 'print':
        actions.printList(card);
        return;
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {notice !== undefined && (
        <Callout tone="warning" data-testid="queue-card-notice">
          {notice}
        </Callout>
      )}
      <UntoldDelay
        card={card}
        board={board}
        onTell={() => {
          onCardAction('delay');
        }}
      />
      <QueueCard
        {...view}
        headingLevel={2}
        readOnly={readOnly}
        busy={board.busy.has(card.queueId)}
        shortcut={index < 4 && !readOnly && !isEnded(card) ? `F${String(index + 1)}` : undefined}
        rooms={rooms}
        onRoomChange={(roomId) => {
          const room = rooms.find((r) => r.value === roomId)?.label;
          const said = () => {
            if (room) toast.show({ title: text('roomSet', { doctor: card.doctor.name, room }) });
          };
          void write(
            card.queueId,
            (env) => writes.setRoom(card.queueId, roomId, env),
            twins?.room(card, roomId) ?? null,
            said,
          ).then((answer) => {
            if (answer) said();
          });
        }}
        onNext={() => {
          actions.next(card);
        }}
        onRecall={recall}
        callNotice={
          sound &&
          unheard && (
            <CallConfirm
              text={callNoticeText(unheard, sound, text)}
              actionPlace="below"
              actionSize="md"
              recall={
                readOnly || isEnded(card)
                  ? undefined
                  : {
                      label: text('recallNumber', { number: unheard.number }),
                      onClick: recall,
                      loading: board.busy.has(card.queueId),
                    }
              }
            />
          )
        }
        onEditDelay={() => {
          onCardAction('delay');
        }}
        onArrive={(id) => {
          actions.arrive(card, id);
        }}
        onUndoNoShow={(id) => {
          actions.arrive(card, id);
        }}
        onNotHere={(id) => {
          const entry = card.waiting.find((e) => e.appointmentId === id);
          if (!entry?.arrivedAt) return;
          actions.ask({
            kind: 'notHere',
            queueId: card.queueId,
            id,
            name: entry.patient.displayName,
            time: wallClock(entry.arrivedAt, clock.timeZone),
            number: entry.ticketNumber === null ? null : String(entry.ticketNumber),
          });
        }}
        onRowAction={onRowAction}
        onCardAction={onCardAction}
        onVitals={(id) => {
          const entry = [card.inRoom, ...card.waiting].find((e) => e?.appointmentId === id);
          if (entry) actions.vitals?.(entry);
        }}
      />
    </div>
  );
}
