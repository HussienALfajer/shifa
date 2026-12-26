// Booking what is held (spec A-11a criteria 16, 20, 21, 23, 25, 26, 34, 52, 65; slice A-11a-04): the
// summary, a replay by the client's id, whose chart it goes on, the limits, and fifty at once for
// one time.
import { randomUUID } from 'node:crypto';
import { BookedAppointment, BookingReview, PatientChart } from '@shifa/contracts';
import {
  appointment,
  bookingHold,
  chartLink,
  notice,
  onlineBooking,
  onlineChart,
  patient,
  patientPerson,
} from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NO_PERSON } from '../../src/access/scope.ts';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { book, bookingBody, chartId } from '../appointments/support.ts';
import { registered } from '../patients/support.ts';
import { db, get, patch, put } from '../public-page/support.ts';
import {
  at,
  booked,
  bookedFor,
  confirmBody,
  confirmOf,
  DAMASCUS_DAY,
  DAY,
  evening,
  held,
  holdOf,
  listOf,
  NEXT_DAY,
  type OnlineWorld,
  ok,
  onlineWorld,
  type Patient,
  refused,
  said,
  sameAs,
  slot,
  somebody,
  tryBook,
} from './support.ts';

let w: OnlineWorld;
beforeAll(async () => {
  w = await onlineWorld(1105);
});
afterAll(async () => {
  await w.app.app.close();
});

const day = (n: number) => addDays(DAY, n);
const rowOf = async (id: string) => {
  const [row] = await db().select().from(appointment).where(eq(appointment.id, id));
  if (!row) throw new Error('no appointment');
  return row;
};
const chartsWith = (phone: string) =>
  db().select().from(patient).where(eq(patient.contactPhone, phone));
const chartOf = async (id: string) =>
  PatientChart.parse(ok(await get(w.app, `/patients/${id}`, w.owner)));

