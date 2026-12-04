// Spec A-05 criteria 22–25, 30 (slice A-05-09 part 2, plan step 8; spike S1's server scenarios):
// two reception devices work two hours offline for one doctor (each registers 10 walk-ins and
// arrives 10 bookings; the desk presses «التالي» on its own arrivals between), then sync in chunks
// of 50. For one doctor the desk uploads first, for the other the second device does. Every
// command is applied exactly once (a repeat of both uploads answers `replayed`), the occurrence's
// ticket numbers run 1..40 without a duplicate or a gap, and each device is told the server's
// number of every ticket it printed.
import type { OfflineCommandResult } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartInput } from '../patients/support.ts';
import {
  at,
  cardOf,
  DAY,
  type DayWorld,
  dayWorld,
  entriesOf,
  eventsOf,
  type Member,
  moveTo,
  slotAt,
  today,
} from '../queue/support.ts';
import { type Cmd, cmd, deviceOf, provisionalToken, sync } from './commands-support.ts';

let w: DayWorld;
let second: Member;
let deskDevice = '';
let secondDevice = '';

interface Device {
  cookie: () => string;
  device: () => string;
}
const desk: Device = { cookie: () => w.desk.cookie, device: () => deskDevice };
const other: Device = { cookie: () => second.cookie, device: () => secondDevice };

interface Plan {
  doctor: Member;
  queueId: string;
  bookings: string[];
}
const plans: Plan[] = [];
const planOf = (i: number): Plan => {
  const plan = plans[i];
  if (!plan) throw new Error('no plan');
  return plan;
};

const clockOf = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

beforeAll(async () => {
  w = await dayWorld(2026_12_96);
  second = await w.member('receptionist');
  for (let d = 0; d < 2; d += 1) {
    const doctor = await w.doctor();
    const bookings: string[] = [];
    for (let i = 0; i < 20; i += 1) {
      bookings.push((await slotAt(w, doctor.membershipId, clockOf(9 * 60 + i * 10))).id);
    }
    plans.push({ doctor, queueId: '', bookings });
  }
  deskDevice = await deviceOf(w, w.desk.cookie, 'استقبال-1');
  secondDevice = await deviceOf(w, second.cookie, 'استقبال-2');
  await moveTo(w, '09:00');
  for (const plan of plans) plan.queueId = cardOf(await today(w), plan.doctor.membershipId).queueId;
  await moveTo(w, '11:00');
}, 300_000);

afterAll(async () => {
  await w.world.app.app.close();
});

/** A device's two offline hours for one doctor: what it queued, by command id. */
interface Outbox {
  commands: Cmd[];
  /** The number printed on each arrival's or walk-in's ticket. */
  printed: Map<string, number>;
  /** Each walk-in's chart. */
  charts: Map<string, string>;
  /** Each arrival's booking. */
  arrivals: Map<string, string>;
}

/** The device's clock: 09:00 plus three minutes a step. */
const stamp = (step: number) =>
  new Date(new Date(at(DAY, '09:00')).getTime() + step * 180_000).toISOString();

function offlineHours(plan: Plan, half: 0 | 1, callsNext: boolean): Outbox {
  const box: Outbox = { commands: [], printed: new Map(), charts: new Map(), arrivals: new Map() };
  const mine = plan.bookings.slice(half * 10, half * 10 + 10);
  let printed = 0;
  let called: string | null = null;
  for (let i = 0; i < 10; i += 1) {
    const step = box.commands.length;
    // A walk-in on a chart registered on the device.
    const input = chartInput(w.world.phone());
    const reg = cmd(
      w,
      'register_patient',
      { patient: input, provisionalFileNumber: 1 },
      stamp(step),
    );
    printed += 1;
    const walkIn = cmd(
      w,
      'add_walk_in',
      {
        branchId: w.clinic.branchId,
        doctorMemberId: plan.doctor.membershipId,
        typeId: w.typeId,
        patientRef: reg.commandId,
        provisionalTicketNumber: printed,
        provisionalToken: provisionalToken(DAY),
      },
      stamp(step + 1),
    );
    box.printed.set(walkIn.commandId, printed);
    box.charts.set(walkIn.commandId, input.id);
    // An arrival of one of the bookings this device looks after.
    const appointmentId = mine[i] ?? '';
    printed += 1;
    const arrive = cmd(
      w,
      'arrive',
      { appointmentId, provisionalTicketNumber: printed, provisionalToken: provisionalToken(DAY) },
      stamp(step + 2),
    );
    box.printed.set(arrive.commandId, printed);
    box.arrivals.set(arrive.commandId, appointmentId);
    box.commands.push(reg, walkIn, arrive);
    // «التالي» every other round: calls this device's arrival, finishing the one called before.
    if (callsNext && i % 2 === 1) {
      const payload = { queueId: plan.queueId, appointmentId, doneAppointmentId: called };
      box.commands.push(cmd(w, 'next', payload, stamp(step + 3)));
      called = appointmentId;
    }
  }
  return box;
}

