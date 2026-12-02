// Spec A-05 criteria 5–7, 30, 38; SCH-16 (slice A-05-03; contract row «مراجع بدون موعد» Add): a
// walk-in waits at once for a doctor in a shift now, with the next number of the occurrence's
// counter (a queue shift past its capacity marked `over_capacity`), and holds no calendar time
// (OD-174): a booking may still take its time, while a slot booking cannot overlap another. A
// doctor without a shift now answers 409 `no_shift_now` (before the day's first shift and after
// the last); a doctor with two shifts takes it in the live one. A new chart and its walk-in are
// one transaction (both or neither); a replayed `commandId` answers the walk-in without a second
// one; 20 walk-ins at once take numbers 1–20 without gaps. One history row `created` (source
// walk_in) and one `arrived`, one audit row `queue.walk_in`, no names. A doctor adds to their own
// queue only; the accountant cannot add.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { book, bookingBody, chartId } from '../appointments/support.ts';
import { chartInput } from '../patients/support.ts';
import {
  at,
  command,
  DAY,
  type DayWorld,
  dayWorld,
  errorOf,
  eventsOf,
  type Member,
  moveTo,
  queueAudit,
} from './support.ts';
import {
  added,
  anyId,
  chartRow,
  morningDoctor,
  smallQueueDoctor,
  walkInBody,
  walkInOf,
} from './walk-in-support.ts';

let w: DayWorld;
let slotDoc: Member;
let queueDoc: Member;
let crowdDoc: Member;
let accountant: Member;
let morning: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_53);
  slotDoc = await w.doctor();
  queueDoc = await smallQueueDoctor(w, 2);
  crowdDoc = await w.doctor();
  accountant = await w.member('accountant');
  morning = await morningDoctor(w);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('before the day’s first shift', () => {
  it('answers 409 no_shift_now', async () => {
    const res = await walkInOf(w, w.desk.cookie, walkInBody(w, slotDoc.membershipId));
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('no_shift_now');
  });

  it('refuses a body with neither or both of patientId and newPatient', async () => {
    const neither = await walkInOf(w, w.desk.cookie, {
      ...command(w.clock),
      branchId: w.clinic.branchId,
      doctorMemberId: slotDoc.membershipId,
      typeId: w.typeId,
    });
    expect(neither.statusCode).toBe(400);
    const both = await walkInOf(
      w,
      w.desk.cookie,
      walkInBody(
        w,
        slotDoc.membershipId,
        { newPatient: chartInput(w.world.phone()) },
        { patientId: anyId() },
      ),
    );
    expect(both.statusCode).toBe(400);
  });
});

