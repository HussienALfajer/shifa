// Slice A-05-13 part 2 (spec A-05 criteria 5–9, 22, 24, 41): the offline day is the store's rows
// (the server's as the last pull left them) with the outbox applied on top, one small handler per
// command type, in the order made. Placement is the device's best guess (the server's order
// replaces it at sync): an arrival by slot time (more than 10 min late: by arrival) or by queue
// number; a walk-in by the doctor's rule counted on the visible list (after every N booked, or by
// arrival); «التالي» finishes the patient in the room and calls the first waiting one (nobody
// waiting: it only ends the visit); a recall counts; back to waiting goes first; an emergency goes
// to the top; a move is applied as pressed; a no-show and its undo. Rows touched by a pending
// command are marked, provisional numbers kept apart («م17»).
import { describe, expect, it } from 'vitest';
import { localDay } from '../src/offline/local-day.ts';
import type { OutboxEntry, StoredDay } from '../src/offline/store.ts';
import { must } from './a03-support.ts';
import { AID } from './a04-support.ts';
import {
  at,
  type Card,
  DIMA,
  E_BOOKED,
  E_FIRST,
  E_GONE,
  E_IN_ROOM,
  E_LATE,
  E_SECOND,
  entry,
  FOLLOW,
  Q_DIMA,
  Q_SAMER,
  SAMER,
} from './a05-board-support.ts';
import { snapshot } from './a05o-support.ts';
import { NEW_PHONE } from './a05w-support.ts';

/** 10:50 in Damascus. */
const NOW = Date.parse(at('10:50'));

function stored(): StoredDay {
  const shot = snapshot();
  return {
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
    settings: shot.settings,
    counters: shot.counters,
  };
}

let seq = 0;
function queued(
  type: OutboxEntry['command']['type'],
  payload: OutboxEntry['command']['payload'],
  time = '10:45',
): OutboxEntry {
  seq += 1;
  return {
    seq,
    command: { commandId: crypto.randomUUID(), type, payload, deviceTime: at(time) },
    view: { number: null },
    queuedAt: Date.parse(at(time)),
  };
}

const card = (day: ReturnType<typeof localDay>, queueId = Q_SAMER): Card => {
  const found = day.day.cards.find((c) => c.queueId === queueId);
  if (!found) throw new Error('card');
  return found;
};
const waitingIds = (c: Card) => c.waiting.map((e) => e.appointmentId);

describe('the stored day alone', () => {
  it('is the server’s cards with the clock’s state and the summary counted', () => {
    const day = localDay(stored(), [], NOW);
    expect(day.day.cards.map((c) => c.queueId)).toEqual([Q_SAMER, Q_DIMA]);
    expect(card(day, Q_DIMA).state).toBe('before');
    expect(day.day.summary).toMatchObject({ waiting: 2, inRoom: 1, done: 9, noShow: 1 });
    expect(day.day.screens).toEqual([]);
    expect(day.pending.size).toBe(0);
  });
});

