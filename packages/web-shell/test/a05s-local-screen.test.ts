// Slice A-05-16 (spec A-05 criteria 15, 40; drawing `A05Board` tier 1): the screen window of the
// reception follows the branch's label rule, online (`GET /queue/today`'s `ticketLabel`) and
// offline (the store's settings): with `doctor_and_room` a room's column names the doctor under
// it; with `room` only the room shows; a doctor without a room is named either way. An older
// answer without the field keeps the setting's default (the doctor named).
import { describe, expect, it } from 'vitest';
import { localDay } from '../src/offline/local-day.ts';
import type { StoredDay } from '../src/offline/store.ts';
import { screenFromToday } from '../src/waiting/local-screen.tsx';
import { ROOM_3, SAMER } from './a05-board-support.ts';
import { snapshot } from './a05o-support.ts';
import { card, today } from './a05t-support.tsx';

const PLACE = { clinicName: 'مجمع النجار الطبي', branchName: 'الفرع' };
const ROOMED = card({ doctor: 'د. لينا العلي', room: 'العيادة 1', now: 8, waiting: [9] });
const BARE = card({
  queueId: '0b9d3f6e-0000-4000-8000-000000000002',
  doctor: 'د. باسل الخطيب',
  room: null,
  now: 3,
  waiting: [6],
});

const named = (label?: 'doctor_and_room' | 'room') =>
  screenFromToday(
    { ...today([ROOMED, BARE]), ...(label ? { ticketLabel: label } : {}) },
    PLACE,
  ).columns.map((c) => [c.label, c.doctorName]);

describe('online', () => {
  it('names the doctor under the room with doctor_and_room', () => {
    expect(named('doctor_and_room')).toEqual([
      ['العيادة 1', 'د. لينا العلي'],
      ['د. باسل الخطيب', null],
    ]);
  });

  it('shows the room alone with room', () => {
    expect(named('room')).toEqual([
      ['العيادة 1', null],
      ['د. باسل الخطيب', null],
    ]);
  });

  it('keeps the default (the doctor named) when the answer lacks the rule', () => {
    expect(named()).toEqual(named('doctor_and_room'));
  });
});

describe('offline', () => {
  function stored(label: 'doctor_and_room' | 'room'): StoredDay {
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
      settings: { ...shot.settings, branch: { ticketWidth: '80', ticketLabel: label } },
      counters: shot.counters,
    };
  }

  it('follows the store’s setting', () => {
    const columns = (label: 'doctor_and_room' | 'room') =>
      screenFromToday(localDay(stored(label), []).day, PLACE).columns;
    expect(columns('doctor_and_room')[0]).toMatchObject({
      label: ROOM_3.name,
      doctorName: SAMER.name,
    });
    expect(columns('room')[0]).toMatchObject({ label: ROOM_3.name, doctorName: null });
    expect(columns('room')[1]?.doctorName).toBeNull();
  });
});
