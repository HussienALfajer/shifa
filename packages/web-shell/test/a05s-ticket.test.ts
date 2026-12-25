// Slice A-05-16 part 1 (spec A-05 criteria 15, 22, 40, 41; contract row "«مراجع بدون موعد»
// Offline"): the ticket «مؤقت» is built from the device's store: the label by the branch's setting
// (the doctor with the room, the room alone, the doctor when no room), the number minted here
// («م17»), how many are ahead and the expected time of the offline day, the token's public page on
// this app's origin, and the roll's width (58 or 80). A number the device did not mint has none.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { localDay } from '../src/offline/local-day.ts';
import {
  deleteStore,
  enqueue,
  type OutboxEntry,
  openStore,
  putSnapshot,
  type StoredDay,
} from '../src/offline/store.ts';
import { labelOf, provisionalTicket, storedTicket } from '../src/offline/ticket.ts';
import { must } from './a03-support.ts';
import { at, E_BOOKED, E_FIRST, ROOM_3, SAMER, samerCard } from './a05-board-support.ts';
import { KEY, snapshot } from './a05o-support.ts';

const NOW = Date.parse(at('10:50'));
const TOKEN = 'p20261203AAAAAAAAAAAAAAAAAAAAAA';
const PLACE = { clinicName: 'عيادة الاختبار', branchName: 'الفرع', origin: 'https://clinic.test' };

function stored(width: '58' | '80' = '80', label: 'doctor_and_room' | 'room' = 'doctor_and_room') {
  const shot = snapshot();
  const day: StoredDay = {
    meta: {
      cursor: shot.cursor,
      date: shot.date,
      timeZone: shot.timeZone,
      snapshotNow: shot.now,
      snapshotAt: Date.parse(shot.now),
      deviceId: shot.deviceId,
      nextSnapshotAt: null,
      pulledNow: shot.now,
      pulledAt: Date.parse(shot.now),
    },
    cards: shot.cards,
    appointments: shot.appointments,
    patients: shot.patients,
    doctors: shot.doctors,
    rooms: shot.rooms,
    types: shot.types,
    settings: { ...shot.settings, branch: { ticketWidth: width, ticketLabel: label } },
    counters: shot.counters,
  };
  return day;
}

const arrival = (n = 17, token: string | null = TOKEN): OutboxEntry => ({
  seq: 1,
  command: {
    commandId: crypto.randomUUID(),
    type: 'arrive',
    payload: {
      appointmentId: E_BOOKED,
      provisionalTicketNumber: n,
      ...(token ? { provisionalToken: token } : {}),
    },
    deviceTime: at('10:45'),
  },
  view: { number: `م${String(n)}` },
  queuedAt: Date.parse(at('10:45')),
});

afterEach(async () => {
  await deleteStore(KEY);
});

describe('the label', () => {
  it('names the doctor with the room, the room alone, or the doctor when no room', () => {
    const card = samerCard();
    expect(labelOf(card, 'doctor_and_room')).toBe(`${SAMER.name} · ${ROOM_3.name}`);
    expect(labelOf(card, 'room')).toBe(ROOM_3.name);
    expect(labelOf({ ...card, room: null }, 'room')).toBe(SAMER.name);
  });
});

describe('the ticket «مؤقت»', () => {
  it('carries the minted number, the place in the offline day and the token’s page', () => {
    const outbox = [arrival()];
    const ticket = must(
      provisionalTicket(localDay(stored(), outbox, NOW), outbox, E_BOOKED, PLACE, NOW),
      'ticket',
    );
    expect(ticket).toMatchObject({
      clinicName: PLACE.clinicName,
      branchName: PLACE.branchName,
      label: `${SAMER.name} · ${ROOM_3.name}`,
      ticketNumber: 'م17',
      width: '80',
      url: `https://clinic.test/q/${TOKEN}`,
      provisional: true,
      copy: false,
      printedAt: new Date(NOW).toISOString(),
    });
    expect(typeof ticket.ahead).toBe('number');
    expect(ticket.expectedAt).not.toBeNull();
  });

  it('follows the branch’s width and label', () => {
    const outbox = [arrival()];
    const ticket = provisionalTicket(
      localDay(stored('58', 'room'), outbox, NOW),
      outbox,
      E_BOOKED,
      PLACE,
      NOW,
    );
    expect(ticket).toMatchObject({ width: '58', label: ROOM_3.name });
  });

  it('is none for a number the device did not mint, or without its token', () => {
    const outbox = [arrival()];
    expect(provisionalTicket(localDay(stored(), outbox, NOW), outbox, E_FIRST, PLACE)).toBeNull();
    const bare = [arrival(17, null)];
    expect(provisionalTicket(localDay(stored(), bare, NOW), bare, E_BOOKED, PLACE)).toBeNull();
  });

  it('invites to WhatsApp whom the day says never wrote to the clinic (A-09-06)', () => {
    const optIn = { link: 'https://wa.me/963000000000', phone: '+963000000000', keyword: 'اشتراك' };
    const outbox = [arrival()];
    const made = (invite: typeof optIn | null) => {
      const day = stored();
      day.patients = day.patients.map((p) => ({ ...p, optIn: invite }));
      return provisionalTicket(localDay(day, outbox, NOW), outbox, E_BOOKED, PLACE, NOW);
    };
    expect(made(optIn)?.optIn).toEqual(optIn);
    expect(made(null)?.optIn).toBeNull();
  });

  it('is read from the store right after the command was queued', async () => {
    const db = await openStore(KEY);
    await putSnapshot(db, snapshot());
    const { command, view } = arrival(18);
    await enqueue(db, command, view);
    const ticket = await storedTicket(db, E_BOOKED, PLACE, NOW);
    db.close();
    expect(ticket).toMatchObject({ ticketNumber: 'م18', provisional: true });
  });
});