describe('a slot shift', () => {
  it('adds a walk-in waiting with a new chart and a ticket number, holding no time', async () => {
    await moveTo(w, '09:05');
    const body = walkInBody(w, slotDoc.membershipId);
    const res = added(await walkInOf(w, w.desk.cookie, body));
    expect(res.entry).toMatchObject({
      status: 'waiting',
      source: 'walk_in',
      ticketNumber: 1,
      slotStart: null,
      ahead: 0,
    });
    expect(res.entry.marks).toContain('walk_in');
    // A-05-07: the walk-in's ticket comes with it (its fields: test/queue/tickets.test.ts).
    expect(res.ticket).toMatchObject({ ticketNumber: 1, ahead: 0, copy: false });
    expect(res.patient.fileNumber).toBeGreaterThan(0);
    expect(res.card.occurrence.mode).toBe('slot');
    expect(res.card.waiting.map((e) => e.appointmentId)).toEqual([res.entry.appointmentId]);
    // OD-174: the walk-in (09:05–09:15) leaves 09:10 free to book; two bookings still clash.
    const input = {
      patientId: await chartId(w.world, w.clinic),
      branchId: w.clinic.branchId,
      doctorId: slotDoc.membershipId,
      typeId: w.typeId,
      start: at(DAY, '09:10'),
    };
    expect((await book(w.world.app, w.owner, bookingBody(input))).statusCode).toBe(201);
    const clash = await book(
      w.world.app,
      w.owner,
      bookingBody({ ...input, patientId: await chartId(w.world, w.clinic) }),
    );
    expect(clash.statusCode).toBe(409);
    expect(errorOf(clash).code).toBe('slot_taken');

    const history = await eventsOf(w.clinic.clinicId, res.entry.appointmentId);
    expect(history.map((e) => e.kind)).toEqual(['created', 'arrived']);
    expect(history[0]?.data).toMatchObject({ source: 'walk_in' });
    const audit = (await queueAudit(w.clinic.clinicId)).filter((r) => r.event === 'queue.walk_in');
    expect(audit).toHaveLength(1);
    expect(audit[0]?.targetId).toBe(res.entry.appointmentId);
    expect(audit[0]?.data).toMatchObject({ ticketNumber: 1 });
    const name = res.entry.patient.displayName;
    expect(JSON.stringify([history, audit])).not.toContain(name);
  });

  it('answers a replayed commandId with the same walk-in', async () => {
    const body = walkInBody(w, slotDoc.membershipId);
    const first = added(await walkInOf(w, w.desk.cookie, body));
    const again = added(await walkInOf(w, w.desk.cookie, body));
    expect(again.entry.appointmentId).toBe(first.entry.appointmentId);
    expect(again.patient.id).toBe(first.patient.id);
    expect(again.entry.ticketNumber).toBe(first.entry.ticketNumber);
  });

  it('adds for an existing chart', async () => {
    const patientId = await chartId(w.world, w.clinic);
    const res = added(
      await walkInOf(w, w.desk.cookie, walkInBody(w, slotDoc.membershipId, { patientId })),
    );
    expect(res.patient.id).toBe(patientId);
  });

  it('writes neither the chart nor the walk-in when the walk-in is refused', async () => {
    const newPatient = chartInput(w.world.phone());
    const res = await walkInOf(
      w,
      w.desk.cookie,
      walkInBody(w, slotDoc.membershipId, { newPatient }, { typeId: anyId() }),
    );
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
    expect(await chartRow(newPatient.id)).toBeUndefined();
  });

  it('lets a doctor add to their own queue only, and not the accountant', async () => {
    const own = await walkInOf(w, slotDoc.cookie, walkInBody(w, slotDoc.membershipId));
    expect(own.statusCode).toBe(201);
    const theirs = await walkInOf(w, slotDoc.cookie, walkInBody(w, crowdDoc.membershipId));
    expect(theirs.statusCode).toBe(404);
    const reader = await walkInOf(w, accountant.cookie, walkInBody(w, slotDoc.membershipId));
    expect(reader.statusCode).toBe(403);
  });
});

describe('a queue shift', () => {
  it('takes the live shift of a doctor with two, past the capacity marked over_capacity', async () => {
    await moveTo(w, '17:05');
    const numbers: number[] = [];
    let last = null;
    for (let i = 0; i < 3; i += 1) {
      last = added(await walkInOf(w, w.desk.cookie, walkInBody(w, queueDoc.membershipId)));
      numbers.push(last.entry.ticketNumber ?? 0);
    }
    expect(numbers).toEqual([1, 2, 3]);
    expect(last?.card.occurrence).toMatchObject({ mode: 'queue', capacity: 2 });
    expect(last?.card.occurrence.start).toBe(at(DAY, '17:00'));
    expect(last?.entry.marks).toEqual(expect.arrayContaining(['walk_in', 'over_capacity']));
    expect(last?.card.waiting[0]?.marks).not.toContain('over_capacity');
  });

  it('gives 20 walk-ins at once the numbers 1–20 without gaps', async () => {
    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        walkInOf(w, w.desk.cookie, walkInBody(w, crowdDoc.membershipId)),
      ),
    );
    const numbers = results.map((r) => added(r).entry.ticketNumber ?? 0).sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });
});

describe('after the day’s last shift', () => {
  it('answers 409 no_shift_now', async () => {
    // The clock stays within the sessions' absolute limit: a doctor whose last shift ends at 13:00.
    const res = await walkInOf(w, w.desk.cookie, walkInBody(w, morning.membershipId));
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('no_shift_now');
  });
});
