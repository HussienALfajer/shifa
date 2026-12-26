// What the device prints offline (slice A-05-16; spec A-05 criteria 15, 22, 40, 41; contract rows
// "«مراجع بدون موعد» Offline" and "Print the doctor's list"): the ticket «مؤقت» of a number minted
// here, and the A4 lists of the branch's day, both read from the device's store (the offline day
// with the outbox on top). The ticket follows the branch's settings as the server's does (the
// label: the doctor with the room, or the room alone; the doctor when no room; the roll's width),
// with the minted «م17», the place and expected time of the offline day, the device's time, and the
// public page of the token minted with the number (`/q/<token>` on this app's origin, A-05-12).
import type { QueueList, QueueTicket } from '../queue/data.ts';
import { type LocalDay, localDay } from './local-day.ts';
import { ticketLabel } from './mint.ts';
import { type OfflineDb, type OutboxEntry, pendingCommands, readStored } from './store.ts';

/** A ticket as printed: the server's, or one of the device («م17»). */
export type PrintTicket = Omit<QueueTicket, 'ticketNumber'> & { ticketNumber: number | string };

export interface TicketPlace {
  clinicName: string;
  branchName: string;
  /** This app's origin: the QR opens `<origin>/q/<token>`. */
  origin: string;
}

type Card = LocalDay['day']['cards'][number];

/** The label by the branch's setting (the server's `labelOf`, A-05-07). */
export function labelOf(card: Card, rule: LocalDay['settings']['branch']['ticketLabel']): string {
  const room = card.room?.name ?? null;
  if (room === null) return card.doctor.name;
  return rule === 'doctor_and_room' ? `${card.doctor.name} · ${room}` : room;
}

/** The token minted with the appointment's number: the last arrival or walk-in naming it. */
function tokenOf(outbox: readonly OutboxEntry[], appointmentId: string): string | null {
  let token: string | null = null;
  for (const { command } of outbox) {
    const p = command.payload;
    const names =
      command.type === 'add_walk_in'
        ? command.commandId === appointmentId
        : (command.type === 'arrive' || command.type === 'undo_no_show') &&
          p.appointmentId === appointmentId;
    if (names && typeof p.provisionalToken === 'string') token = p.provisionalToken;
  }
  return token;
}

/**
 * The ticket «مؤقت» of an appointment whose number was minted on this device; null when it has no
 * such number (a ticket printed online is reprinted by the server, with the network).
 */
export function provisionalTicket(
  local: LocalDay,
  outbox: readonly OutboxEntry[],
  appointmentId: string,
  place: TicketPlace,
  at: number = Date.now(),
): PrintTicket | null {
  const minted = local.provisionalTickets.get(appointmentId);
  const found = local.entries.get(appointmentId);
  const token = tokenOf(outbox, appointmentId);
  if (minted === undefined || !found || token === null) return null;
  const card = local.cards.find((c) => c.queueId === found.queueId);
  if (!card) return null;
  const waiting = found.entry.status === 'waiting';
  return {
    clinicName: place.clinicName,
    branchName: place.branchName,
    label: labelOf(card, local.settings.branch.ticketLabel),
    ticketNumber: ticketLabel(minted),
    ahead: waiting ? found.entry.ahead : null,
    expectedAt: waiting ? found.entry.expectedAt : null,
    printedAt: new Date(at).toISOString(),
    width: local.settings.branch.ticketWidth,
    url: `${place.origin}/q/${token}`,
    provisional: true,
    copy: false,
    // Who is not on the device's day (a walk-in it has not read) gets a ticket without it.
    optIn: local.patients.get(found.entry.patient.id)?.optIn ?? null,
  };
}

/**
 * The ticket «مؤقت» read from the store now (just after a command was queued, before the provider
 * read the store again); null as `provisionalTicket`, or once the outbox was sent.
 */
export async function storedTicket(
  db: OfflineDb,
  appointmentId: string,
  place: TicketPlace,
  at: number = Date.now(),
): Promise<PrintTicket | null> {
  const [stored, outbox] = await Promise.all([readStored(db), pendingCommands(db)]);
  if (!stored) return null;
  return provisionalTicket(localDay(stored, outbox, at), outbox, appointmentId, place, at);
}

/** This app's origin and the clinic's and branch's names. */
export const placeHere = (names: { clinicName: string; branchName: string }): TicketPlace => ({
  ...names,
  origin: globalThis.location.origin,
});

/** The number as shown on the device: «م17» when minted here. */
export const shownNumber = (local: LocalDay, appointmentId: string, n: number | null) => {
  const minted = local.provisionalTickets.get(appointmentId);
  return minted === undefined ? n : ticketLabel(minted);
};

/** A list printed offline: the numbers as the device shows them, and when. */
export interface OfflineMark {
  shown: (entry: QueueList['entries'][number]) => string | number | null;
  at: string;
}

export const offlineMarkOf = (local: LocalDay, at: number = Date.now()): OfflineMark => ({
  shown: (e) => shownNumber(local, e.appointmentId, e.ticketNumber),
  at: new Date(at).toISOString(),
});

/** A doctor's list of the offline day, in the A4 sheet's shape (every status, as the card shows). */
export function localList(local: LocalDay, queueId: string): QueueList | null {
  const card = local.cards.find((c) => c.queueId === queueId);
  if (!card) return null;
  const entries = [card.inRoom, ...card.waiting, ...card.notArrived, ...card.exits].flatMap((e) =>
    e ? [e] : [],
  );
  return {
    queueId,
    timeZone: local.day.timeZone,
    doctor: card.doctor,
    occurrence: card.occurrence,
    entries,
  };
}

/** Every doctor's lists of the branch's offline day, one a shift (criterion 22; the A4 day list). */
export const dayLists = (local: LocalDay): QueueList[] =>
  local.cards.flatMap((c) => {
    const list = localList(local, c.queueId);
    return list ? [list] : [];
  });