describe('the summary, then the booking (criteria 16, 20, 21)', () => {
  it('says all of it before anything is written, and the booking says the same', async () => {
    const p = await w.patient();
    const hold = await held(w, p.browser, slot('09:00'));
    const res = await p.browser.call('POST', '/patient/bookings/review', {
      holdId: hold.id,
      person: somebody(),
    });
    const review = BookingReview.parse(ok(res));
    expect(review).toMatchObject({
      startsAt: at(DAY, '09:00'),
      queue: null,
      fee: { kind: 'at_clinic' },
      changeUntil: at(DAY, '07:00'),
      needsApproval: false,
      decideBy: null,
      arriveBefore: at(DAY, '08:50'),
      clinic: { address: w.address },
      type: { id: w.typeId },
      person: { relation: 'self' },
    });
    expect(await chartsWith(p.phone)).toEqual([]);

    const body = confirmBody(hold.id);
    const first = BookedAppointment.parse(ok(await confirmOf(p, body)));
    expect(first).toMatchObject({
      id: body.id,
      state: 'confirmed',
      clinic: review.clinic,
      branch: review.branch,
      doctor: review.doctor,
      startsAt: review.startsAt,
      changeUntil: review.changeUntil,
      allowed: ['move', 'cancel', 'confirm', 'follow'],
      movesLeft: 3,
      endedBy: null,
      move: null,
    });
    const row = await rowOf(body.id);
    expect(row).toMatchObject({
      source: 'web',
      createdBy: NO_PERSON,
      approval: null,
      status: 'booked',
    });
    const [chart, ...more] = await chartsWith(p.phone);
    expect(more).toEqual([]);
    expect(chart).toMatchObject({ id: row.patientId, relation: 'holder', createdBy: NO_PERSON });

    // The answer was lost: the same again, once and at the same moment, is the same booking.
    const again = await Promise.all([confirmOf(p, body), confirmOf(p, body), confirmOf(p, body)]);
    for (const r of again) expect(ok(r)).toMatchObject({ id: body.id, startsAt: first.startsAt });
    expect(await db().$count(appointment, eq(appointment.patientId, row.patientId))).toBe(1);
    // The id with another content, or of another account, is not that booking.
    expect(said(await confirmOf(p, { ...body, person: somebody(3) }))).toEqual([
      409,
      'appointment_id_taken',
    ]);
    const other = await w.patient();
    const theirs = await held(w, other.browser, slot('09:10'));
    expect(said(await confirmOf(other, { ...body, holdId: theirs.id }))).toEqual([
      409,
      'appointment_id_taken',
    ]);
    // The clinic hears of it, without a member who did it.
    const told = await db().select().from(notice).where(eq(notice.appointmentId, body.id));
    expect(told.map((n) => n.kind)).toEqual(['online_booking']);
  });

  it('three of the same at once make one, from the app too', async () => {
    const p = await w.patient('app');
    const hold = await held(w, p.browser, slot('09:20'));
    const body = confirmBody(hold.id);
    const all = await Promise.all([confirmOf(p, body), confirmOf(p, body), confirmOf(p, body)]);
    for (const r of all) expect(ok(r)).toMatchObject({ id: body.id });
    expect((await rowOf(body.id)).source).toBe('app');
    expect(await chartsWith(p.phone)).toHaveLength(1);
  });

  it('takes a person and a hold, and refuses price, rights and notes', async () => {
    const p = await w.patient();
    const { id } = await held(w, p.browser, slot('09:30'));
    for (const extra of [{ fee: 1 }, { note: 'x' }, { status: 'confirmed' }, { source: 'app' }]) {
      expect((await confirmOf(p, { ...confirmBody(id), ...extra })).statusCode).toBe(400);
    }
    // Someone else needs who books for them (criterion 34); two persons, or none, is no request.
    const other = confirmBody(id, { person: somebody(2) });
    expect((await confirmOf(p, other)).statusCode).toBe(400);
    expect((await confirmOf(p, { ...confirmBody(id), personId: randomUUID() })).statusCode).toBe(
      400,
    );
    expect((await confirmOf(p, confirmBody(id, { personId: randomUUID() }))).statusCode).toBe(404);
    const named = await confirmOf(p, { ...other, booker: 'سعاد التجريبي' });
    const { id: made } = BookedAppointment.parse(ok(named));
    const [row] = await db()
      .select()
      .from(onlineBooking)
      .where(eq(onlineBooking.appointmentId, made));
    expect(row).toMatchObject({ forSelf: false, bookerName: 'سعاد التجريبي', privacyVersion: 1 });
    // A used hold books nothing more.
    expect(
      said(await confirmOf(p, confirmBody(id, { person: somebody(4) }, { booker: 'س' }))),
    ).toEqual([409, 'hold_ended']);
  });

  it('asks again when the privacy text changed, and keeps the hold (criterion 52)', async () => {
    const p = await w.patient();
    const { id } = await held(w, p.browser, slot('09:40'));
    const old = confirmBody(id, undefined, { privacyVersion: 2 });
    expect(said(await confirmOf(p, old))).toEqual([409, 'privacy_changed']);
    ok(await confirmOf(p, { ...old, privacyVersion: 1 }));
  });

  it('a hold that ended books nothing, and another’s hold is not found', async () => {
    const [p, q] = [await w.patient(), await w.patient()];
    const { id } = await held(w, p.browser, slot('09:50'));
    expect((await confirmOf(q, confirmBody(id))).statusCode).toBe(404);
    w.clock.advanceBy(5 * 60_000);
    expect(said(await confirmOf(p, confirmBody(id)))).toEqual([409, 'hold_ended']);
    expect(await chartsWith(p.phone)).toEqual([]);
  });

  it('a time that reception took meanwhile answers the nearest, and leaves no chart', async () => {
    const p = await w.patient();
    const { id } = await held(w, p.browser, slot('10:00'));
    await reception('10:00');
    const gone = refused(await confirmOf(p, confirmBody(id)));
    expect(gone).toMatchObject({ status: 409, code: 'slot_taken' });
    expect(gone.nearest).toHaveLength(3);
    expect(await chartsWith(p.phone)).toEqual([]);
    expect(await db().$count(patientPerson, eq(patientPerson.accountId, p.accountId))).toBe(0);
  });
});

const deskBooks = (patientId: string, start: string) => {
  const { membershipId: doctorId } = w.dentist;
  const where = { doctorId, branchId: w.clinic.branchId, typeId: w.typeId };
  return book(w.app, w.desk.cookie, bookingBody({ patientId, ...where, start }));
};
/** Reception books `time` of DAY for a new chart. */
const reception = async (time: string, date = DAY) => {
  ok(await deskBooks(await chartId(w.world, w.clinic), at(date, time)));
};