describe('an arrival offline', () => {
  it('in a slot shift goes by its time, with the provisional number and the pending mark', () => {
    // Booked 11:00; the waiting are 13 (emergency, 10:15) and 14 (walk-in, arrived 10:20).
    const day = localDay(
      stored(),
      [queued('arrive', { appointmentId: E_BOOKED, provisionalTicketNumber: 15 })],
      NOW,
    );
    const c = card(day);
    expect(waitingIds(c)).toEqual([E_FIRST, E_SECOND, E_BOOKED]);
    const arrived = c.waiting.find((e) => e.appointmentId === E_BOOKED);
    expect(arrived?.status).toBe('waiting');
    expect(arrived?.ticketNumber).toBe(15);
    expect(arrived?.arrivedAt).toBe(at('10:45'));
    expect(c.notArrived.map((e) => e.appointmentId)).toEqual([E_LATE]);
    expect(c.counts.waiting).toBe(3);
    expect(day.pending.has(E_BOOKED)).toBe(true);
    expect(day.provisionalTickets.get(E_BOOKED)).toBe(15);
  });

  it('more than 10 minutes late is placed by its arrival', () => {
    const late: Card = {
      ...must(stored().cards[0], 'card'),
      waiting: [
        entry(E_FIRST, 'أ', {
          status: 'waiting',
          ticketNumber: 13,
          slotStart: at('10:40'),
          arrivedAt: at('10:38'),
        }),
      ],
    };
    const base = { ...stored(), cards: [late, must(stored().cards[1], 'card')] };
    // Booked 10:15, arrives 10:47: by arrival, after 13 (arrived 10:38).
    const booked = {
      ...must(
        base.appointments.find((a) => a.id === E_BOOKED),
        'booked',
      ),
      startsAt: at('10:15'),
    };
    base.appointments = base.appointments.map((a) => (a.id === E_BOOKED ? booked : a));
    late.notArrived = late.notArrived.map((e) =>
      e.appointmentId === E_BOOKED ? { ...e, slotStart: at('10:15') } : e,
    );
    const day = localDay(base, [queued('arrive', { appointmentId: E_BOOKED }, '10:47')], NOW);
    expect(waitingIds(card(day))).toEqual([E_FIRST, E_BOOKED]);
    expect(card(day).waiting[1]?.marks).toContain('late_arrival');
  });

  it('in a queue shift goes by its number', () => {
    const base = stored();
    // Dima's own appointments (none of Samer's ids).
    const [one, two, three] = [AID(451), AID(452), AID(453)];
    const q: Card = {
      ...must(base.cards[1], 'card'),
      state: 'live',
      waiting: [
        entry(one, 'أ', { status: 'waiting', ticketNumber: 1, slotStart: null }),
        entry(three, 'ب', { status: 'waiting', ticketNumber: 3, slotStart: null }),
      ],
      notArrived: [entry(two, 'ج', { ticketNumber: 2, slotStart: null })],
      notArrivedCount: 1,
    };
    base.cards = [must(base.cards[0], 'card'), q];
    const day = localDay(base, [queued('arrive', { appointmentId: two })], NOW);
    expect(waitingIds(card(day, Q_DIMA))).toEqual([one, two, three]);
  });

  it('of a no-show undoes it (undo_no_show)', () => {
    const day = localDay(stored(), [queued('undo_no_show', { appointmentId: E_GONE })], NOW);
    const c = card(day);
    expect(c.exits).toHaveLength(0);
    expect(c.counts.noShow).toBe(0);
    expect(waitingIds(c)).toContain(E_GONE);
  });
});

describe('a walk-in offline', () => {
  it('follows the doctor’s rule: after every N booked (N = 2)', () => {
    const base = stored();
    const c: Card = {
      ...must(base.cards[0], 'card'),
      inRoom: null,
      waiting: ['a', 'b', 'c'].map((k, i) =>
        entry(`5c2e8a10-7d1b-4e7a-9a40-1b2c3d4e5${String(400 + i)}`, k, {
          status: 'waiting',
          ticketNumber: 20 + i,
          slotStart: at(`10:${String(10 + i * 10)}`),
          arrivedAt: at('10:00'),
        }),
      ),
    };
    base.cards = [c, must(base.cards[1], 'card')];
    const walkIn = queued('add_walk_in', {
      branchId: 'b',
      doctorMemberId: SAMER.memberId,
      typeId: FOLLOW.id,
      patientRef: must(base.patients[0], 'patient').id,
      provisionalTicketNumber: 15,
      provisionalToken: 'p20261203AAAAAAAAAAAAAAAAAAAAAA',
    });
    const day = localDay(base, [walkIn], NOW);
    const ids = waitingIds(card(day));
    expect(ids.indexOf(walkIn.command.commandId)).toBe(2);
    const added = card(day).waiting[2];
    expect(added?.source).toBe('walk_in');
    expect(added?.marks).toContain('walk_in');
    expect(day.provisionalTickets.get(walkIn.command.commandId)).toBe(15);
  });

  it('by arrival goes last; a chart registered offline brings its provisional file', () => {
    const base = stored();
    const dima: Card = {
      ...must(base.cards[1], 'card'),
      state: 'live',
      waiting: [entry(E_FIRST, 'أ', { status: 'waiting', ticketNumber: 1 })],
    };
    base.cards = [must(base.cards[0], 'card'), dima];
    const chart = queued('register_patient', {
      patient: {
        id: '5c2e8a10-7d1b-4e7a-9a40-1b2c3d4e5499',
        givenName: 'سامي',
        familyName: 'العلي',
        contactPhone: NEW_PHONE,
        sex: 'male',
        age: { value: 40, unit: 'years' },
      },
      provisionalFileNumber: 12,
    });
    const walkIn = queued('add_walk_in', {
      branchId: 'b',
      doctorMemberId: DIMA.memberId,
      typeId: FOLLOW.id,
      patientRef: chart.command.commandId,
      provisionalTicketNumber: 4,
      provisionalToken: 'p20261203AAAAAAAAAAAAAAAAAAAAAA',
    });
    const day = localDay(base, [chart, walkIn], NOW);
    const c = card(day, Q_DIMA);
    expect(waitingIds(c).at(-1)).toBe(walkIn.command.commandId);
    const added = c.waiting.at(-1);
    expect(added?.patient.displayName).toContain('سامي');
    expect(day.provisionalFiles.get(added?.patient.id ?? '')).toBe(12);
  });
});

