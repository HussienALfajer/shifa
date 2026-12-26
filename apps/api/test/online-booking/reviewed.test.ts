// What the reviews of A-11a-04 found (spec A-11a criteria 17, 20, 22, 25, 26, 37, 40): limits that hold
// however often a number changes its holder or its device, first bookings at the same moment, a hold
// that keeps its place, and accounts that lose a chart with its phone.
import { randomUUID } from 'node:crypto';
import { CalendarDay, MyAppointment, PatientChart, QueueToday } from '@shifa/contracts';
import {
  appointment,
  bookingHold,
  chartLink,
  patientAccount,
  patientPerson,
  roleAssignment,
} from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  HELD_PER_ACCOUNT,
  UNPROVEN_PER_NETWORK,
} from '../../src/modules/online-booking/hold-store.ts';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { merged } from '../patients/merge-support.ts';
import { registered } from '../patients/support.ts';
import { db, get, online, post } from '../public-page/support.ts';
import { moveTo } from '../queue/support.ts';
import { addBranch } from '../team/support.ts';
import {
  answerOf,
  at,
  type Browser,
  booked,
  bookedFor,
  cancelOf,
  confirmBody,
  confirmOf,
  DAY,
  evening,
  held,
  holdOf,
  mineOf,
  moveOf,
  type OnlineWorld,
  ok,
  onlineWorld,
  type Patient,
  refused,
  requestsOf,
  said,
  sameAs,
  slot,
  somebody,
  tryBook,
} from './support.ts';

let w: OnlineWorld;
beforeAll(async () => {
  w = await onlineWorld(1109);
});
afterAll(async () => {
  await w.app.app.close();
});

const day = (n: number) => addDays(DAY, n);
const chartOf = async (id: string) => {
  const [row] = await db().select().from(appointment).where(eq(appointment.id, id));
  if (!row) throw new Error('no appointment');
  return row.patientId;
};
/** Another browser of the same account: its session, and no word of which device it is. */
const another = (p: Patient): Browser => {
  const browser = w.browser();
  for (const [name, value] of p.browser.jar) {
    if (name.includes('patient')) browser.jar.set(name, value);
  }
  return browser;
};
const requestOf = async (id: string) => {
  const found = (await requestsOf(w)).find((r) => r.appointmentId === id);
  if (!found) throw new Error('no such request');
  return found;
};
const accountLimit = { status: 409, code: 'limit_reached', bookingLimit: { kind: 'account' } };

describe('what is held (criteria 17, 22, 25)', () => {
  it('a doctor who asks first since then, too late to answer, takes no request', async () => {
    const p = await w.patient();
    // The clock starts anywhere in 06:xx.
    await moveTo(w, '07:57');
    const { id } = await held(w, p.browser, slot('10:00'));
    await online(w, w.dentist, { approval: true });
    try {
      await moveTo(w, '08:00');
      expect(refused(await confirmOf(p, confirmBody(id))).code).toBe('slot_taken');
    } finally {
      await online(w, w.dentist, { approval: false });
    }
  });

  it('a number held first is not lost to one held after it', async () => {
    const [p, q] = [await w.patient(), await w.patient()];
    await online(w, w.dentist, { maxPerShift: 2 });
    try {
      const first = await held(w, p.browser, evening(day(1)));
      w.clock.advanceBy(1000);
      const second = await held(w, q.browser, evening(day(1)));
      await online(w, w.dentist, { maxPerShift: 1 });
      expect(refused(await confirmOf(q, confirmBody(second.id))).code).toBe('queue_full');
      ok(await confirmOf(p, confirmBody(first.id)));
    } finally {
      await online(w, w.dentist, { maxPerShift: null });
    }
  });

  it('an account holds a few times in a clinic, however many devices it says it is', async () => {
    const p = await w.patient();
    for (let i = 0; i < HELD_PER_ACCOUNT; i += 1) {
      await held(w, another(p), slot(`12:${String(i)}0`, day(3)));
    }
    expect(said(await holdOf(w, another(p), slot('12:50', day(3))))).toEqual([409, 'busy']);
    await db().delete(bookingHold);
  });

  it('one network without a phone takes only its part of a day', async () => {
    const hold = (time: string, remoteAddress: string) =>
      w.app.app.inject({
        method: 'POST',
        url: '/public/holds',
        remoteAddress,
        payload: {
          address: w.address,
          doctorSlug: w.slug,
          typeId: w.typeId,
          ...slot(time, day(3)),
        },
      });
    const { ip } = w.browser();
    for (let i = 0; i < UNPROVEN_PER_NETWORK; i += 1) ok(await hold(`11:${String(i)}0`, ip));
    expect(said(await hold('11:50', ip))).toEqual([409, 'busy']);
    ok(await hold('11:50', w.browser().ip));
    await db().delete(bookingHold);
  });
});