describe('whose chart it is (criteria 20, 26, 65)', () => {
  it('someone booked for before is booked on the same chart, by who they are', async () => {
    const p = await w.patient();
    const first = await booked(w, p, slot('09:00', day(1)));
    const second = await booked(w, p, slot('09:00', day(2)), sameAs(first));
    const [a, b] = [await rowOf(first.id), await rowOf(second.id)];
    expect(b.patientId).toBe(a.patientId);
    // «لي» typed again is the account's one holder.
    const third = await booked(w, p, slot('09:00', day(3)), {
      person: somebody(5, { relation: 'self' }),
    });
    expect((await rowOf(third.id)).patientId).toBe(a.patientId);
    expect(await chartsWith(p.phone)).toHaveLength(1);
  });

  it('a chart that got another phone is not theirs any more: a new one, and never a word', async () => {
    const p = await w.patient();
    const name = { given: 'غصون', father: 'وليد', family: 'المختبر' };
    // Another adult's: the holder's own open file would stay linked (A-11b-04, links.test.ts).
    const whom = { person: somebody(1, { name }) };
    const by = { booker: 'سعاد التجريبي' };
    const first = await booked(w, p, slot('09:10', day(1)), whom, by);
    const { patientId } = await rowOf(first.id);
    const { updatedAt } = await chartOf(patientId);
    const contactPhone = w.world.phone();
    ok(
      await patch(
        w.app,
        `/patients/${patientId}`,
        { expectedUpdatedAt: updatedAt, contactPhone },
        w.owner,
      ),
    );
    const next = await booked(w, p, slot('09:10', day(2)), sameAs(first), by);
    const chart = (await rowOf(next.id)).patientId;
    expect(chart).not.toBe(patientId);
    expect(next.state).toBe('confirmed');
    const links = await db().select().from(chartLink).where(eq(chartLink.accountId, p.accountId));
    expect(links.map((l) => [l.patientId, l.endedAt === null]).sort()).toEqual(
      [
        [patientId, false],
        [chart, true],
      ].sort(),
    );
  });

  it('a similar chart is for reception’s eyes only', async () => {
    const p = await w.patient();
    const { name, sex, birthDate } = somebody();
    const old = await registered(w.world, w.owner, {
      contactPhone: p.phone,
      givenName: name.given,
      fatherName: name.father,
      familyName: name.family,
      sex,
      birthDate,
    });
    const res = await tryBook(w, p, slot('09:20', day(1)));
    const { id } = BookedAppointment.parse(ok(res));
    expect(res.body).not.toContain(old.id);
    expect(res.body).not.toContain('similar');
    const { patientId } = await rowOf(id);
    expect(patientId).not.toBe(old.id);
    const [made] = await db()
      .select()
      .from(onlineChart)
      .where(eq(onlineChart.patientId, patientId));
    expect(made).toMatchObject({ similarId: old.id, answer: null });
  });

  it('an age alone is an estimate', async () => {
    const p = await w.patient();
    const person = somebody(0, { birthDate: undefined, ageYears: 30 });
    const { id } = await booked(w, p, slot('09:30', day(1)), { person });
    const chart = await chartOf((await rowOf(id)).patientId);
    expect(chart).toMatchObject({ birthDateEstimated: true });
    expect(chart.birthDate.slice(0, 4)).toBe(String(Number(DAMASCUS_DAY.slice(0, 4)) - 30));
  });

  it('«لا يحجز عبر الإنترنت»: asked to call, with the clinic’s number, and what is booked stays', async () => {
    const p = await w.patient();
    const name = { given: 'بتول', father: 'مروان', family: 'النموذجي' };
    const first = await booked(w, p, slot('09:40', day(1)), { person: somebody(0, { name }) });
    const { patientId } = await rowOf(first.id);
    const block = async (blocked: boolean, cookie = w.desk.cookie) =>
      put(
        w.app,
        `/patients/${patientId}/online-booking`,
        {
          commandId: randomUUID(),
          blocked,
          expectedUpdatedAt: (await chartOf(patientId)).updatedAt,
        },
        cookie,
      );
    ok(await block(true));
    const whom = sameAs(first);
    const call = { status: 409, code: 'call_clinic', clinicPhone: '+963940044111' };
    expect(refused(await tryBook(w, p, slot('09:40', day(2)), whom))).toMatchObject(call);
    // Typing the same person again from a new account of that phone is the same person.
    expect((await listOf(p)).upcoming.map((a) => a.id)).toEqual([first.id]);
    // A phone corrected on the chart ends the link, and lifts nothing.
    const phoneOf = async (contactPhone: string) => {
      const expectedUpdatedAt = (await chartOf(patientId)).updatedAt;
      const body = { expectedUpdatedAt, contactPhone };
      ok(await patch(w.app, `/patients/${patientId}`, body, w.owner));
    };
    await phoneOf(w.world.phone());
    expect(refused(await tryBook(w, p, slot('09:40', day(2)), whom))).toMatchObject(call);
    ok(await block(false));
    await booked(w, p, slot('09:40', day(2)), whom);
  });
});