describe('«التالي» offline', () => {
  it('finishes the patient in the room and calls the first waiting one', () => {
    const day = localDay(
      stored(),
      [queued('next', { queueId: Q_SAMER, appointmentId: E_FIRST, doneAppointmentId: E_IN_ROOM })],
      NOW,
    );
    const c = card(day);
    expect(c.inRoom?.appointmentId).toBe(E_FIRST);
    expect(c.inRoom?.status).toBe('in_room');
    expect(c.counts.done).toBe(10);
    expect(waitingIds(c)).toEqual([E_SECOND]);
    expect(c.lastCall?.number).toBe(13);
    expect(day.pending.has(Q_SAMER)).toBe(true);
  });

  it('with nobody waiting only ends the visit («إنهاء الحالي»)', () => {
    const base = stored();
    base.cards = [{ ...must(base.cards[0], 'card'), waiting: [] }, must(base.cards[1], 'card')];
    const day = localDay(
      base,
      [queued('next', { queueId: Q_SAMER, appointmentId: null, doneAppointmentId: E_IN_ROOM })],
      NOW,
    );
    expect(card(day).inRoom).toBeNull();
    expect(card(day).counts.done).toBe(10);
  });

  it('then a recall counts once more', () => {
    const day = localDay(
      stored(),
      [
        queued('next', { queueId: Q_SAMER, appointmentId: E_FIRST, doneAppointmentId: E_IN_ROOM }),
        queued('recall', { queueId: Q_SAMER }, '10:46'),
      ],
      NOW,
    );
    expect(card(day).inRoom?.recallCount).toBe(1);
  });

  it('refuses a recall within 10 s of the call, by device time (review N4)', () => {
    const next = queued('next', {
      queueId: Q_SAMER,
      appointmentId: E_FIRST,
      doneAppointmentId: E_IN_ROOM,
    });
    const soon = queued('recall', { queueId: Q_SAMER });
    soon.command.deviceTime = new Date(Date.parse(next.command.deviceTime) + 5_000).toISOString();
    const day = localDay(stored(), [next, soon], NOW);
    expect(card(day).inRoom?.recallCount).toBe(0);
  });
});

