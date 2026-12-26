// A self check-in the reception took back, then the appointment moved (spec A-11b criteria 20, 75; audit
// SCH-05): the arrival is of the queue it moved to, whoever records it, with a number of that queue.
// Another doctor the same day, the same doctor's evening shift, and another day.
import { randomUUID } from 'node:crypto';
import { CheckInResult, PatientAppSettings, type QueueEntry } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CheckInCodes } from '../../src/modules/identity/index.ts';
import { reschedule } from '../appointments/lifecycle-support.ts';
import { booked, mineOf, type OnlineWorld, onlineWorld, slot } from '../online-booking/support.ts';
import { get, post, put } from '../public-page/support.ts';
import {
  arrived,
  at,
  cardOf,
  command,
  DAY,
  jumpTo,
  type Member,
  moveTo,
  NEXT_DAY,
  today,
} from '../queue/support.ts';
import { type App, type AppWorld, ok, withApps } from './support.ts';

interface Came {
  app: App;
  id: string;
}

let w: OnlineWorld & AppWorld;
let other: Member;
let came: Came[];

beforeAll(async () => {
  w = withApps(await onlineWorld(2028_02_05));
  other = await w.doctor();
  const url = '/settings/patient-app';
  const { kinds, nearDefault, version } = PatientAppSettings.parse(
    ok(await get(w.app, url, w.owner)),
  );
  const set = { commandId: randomUUID(), kinds, nearDefault, selfCheckIn: true };
  ok(await put(w.app, url, { ...set, expectVersion: version }, w.owner));

  came = [];
  for (const time of ['09:00', '09:10', '09:20', '09:30', '09:40', '09:50']) {
    const app = await w.phoneApp();
    came.push({ app, id: (await booked(w, app, slot(time))).id });
  }
  await moveTo(w, '07:55');
  // Each records the arrival by mistake, and the reception takes it back.
  for (const { app, id } of came) {
    await checkIn(app, DAY);
    const { version: expectVersion } = cardOf(await today(w), w.dentist.membershipId);
    const undo = command(w.clock, { expectVersion });
    ok(await post(w.app, `/appointments/${id}/undo-arrival`, undo, w.desk.cookie));
  }
  // Before their time goes by.
  const [byDesk, bySelf] = pair(4);
  await moveOf(byDesk, w.dentist.membershipId, { start: at(NEXT_DAY, '09:00') });
  await moveOf(bySelf, w.dentist.membershipId, { start: at(NEXT_DAY, '09:10') });
}, 240_000);

afterAll(async () => {
  await w.app.app.close();
});

async function checkIn(app: App, date: string) {
  const { clinicId: tenantId, branchId } = w.clinic;
  const code = w.app.app.get(CheckInCodes).of({ tenantId, branchId, date });
  const body = { commandId: randomUUID(), code };
  const { arrived: done } = CheckInResult.parse(
    ok(await app.raw('POST', '/patient/check-in', body)),
  );
  return done.map((a) => [a.appointmentId, a.number]);
}

async function moveOf({ app, id }: Came, doctorId: string, to: Record<string, unknown>) {
  const { updatedAt } = await mineOf(app, id);
  const input = { doctorId, typeId: w.typeId, expectedUpdatedAt: updatedAt, ...to };
  ok(await reschedule(w.app, w.desk.cookie, id, input));
}

const pair = (i: number): [Came, Came] => {
  const [a, b] = [came[i], came[i + 1]];
  if (!a || !b) throw new Error('nobody came');
  return [a, b];
};
const cardNow = async (doctorId: string) => cardOf(await today(w), doctorId);
const idsOf = (list: readonly QueueEntry[]) => list.map((e) => e.appointmentId);

describe('an arrival taken back, then the appointment moved', () => {
  it('to another doctor: it waits in that doctor’s queue', async () => {
    const [byDesk, bySelf] = pair(0);
    await moveOf(byDesk, other.membershipId, { start: at(DAY, '09:00') });
    await moveOf(bySelf, other.membershipId, { start: at(DAY, '09:10') });
    const before = await cardNow(other.membershipId);
    expect(before.notArrived.map((e) => [e.appointmentId, e.ticketNumber])).toEqual([
      [byDesk.id, null],
      [bySelf.id, null],
    ]);
    expect((await arrived(w, byDesk.id)).entry).toMatchObject({ ticketNumber: 1 });
    expect(await checkIn(bySelf.app, DAY)).toEqual([[bySelf.id, 2]]);
    expect(idsOf((await cardNow(other.membershipId)).waiting)).toEqual([byDesk.id, bySelf.id]);
    expect((await cardNow(w.dentist.membershipId)).waiting).toEqual([]);
  });

  it('to the evening shift of the same doctor', async () => {
    const [byDesk, bySelf] = pair(2);
    const queue = { date: DAY, shiftId: '17:00' };
    for (const one of [byDesk, bySelf]) await moveOf(one, w.dentist.membershipId, { queue });
    await moveTo(w, '16:30');
    const { card } = await arrived(w, byDesk.id);
    expect(card.occurrence).toMatchObject({ mode: 'queue', start: at(DAY, '17:00') });
    expect(await checkIn(bySelf.app, DAY)).toEqual([[bySelf.id, 2]]);
    expect(idsOf((await cardNow(w.dentist.membershipId)).waiting)).toEqual([byDesk.id, bySelf.id]);
  });

  it('to another day: «حضر» is of that day', async () => {
    const [byDesk, bySelf] = pair(4);
    await jumpTo(w, '08:00', NEXT_DAY);
    expect(idsOf((await cardNow(w.dentist.membershipId)).notArrived)).toEqual([
      byDesk.id,
      bySelf.id,
    ]);
    expect((await arrived(w, byDesk.id)).card.occurrence.date).toBe(NEXT_DAY);
    expect(await checkIn(bySelf.app, NEXT_DAY)).toEqual([[bySelf.id, 2]]);
    expect(idsOf((await cardNow(w.dentist.membershipId)).waiting)).toEqual([byDesk.id, bySelf.id]);
  }, 120_000);
});