describe('the limits (criterion 25)', () => {
  const reached = (kind: string, own: object | null) => ({
    status: 409,
    code: 'limit_reached',
    bookingLimit: { kind, own },
  });

  it('one a day with a doctor, naming the one there is', async () => {
    const p = await w.patient();
    const first = await booked(w, p, slot('10:10', day(1)));
    const own = { appointmentId: first.id, startsAt: first.startsAt, number: null };
    const whom = sameAs(first);
    expect(refused(await tryBook(w, p, slot('10:20', day(1)), whom))).toMatchObject(
      reached('same_day', own),
    );
    expect(refused(await tryBook(w, p, evening(day(1)), whom))).toMatchObject(
      reached('same_day', own),
    );
    // The clinic's own booking counts, and is not said to be theirs.
    const { patientId } = await rowOf(first.id);
    ok(await deskBooks(patientId, at(day(2), '10:10')));
    expect(refused(await tryBook(w, p, slot('10:20', day(2)), whom))).toMatchObject(
      reached('same_day', null),
    );
    // Someone else of the same phone is another person.
    await bookedFor(w, p, slot('10:20', day(1)), 1);
  });

  it('three a person in a clinic, ten an account, whatever comes at once', async () => {
    const p = await w.patient();
    const persons: string[] = [];
    let n = 0;
    const time = () => `11:${String(n++ % 6)}0`;
    for (let who = 0; who < 4; who += 1) {
      const a = await bookedFor(w, p, slot(time(), day(4 + who)), who + 1);
      persons.push(sameAs(a).personId);
    }
    const more = (who: number, date: string) =>
      tryBook(w, p, slot(time(), date), { personId: persons[who] ?? '' }, { booker: 'سعاد' });
    ok(await more(0, day(8)));
    ok(await more(0, day(9)));
    expect(refused(await more(0, day(10)))).toMatchObject(reached('clinic', null));
    ok(await more(1, day(8)));
    ok(await more(1, day(9)));
    ok(await more(2, day(8)));
    // Nine: two at once by two devices, and one of them is the tenth.
    const [one, two] = [w.browser(), w.browser()];
    const both = await Promise.all(
      [one, two].map(async (browser, i) => {
        for (const [name, value] of p.browser.jar) {
          if (name.includes('patient')) browser.jar.set(name, value);
        }
        const patient: Patient = { ...p, browser };
        const hold = await held(w, browser, slot(`12:${String(i)}0`, day(9)));
        const whom = { personId: persons[2 + i] ?? '' };
        return { patient, body: confirmBody(hold.id, whom, { booker: 'سعاد' }) };
      }),
    );
    expect((await listOf(p)).upcoming).toHaveLength(9);
    const answers = await Promise.all(both.map(({ patient, body }) => confirmOf(patient, body)));
    expect(answers.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    const no = answers.find((r) => r.statusCode === 409);
    if (!no) throw new Error('both booked');
    expect(refused(no)).toMatchObject(reached('account', null));
  });
});

describe('many at once', () => {
  it('fifty for one time, by the web and by reception: one is booked', async () => {
    await db().delete(bookingHold);
    const patients = await Promise.all(Array.from({ length: 25 }, () => w.patient()));
    const charts: string[] = [];
    for (let i = 0; i < 25; i += 1) charts.push(await chartId(w.world, w.clinic));
    const online = patients.map(async (p) => {
      const hold = await holdOf(w, p.browser, slot('12:50', NEXT_DAY));
      return hold.statusCode === 201 || hold.statusCode === 200
        ? confirmOf(p, confirmBody(hold.json<{ id: string }>().id))
        : hold;
    });
    const desk = charts.map((id) => deskBooks(id, at(NEXT_DAY, '12:50')));
    const all = await Promise.all([...online, ...desk]);
    const answers = all.map((r) => (r.statusCode === 201 ? 'booked' : said(r).join(' ')));
    // More at once than the pools hold: on a slow machine some wait past the limit for a connection
    // and hear that the server is busy (OD-243). Any other answer fails, and is named.
    const refusals = ['409 slot_taken', '503 service_unavailable'];
    expect(answers.filter((a) => !refusals.includes(a))).toEqual(['booked']);
    const rows = await db()
      .select()
      .from(appointment)
      .where(eq(appointment.startsAt, new Date(at(NEXT_DAY, '12:50'))));
    expect(rows).toHaveLength(1);
  });

  it('twenty numbers at once are twenty numbers', async () => {
    const date = day(3);
    const patients = await Promise.all(Array.from({ length: 20 }, () => w.patient()));
    const answers = await Promise.all(
      patients.map(async (p) => {
        const hold = await holdOf(w, p.browser, evening(date));
        return hold.statusCode >= 300
          ? hold
          : confirmOf(p, confirmBody(hold.json<{ id: string }>().id));
      }),
    );
    // A doctor's online bookings go one at a time, and these are twice what the pool holds: on a
    // slow machine some hear that the server is busy (OD-243), and nothing of theirs is booked.
    const busy = patients.filter((_, i) => answers[i]?.statusCode === 503);
    const made = answers
      .filter((r) => r.statusCode !== 503)
      .map((r) => BookedAppointment.parse(ok(r)));
    const numbers = made.map((m) => m.queue?.number ?? 0).sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: 20 - busy.length }, (_, i) => i + 1));
    // They book after the others, and take the numbers that follow: none was lost or given twice.
    for (const p of busy) numbers.push((await booked(w, p, evening(date))).queue?.number ?? 0);
    expect(numbers).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });
});