describe('the other moves offline', () => {
  it('back to waiting puts the patient in the room first among the waiting', () => {
    const day = localDay(stored(), [queued('back_to_waiting', { appointmentId: E_IN_ROOM })], NOW);
    expect(card(day).inRoom).toBeNull();
    expect(waitingIds(card(day))[0]).toBe(E_IN_ROOM);
  });

  it('an emergency goes to the top with its reason', () => {
    const day = localDay(
      stored(),
      [queued('emergency', { appointmentId: E_SECOND, reason: 'bleeding' })],
      NOW,
    );
    const top = card(day).waiting[0];
    expect(top?.appointmentId).toBe(E_SECOND);
    expect(top?.marks).toContain('emergency');
    expect(top?.emergencyReason).toBe('bleeding');
  });

  it('a move is applied as pressed: down, up', () => {
    const down = localDay(stored(), [queued('move', { appointmentId: E_FIRST, to: 'down' })], NOW);
    expect(waitingIds(card(down))).toEqual([E_SECOND, E_FIRST]);
    const up = localDay(stored(), [queued('move', { appointmentId: E_SECOND, to: 'up' })], NOW);
    expect(waitingIds(card(up))).toEqual([E_SECOND, E_FIRST]);
    expect(card(up).waiting[0]?.marks).toContain('manual_order');
  });

  it('a no-show moves the booked patient to the exits', () => {
    const day = localDay(stored(), [queued('no_show', { appointmentId: E_BOOKED })], NOW);
    const c = card(day);
    expect(c.exits.map((e) => e.appointmentId)).toContain(E_BOOKED);
    expect(c.exits.find((e) => e.appointmentId === E_BOOKED)?.noShowBy).toBe('manual');
    expect(c.counts.noShow).toBe(2);
  });

  it('a patient who left while waiting goes to the exits, and the undo gives the place back', () => {
    const gone = queued('no_show', { appointmentId: E_FIRST, arrived: true });
    const day = localDay(stored(), [gone], NOW);
    const c = card(day);
    expect(waitingIds(c)).toEqual([E_SECOND]);
    expect(c.counts).toMatchObject({ waiting: 1, noShow: 2 });
    // Who has not arrived is counted as before.
    expect(c.notArrivedCount).toBe(card(localDay(stored(), [], NOW)).notArrivedCount);
    const was = must(
      card(localDay(stored(), [], NOW)).waiting.find((e) => e.appointmentId === E_FIRST),
      'first',
    );
    const undone = card(
      localDay(stored(), [gone, queued('undo_no_show', { appointmentId: E_FIRST })], NOW),
    );
    expect(waitingIds(undone)).toEqual([E_FIRST, E_SECOND]);
    expect(undone.waiting[0]).toMatchObject({
      ticketNumber: was.ticketNumber,
      arrivedAt: was.arrivedAt,
      noShowBy: null,
    });
    // Without the word that they were waiting, the server refuses it: so does the device.
    const unknown = localDay(stored(), [queued('no_show', { appointmentId: E_FIRST })], NOW);
    expect(waitingIds(card(unknown))).toContain(E_FIRST);
  });

  it('a delay is drawn and shifts the expected times by its minutes', () => {
    const base = stored();
    base.cards = [{ ...must(base.cards[0], 'card'), delay: null }, must(base.cards[1], 'card')];
    const before = base.cards[0]?.waiting[0]?.expectedAt ?? '';
    const day = localDay(
      base,
      [queued('delay', { queueId: Q_SAMER, minutes: 20, reason: 'late_start' })],
      NOW,
    );
    expect(card(day).delay?.minutes).toBe(20);
    expect(Date.parse(card(day).waiting[0]?.expectedAt ?? '') - Date.parse(before)).toBe(
      20 * 60_000,
    );
    const cleared = localDay(
      base,
      [
        queued('delay', { queueId: Q_SAMER, minutes: 20, reason: 'late_start' }),
        queued('clear_delay', { queueId: Q_SAMER }),
      ],
      NOW,
    );
    expect(card(cleared).delay).toBeNull();
    expect(card(cleared).waiting[0]?.expectedAt).toBe(before);
  });

  it('the room for the day is set', () => {
    const base = stored();
    const room = must(base.rooms[1], 'room');
    const day = localDay(base, [queued('room', { queueId: Q_SAMER, roomId: room.id })], NOW);
    expect(card(day).room).toMatchObject({ id: room.id, name: room.name, source: 'day' });
  });

  it('a command whose target is gone from the day changes nothing', () => {
    const base = stored();
    const day = localDay(base, [queued('arrive', { appointmentId: crypto.randomUUID() })], NOW);
    expect(day.day.cards).toEqual(localDay(base, [], NOW).day.cards);
  });
});
