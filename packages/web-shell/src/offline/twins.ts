// Each board press's offline twin (slice A-05-13; the screen contract's offline command table):
// the command the outbox keeps when the press is queued, built from the card the board showed
// (so «التالي» names the patient it showed first, OD-176) with the payloads A-05-09 built: `next`
// with `appointmentId` and `doneAppointmentId`; `undo_no_show` its own type; an arrival with the
// ticket number and public token minted here (a slot shift takes a new number; a queue booking
// keeps its own). The outbox shows each with the number it acts on.
import type { Schemas } from '@shifa/api-client-ts';
import type { LocalDay } from './local-day.ts';
import { mintTicket, mintToken, ticketLabel } from './mint.ts';
import type { Twin } from './outbox.ts';
import type { OfflineDb } from './store.ts';

type Card = Schemas['QueueCard'];
type Entry = Schemas['QueueEntry'];
type DelayReason = Schemas['QueueDelayReason'];

export type DelayChange =
  | { minutes: number; reason: DelayReason }
  | { started: true; reason?: DelayReason };

const entryIn = (card: Card, id: string) =>
  [card.inRoom, ...card.waiting, ...card.notArrived, ...card.exits].find(
    (e) => e?.appointmentId === id,
  ) ?? undefined;

export function makeTwins(db: OfflineDb, local: LocalDay) {
  /** «م17» for a number minted here, else the number itself. */
  const label = (e: Entry | null | undefined): string | null => {
    if (!e) return null;
    const minted = local.provisionalTickets.get(e.appointmentId);
    if (minted !== undefined) return ticketLabel(minted);
    return e.ticketNumber === null ? null : String(e.ticketNumber);
  };
  const on = (card: Card, id: string) => label(entryIn(card, id) ?? local.entries.get(id)?.entry);
  const entryTwin = (
    type: Twin['type'],
    card: Card,
    id: string,
    extra: Twin['payload'] = {},
  ): Twin => ({
    type,
    payload: { appointmentId: id, ...extra },
    view: { number: on(card, id) },
  });

  return {
    next: (card: Card): Twin => ({
      type: 'next',
      payload: {
        queueId: card.queueId,
        appointmentId: card.waiting[0]?.appointmentId ?? null,
        doneAppointmentId: card.inRoom?.appointmentId ?? null,
      },
      view: { number: label(card.waiting[0] ?? card.inRoom) },
    }),
    call: (card: Card, id: string) => entryTwin('call', card, id),
    recall: (card: Card): Twin => ({
      type: 'recall',
      payload: { queueId: card.queueId },
      view: { number: label(card.inRoom) },
    }),
    reopen: (card: Card, id: string) => entryTwin('reopen', card, id),
    back: (card: Card, id: string) => entryTwin('back_to_waiting', card, id),
    /** `arrived`: the patient shown waiting has left (the server refuses it otherwise). */
    noShow: (card: Card, id: string) =>
      entryTwin(
        'no_show',
        card,
        id,
        entryIn(card, id)?.status === 'waiting' ? { arrived: true } : {},
      ),
    emergency: (card: Card, id: string, reason: Schemas['EmergencyReason']) =>
      entryTwin('emergency', card, id, { reason }),
    move: (card: Card, id: string, to: Schemas['QueueMoveTo']) =>
      entryTwin('move', card, id, { to }),
    delay: (card: Card, delay: DelayChange): Twin => ({
      type: 'delay',
      payload: { queueId: card.queueId, ...delay },
      view: { number: null },
    }),
    clearDelay: (card: Card): Twin => ({
      type: 'clear_delay',
      payload: { queueId: card.queueId },
      view: { number: null },
    }),
    room: (card: Card, roomId: string | null): Twin => ({
      type: 'room',
      payload: { queueId: card.queueId, roomId },
      view: { number: null },
    }),
    /** «حضر» (or the undo of a no-show) with the number and token minted for its ticket. */
    arrive: (pressed: Card, id: string) => async (): Promise<Twin> => {
      // From the search the patient may be of the doctor's other shift: its own queue numbers it.
      const queueId = local.entries.get(id)?.queueId;
      const card = local.cards.find((c) => c.queueId === queueId) ?? pressed;
      const entry = entryIn(card, id) ?? local.entries.get(id)?.entry;
      // Marked a no-show while waiting: undone, the ticket in the patient's hand holds.
      const holds = Boolean(entry?.arrivedAt) && entry?.ticketNumber !== null;
      const minted =
        card.occurrence.mode === 'slot' && !holds ? await mintTicket(db, card.queueId) : undefined;
      return {
        type: entry?.status === 'no_show' ? 'undo_no_show' : 'arrive',
        payload: {
          appointmentId: id,
          ...(minted === undefined ? {} : { provisionalTicketNumber: minted }),
          provisionalToken: mintToken(local.day.date),
        },
        view: { number: minted === undefined ? label(entry) : ticketLabel(minted) },
      };
    },
  };
}

export type Twins = ReturnType<typeof makeTwins>;