describe('the limits of a number (criterion 25)', () => {
  it('go with it to the account of a new holder', async () => {
    const p = await w.patient();
    const persons: string[] = [];
    for (let i = 0; i < 10; i += 1) {
      const [who, date] = [i % 5, day(10 + Math.floor(i / 5))];
      const when = slot(`10:${String(who)}0`, date);
      if (i < 5) persons.push(sameAs(await bookedFor(w, p, when, who + 1)).personId);
      else ok(await tryBook(w, p, when, { personId: persons[who] ?? '' }, { booker: 'سعاد' }));
    }
    const q = await w.patient();
    ok(await tryBook(w, q, slot('09:00', day(12))));
    await db()
      .update(patientAccount)
      .set({ earlierIds: [p.accountId] })
      .where(eq(patientAccount.id, q.accountId));
    const more = await tryBook(w, q, slot('09:00', day(13)));
    expect(refused(more)).toMatchObject(accountLimit);
  });

  it('count what it booked and cancelled in a day', async () => {
    const p = await w.patient();
    for (let i = 0; i < 15; i += 1) {
      ok(await cancelOf(p, await booked(w, p, slot('09:10', day(4)))));
    }
    expect(refused(await tryBook(w, p, slot('09:10', day(4))))).toMatchObject(accountLimit);
    w.clock.advanceBy(60_000);
  });
});

