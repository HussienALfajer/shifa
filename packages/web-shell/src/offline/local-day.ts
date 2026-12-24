// The offline day (slice A-05-13; spec A-05 criteria 5–9, 22, 24, 41): the store's rows as the
// last pull left them with the outbox applied on top, command by command in the order made
// (`apply.ts`), in the `QueueToday` shape the board draws (so `board-page.tsx` and QueueCard draw
// it unchanged). The card's state follows the clock; the summary is counted from the cards; the
// screens are unknown offline. Rows a pending command touched are listed (`pending`: appointment
// and queue ids, «بانتظار المزامنة»), and the numbers minted here kept apart («م17», «م-0012»).
// The order is the device's best guess: after sync the server's order replaces it (criterion 24).
import type { Schemas } from '@shifa/api-client-ts';
import { applyCommand, type DayState, entryOf } from './apply.ts';
import type { OutboxEntry, StoredCard, StoredDay, StoredPatient } from './store.ts';

export type LocalToday = Schemas['QueueToday'];
type Entry = Schemas['QueueEntry'];

export interface LocalDay {
  day: LocalToday;
  /** When the last pull's answer came (ms): the board's clock moves on from `day.now`. */
  receivedAt: number;
  /** Appointment and queue ids a pending command touched. */
  pending: ReadonlySet<string>;
  /** Appointment id → the ticket number minted on this device. */
  provisionalTickets: ReadonlyMap<string, number>;
  /** Patient id → the file number minted on this device. */
  provisionalFiles: ReadonlyMap<string, number>;
  /** Every appointment of today as an entry with its occurrence (the search reads them). */
  entries: ReadonlyMap<string, { entry: Entry; queueId: string | null }>;
  /** Today's charts (the search's names, phones and file numbers stay on the device). */
  patients: ReadonlyMap<string, StoredPatient>;
  /** The visit types and each doctor's walk-in rule (the walk-in's offline). */
  types: readonly Schemas['OfflineType'][];
  settings: StoredDay['settings'];
  /** The branch's doctors of today, and each appointment's doctor (a cancelled one too). */
  doctors: StoredDay['doctors'];
  doctorOfAppointment: ReadonlyMap<string, string>;
  /** Today's appointments with the outbox applied («فاتورة جديدة» lists their patients, A-06-13). */
  appointments: readonly StoredDay['appointments'][number][];
}

function stateAt(card: StoredCard, now: number): StoredCard['state'] {
  if (now < Date.parse(card.occurrence.start)) return 'before';
  if (now >= Date.parse(card.occurrence.end)) return 'ended';
  return 'live';
}

function summaryOf(cards: readonly StoredCard[]): LocalToday['summary'] {
  return {
    waiting: cards.reduce((n, c) => n + c.counts.waiting, 0),
    inRoom: cards.filter((c) => c.inRoom !== null).length,
    done: cards.reduce((n, c) => n + c.counts.done, 0),
    noShow: cards.reduce((n, c) => n + c.counts.noShow, 0),
    avgWaitMinutes: null,
  };
}

/** The branch's voice as the device keeps it; how the window sounds is known only online. */
function voiceOf(stored: StoredDay): Schemas['QueueToday']['voice'] {
  const kept = stored.meta.voice ?? null;
  return {
    enabled: kept !== null,
    mutedUntil: kept?.mutedUntil ?? null,
    mutedByName: null,
    windowSound: {
      state: 'unknown',
      percent: null,
      until: null,
      silentSince: null,
      packVersion: null,
    },
    window: kept,
  };
}

export function localDay(
  stored: StoredDay,
  outbox: readonly OutboxEntry[],
  now: number = Date.now(),
): LocalDay {
  const state: DayState = {
    cards: new Map(stored.cards.map((c) => [c.queueId, structuredClone(c)])),
    appointments: new Map(stored.appointments.map((a) => [a.id, a])),
    patients: new Map(stored.patients.map((p) => [p.id, p])),
    types: new Map(stored.types.map((t) => [t.id, t])),
    rooms: new Map(stored.rooms.map((r) => [r.id, r])),
    settings: stored.settings,
    registered: new Map(),
    pending: new Set(),
    provisionalTickets: new Map(),
    provisionalFiles: new Map(),
  };
  for (const queued of outbox) applyCommand(state, queued.command);
  const cards = stored.cards
    .map((c) => state.cards.get(c.queueId))
    .filter((c): c is StoredCard => c !== undefined)
    .map((c) => ({ ...c, state: stateAt(c, now) }));
  const entries = new Map<string, { entry: Entry; queueId: string | null }>();
  for (const card of cards) {
    for (const e of [card.inRoom, ...card.waiting, ...card.notArrived, ...card.exits]) {
      if (e) entries.set(e.appointmentId, { entry: e, queueId: card.queueId });
    }
  }
  for (const a of state.appointments.values()) {
    if (entries.has(a.id)) continue;
    const entry = entryOf(state, a.id);
    if (entry) entries.set(a.id, { entry, queueId: a.queueId });
  }
  return {
    day: {
      timeZone: stored.meta.timeZone,
      date: stored.meta.date,
      now: stored.meta.pulledNow,
      hasShiftsToday: cards.length > 0,
      cards,
      summary: summaryOf(cards),
      screens: [],
      ticketLabel: stored.settings.branch.ticketLabel,
      voice: voiceOf(stored),
    },
    receivedAt: stored.meta.pulledAt,
    pending: state.pending,
    provisionalTickets: state.provisionalTickets,
    provisionalFiles: state.provisionalFiles,
    entries,
    patients: state.patients,
    types: stored.types,
    settings: stored.settings,
    doctors: stored.doctors,
    doctorOfAppointment: new Map([...state.appointments.values()].map((a) => [a.id, a.memberId])),
    appointments: [...state.appointments.values()],
  };
}
