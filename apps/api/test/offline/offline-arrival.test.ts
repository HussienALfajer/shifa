// Spec A-05 criteria 22, 23, 30 (slice A-05-09 part 2; the offline command table row `arrive`, the
// edge case "a system no-show meanwhile"): arrivals made offline on two devices take the server's
// numbers in upload order, each device told its own remaps (ticket number and public token); the
// printed provisional token and the server's both open the patient's public page for the day.
// A booking the system marked a no-show meanwhile is undone and arrived, with the notice
// `auto_no_show_undone`; a manual no-show stays a conflict `invalid_transition`. A walk-in made
// offline after its doctor's shift ended is a conflict `no_shift_now`.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartId } from '../appointments/support.ts';
import { publicOf, publicStatus } from '../queue/public-support.ts';
import {
  at,
  cardOf,
  command,
  DAY,
  type DayWorld,
  dayWorld,
  type Member,
  moved,
  moveTo,
  noShowOf,
  slotAt,
  today,
} from '../queue/support.ts';
import { cmd, deviceOf, provisionalToken, sync } from './commands-support.ts';

let w: DayWorld;
let doctor: Member;
let second: Member;
let deskDevice = '';
let secondDevice = '';
const ids: string[] = [];
const id = (i: number) => ids[i] ?? '';

beforeAll(async () => {
  w = await dayWorld(2026_12_94);
  doctor = await w.doctor();
  second = await w.member('receptionist');
  for (const time of ['09:00', '09:10', '09:20', '09:30', '12:40', '12:50', '10:00']) {
    ids.push((await slotAt(w, doctor.membershipId, time)).id);
  }
  deskDevice = await deviceOf(w, w.desk.cookie, 'استقبال-1');
  secondDevice = await deviceOf(w, second.cookie, 'استقبال-2');
  await moveTo(w, '09:00');
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const arrive = (i: number, ticket: number, token = provisionalToken(DAY)) =>
  cmd(w, 'arrive', {
    appointmentId: id(i),
    provisionalTicketNumber: ticket,
    provisionalToken: token,
  });

describe('arrivals made offline on two devices', () => {
  it('take the server’s numbers in upload order; each device gets its own remaps', async () => {
    // Both devices printed 1 and 2 while offline; the second device syncs first.
    const desk = [arrive(0, 1), arrive(1, 2)];
    const theirs = [arrive(2, 1), arrive(3, 2)];
    const first = await sync(w, second.cookie, secondDevice, theirs);
    const then = await sync(w, w.desk.cookie, deskDevice, desk);
    expect(first.map((r) => r.outcome)).toEqual(['applied', 'applied']);
    expect(first.map((r) => r.remaps.ticketNumber)).toEqual([undefined, undefined]);
    expect(then.map((r) => r.remaps.ticketNumber)).toEqual([
      { from: 1, to: 3 },
      { from: 2, to: 4 },
    ]);
    const card = cardOf(await today(w), doctor.membershipId);
    const numbers = new Map(card.waiting.map((e) => [e.appointmentId, e.ticketNumber]));
    expect([id(2), id(3), id(0), id(1)].map((a) => numbers.get(a))).toEqual([1, 2, 3, 4]);
    // Every printed token is answered with the server's.
    const sent = [...theirs, ...desk];
    for (const [i, r] of [...first, ...then].entries()) {
      expect(r.remaps.publicToken?.from).toBe(sent[i]?.payload['provisionalToken']);
      expect(r.remaps.publicToken?.to).toMatch(/^[A-Za-z0-9_-]{22}$/);
    }
  });

  it('opens the public page by the printed token and by the server’s', async () => {
    const token = provisionalToken(DAY);
    const [r] = await sync(w, w.desk.cookie, deskDevice, [arrive(4, 9, token)]);
    expect(r?.outcome).toBe('applied');
    const printed = publicStatus(await publicOf(w.world.app, token));
    const reprint = publicStatus(await publicOf(w.world.app, r?.remaps.publicToken?.to ?? ''));
    expect(printed.ticketNumber).toBe(r?.remaps.ticketNumber?.to);
    expect(printed).toMatchObject({ provisionalOrigin: true });
    expect(reprint.ticketNumber).toBe(printed.ticketNumber);
  });
});

describe('a no-show set meanwhile', () => {
  it('keeps a manual no-show a conflict', async () => {
    // Another device arrived 10:00's booking offline; the desk marked it a no-show online.
    const made = cmd(w, 'arrive', { appointmentId: id(6) });
    await moveTo(w, '10:05');
    moved(await noShowOf(w.world.app, w.desk.cookie, id(6), command(w.clock)));
    const [r] = await sync(w, second.cookie, secondDevice, [made]);
    expect(r?.outcome).toBe('conflict');
    expect(r?.conflict?.code).toBe('invalid_transition');
  });

  it('undoes the system’s no-show and arrives, with the notice', async () => {
    // Made at 12:55 offline; the device syncs at 14:05, after the automatic no-show (13:00 + 1 h).
    const made = cmd(w, 'arrive', { appointmentId: id(5) }, at(DAY, '12:55'));
    await moveTo(w, '14:05');
    await today(w);
    const [r] = await sync(w, w.desk.cookie, deskDevice, [made]);
    expect(r?.outcome).toBe('applied');
    expect(r?.notice).toEqual({ code: 'auto_no_show_undone' });
    const card = cardOf(await today(w), doctor.membershipId);
    expect(card.waiting.map((e) => e.appointmentId)).toContain(id(5));
  });
});

describe('a walk-in made after the shift', () => {
  it('is a conflict no_shift_now', async () => {
    const [r] = await sync(w, w.desk.cookie, deskDevice, [
      cmd(w, 'add_walk_in', {
        branchId: w.clinic.branchId,
        doctorMemberId: doctor.membershipId,
        typeId: w.typeId,
        patientRef: await chartId(w.world, w.clinic),
        provisionalTicketNumber: 1,
        provisionalToken: provisionalToken(DAY),
      }),
    ]);
    expect(r?.outcome).toBe('conflict');
    expect(r?.conflict?.code).toBe('no_shift_now');
  });
});