async function upload(device: Device, box: Outbox): Promise<OfflineCommandResult[]> {
  const results: OfflineCommandResult[] = [];
  // The device sends chunks of 50, as A-05-13 will.
  for (let i = 0; i < box.commands.length; i += 50) {
    const chunk = box.commands.slice(i, i + 50);
    results.push(...(await sync(w, device.cookie(), device.device(), chunk)));
  }
  return results;
}

async function run(plan: Plan, first: Device, then: Device) {
  const boxes = [offlineHours(plan, 0, first === desk), offlineHours(plan, 1, then === desk)];
  const devices = [first, then];
  const results: OfflineCommandResult[][] = [];
  for (const [d, box] of boxes.entries()) results.push(await upload(devices[d] ?? first, box));
  // A repeat of both uploads (a lost answer) changes nothing and answers the same.
  const again: OfflineCommandResult[][] = [];
  for (const [d, box] of boxes.entries()) again.push(await upload(devices[d] ?? first, box));
  return { boxes, results, again };
}

async function check(plan: Plan, done: Awaited<ReturnType<typeof run>>) {
  const { boxes, results, again } = done;
  for (const [d, box] of boxes.entries()) {
    const answered = results[d] ?? [];
    expect(answered.map((r) => r.commandId)).toEqual(box.commands.map((c) => c.commandId));
    expect(answered.filter((r) => r.outcome !== 'applied')).toEqual([]);
    expect((again[d] ?? []).map((r) => r.outcome)).toEqual(answered.map(() => 'replayed'));
  }
  // The occurrence's ticket numbers: 1..40, no duplicate, no gap.
  const entries = (await entriesOf(w.clinic.clinicId)).filter((e) => e.queueId === plan.queueId);
  expect(entries).toHaveLength(40);
  const numbers = entries.map((e) => e.ticketNumber ?? 0).sort((a, b) => a - b);
  expect(numbers).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
  // Each device was told the server's number of every ticket it printed.
  const byAppointment = new Map(entries.map((e) => [e.appointmentId, e.ticketNumber]));
  const card = cardOf(await today(w), plan.doctor.membershipId);
  const byChart = new Map(card.waiting.map((e) => [e.patient.id, e.ticketNumber]));
  for (const [d, box] of boxes.entries()) {
    for (const r of results[d] ?? []) {
      const printed = box.printed.get(r.commandId);
      if (printed === undefined) continue;
      const booking = box.arrivals.get(r.commandId);
      const server = booking
        ? byAppointment.get(booking)
        : byChart.get(box.charts.get(r.commandId) ?? '');
      expect(server).toBeDefined();
      expect(r.remaps.ticketNumber?.to ?? printed).toBe(server);
    }
  }
  // Every booking arrived once.
  for (const booking of plan.bookings) {
    const arrived = (await eventsOf(w.clinic.clinicId, booking)).filter(
      (e) => e.kind === 'arrived',
    );
    expect(arrived).toHaveLength(1);
  }
}

describe('two devices, two hours offline', () => {
  it('the desk uploads first: every command applied once, numbers 1..40', async () => {
    const plan = planOf(0);
    await check(plan, await run(plan, desk, other));
  }, 180_000);

  it('the other device uploads first: the same', async () => {
    const plan = planOf(1);
    await check(plan, await run(plan, other, desk));
  }, 180_000);
});