describe('two first bookings at the same moment (criteria 20, 25)', () => {
  it('«لي» on two devices is one person on one chart, once a day', async () => {
    const p = await w.patient();
    const both = await Promise.all(
      ['11:00', '11:10'].map(async (time) => {
        const patient = { ...p, browser: another(p) };
        const hold = await held(w, patient.browser, slot(time, day(5)));
        return { patient, body: confirmBody(hold.id) };
      }),
    );
    const answers = await Promise.all(both.map(({ patient, body }) => confirmOf(patient, body)));
    expect(answers.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    const next = await booked(w, p, slot('11:00', day(6)));
    const persons = await db()
      .select()
      .from(patientPerson)
      .where(eq(patientPerson.accountId, p.accountId));
    expect(persons.map((x) => x.id)).toEqual([next.person.id]);
    const links = await db().select().from(chartLink).where(eq(chartLink.accountId, p.accountId));
    expect(links).toHaveLength(1);
  });
});

describe('what a clinic reads and answers (criteria 22, 37, 40)', () => {
  it('a patient it knows comes with the times they missed', async () => {
    const p = await w.patient();
    const first = await booked(w, p, slot('09:20', day(1)));
    await db().update(appointment).set({ status: 'no_show' }).where(eq(appointment.id, first.id));
    await online(w, w.dentist, { approval: true });
    try {
      const { id } = await booked(w, p, slot('09:20', day(2)), sameAs(first));
      expect(await requestOf(id)).toMatchObject({ noShows: 1 });
      const other = await booked(w, await w.patient(), slot('09:30', day(2)));
      expect(await requestOf(other.id)).toMatchObject({ noShows: null });
    } finally {
      await online(w, w.dentist, { approval: false });
    }
  });

  it('a move it declined is said no more once the appointment moved', async () => {
    const p = await w.patient();
    const first = await booked(w, p, slot('09:40', day(2)));
    await online(w, w.dentist, { approval: true });
    try {
      const id = randomUUID();
      const asked = await moveOf(p, first, at(day(2), '09:50'), id);
      expect(MyAppointment.parse(ok(asked)).move?.state).toBe('waiting');
      ok(await answerOf(w, await requestOf(id), { decline: 'day_full' }));
      expect((await mineOf(p, first.id)).move?.state).toBe('declined');
      w.clock.advanceBy(1000);
      const { updatedAt } = ok(await get(w.app, `/appointments/${first.id}`, w.desk.cookie)) as {
        updatedAt: string;
      };
      const move = {
        doctorId: w.dentist.membershipId,
        typeId: w.typeId,
        start: at(day(2), '10:50'),
        queue: null,
        roomId: null,
        overbook: false,
        expectedUpdatedAt: updatedAt,
      };
      ok(await post(w.app, `/appointments/${first.id}/reschedule`, move, w.desk.cookie));
      expect(await mineOf(p, first.id)).toMatchObject({ state: 'moved_by_clinic', move: null });
    } finally {
      await online(w, w.dentist, { approval: false });
    }
  });
});

describe('whose chart a booking made is (criteria 20, 40)', () => {
  /** The chart of a new booking of `p`, and one that reception has of the same person. */
  const twins = async (
    p: Patient,
    contactPhone: string,
    n: number,
    time: string,
    date = day(7),
  ) => {
    const { name, sex, birthDate } = somebody(n);
    const old = await registered(w.world, w.owner, {
      contactPhone,
      givenName: name.given,
      fatherName: name.father,
      familyName: name.family,
      sex,
      birthDate,
    });
    const mine = await bookedFor(w, p, slot(time, date), n);
    return { old: old.id, chart: await chartOf(mine.id) };
  };
  const linksOf = async (p: Patient) => {
    const rows = await db().select().from(chartLink).where(eq(chartLink.accountId, p.accountId));
    return rows.map((l) => [l.patientId, l.endedAt === null]);
  };

  it('a merge keeps the account’s link only where the phone is the one it proved', async () => {
    const [p, q] = [await w.patient(), await w.patient()];
    const same = await twins(p, p.phone, 1, '10:00');
    await merged(w.world, w.owner, same.old, same.chart);
    expect(await linksOf(p)).toEqual([[same.old, true]]);
    const strange = await twins(q, w.world.phone(), 2, '10:10');
    await merged(w.world, w.owner, strange.old, strange.chart);
    // Ended where it was: the kept chart never had it.
    expect(await linksOf(q)).toEqual([[strange.chart, false]]);
  });

  it('nor does it when the chart the booking made is the one kept, or gives its number', async () => {
    const [p, q] = [await w.patient(), await w.patient()];
    const one = await twins(p, w.world.phone(), 5, '10:40');
    await merged(w.world, w.owner, one.chart, one.old);
    expect(await linksOf(p)).toEqual([[one.chart, false]]);
    const two = await twins(q, w.world.phone(), 6, '10:50');
    await merged(w.world, w.owner, two.old, two.chart, { contactPhone: 'other' });
    expect(await linksOf(q)).toEqual([[two.chart, false]]);
  });

  it('is marked on the calendar, the queue and the chart for who answers requests (A-11a-05)', async () => {
    const p = await w.patient();
    const { chart, old } = await twins(p, p.phone, 4, '10:30', DAY);
    const { branchId } = w.clinic;
    const marks = async (cookie: string) => {
      const day = CalendarDay.parse(
        ok(await get(w.app, `/scheduling/calendar/day?branchId=${branchId}&date=${DAY}`, cookie)),
      );
      const queue = QueueToday.parse(
        ok(await get(w.app, `/queue/today?branchId=${branchId}`, cookie)),
      );
      const read = PatientChart.parse(ok(await get(w.app, `/patients/${chart}`, cookie)));
      return {
        day: day.doctors
          .flatMap((d) => d.appointments)
          .filter((a) => [chart, old].includes(a.patient.id))
          .map((a) => a.similar),
        queue: queue.cards
          .flatMap((c) => c.notArrived)
          .filter((e) => [chart, old].includes(e.patient.id))
          .map((e) => e.similar),
        chart: read.similar?.patientId,
      };
    };
    expect(await marks(w.desk.cookie)).toEqual({ day: [true], queue: [true], chart: old });
    expect(await marks(w.dentist.cookie)).toEqual({
      day: [undefined],
      queue: [undefined],
      chart: undefined,
    });
  });

  it('is compared and joined by who answers for its branch', async () => {
    const p = await w.patient();
    const { chart } = await twins(p, p.phone, 3, '10:20');
    const url = `/booking/online-patients/${chart}/similar`;
    await db()
      .update(roleAssignment)
      .set({ branchId: w.clinic.branchId })
      .where(eq(roleAssignment.membershipId, w.desk.membershipId));
    ok(await get(w.app, url, w.desk.cookie));
    // Booked in another branch, where this member has no role.
    const branchId = await addBranch(w.clinic.clinicId);
    await db().update(appointment).set({ branchId }).where(eq(appointment.patientId, chart));
    expect(said(await get(w.app, url, w.desk.cookie))).toEqual([403, 'branch_not_held']);
  });
});
