// Two kinds of people, two kinds of session (spec A-11a criteria 27, 29, 40; slice A-11a-04): a
// patient's opens no route of a member and a member's none of a patient; the chart a booking made is
// joined or kept by reception; and nothing the clinic knows leaves in a public answer or a log.
import { randomUUID } from 'node:crypto';
import { JoinedPatient, SimilarCharts } from '@shifa/contracts';
import { appointment, auditEvent, chartLink, onlineChart, patient } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { booked as deskBooked } from '../appointments/support.ts';
import { cardOf, deskDo } from '../patient-app/support.ts';
import { registered } from '../patients/support.ts';
import { clinicPage, db, get, patch, post } from '../public-page/support.ts';
import { arrived } from '../queue/support.ts';
import {
  at,
  booked,
  cancelOf,
  DAY,
  held,
  listOf,
  mineOf,
  type OnlineWorld,
  ok,
  onlineWorld,
  type Patient,
  requestsOf,
  said,
  sameAs,
  signedIn,
  slot,
  somebody,
} from './support.ts';

let w: OnlineWorld;
beforeAll(async () => {
  w = await onlineWorld(1109);
});
afterAll(async () => {
  await w.app.app.close();
});

const day = (n: number) => addDays(DAY, n);
const chartOf = async (appointmentId: string) => {
  const [row] = await db().select().from(appointment).where(eq(appointment.id, appointmentId));
  if (!row) throw new Error('no appointment');
  return row.patientId;
};
/** An old chart of the clinic, and the same person's booking from another account of that phone. */
async function twins(p: Patient, time: string, n: number, apart: Record<string, unknown> = {}) {
  const { name, sex, birthDate } = somebody(n, { relation: 'self' });
  const old = await registered(w.world, w.owner, {
    contactPhone: p.phone,
    givenName: name.given,
    fatherName: name.father,
    familyName: name.family,
    sex,
    birthDate,
    ...apart,
  });
  const mine = await booked(w, p, slot(time, day(1)), {
    person: somebody(n, { relation: 'self' }),
  });
  return { old, mine, chart: await chartOf(mine.id) };
}
const online = (method: 'join' | 'keep', chart: string, body: object, cookie = w.desk.cookie) =>
  post(
    w.app,
    `/booking/online-patients/${chart}/${method}`,
    { commandId: randomUUID(), ...body },
    cookie,
  );
const similarOf = (chart: string, cookie = w.desk.cookie) =>
  get(w.app, `/booking/online-patients/${chart}/similar`, cookie);

describe('sessions', () => {
  it('a patient’s opens nothing of a member, a member’s nothing of a patient', async () => {
    const p = await w.patient();
    const { id } = await booked(w, p, slot('09:00', day(1)));
    const branch = `branchId=${w.clinic.branchId}`;
    for (const url of [
      '/me',
      '/auth/session',
      `/appointments/${id}`,
      `/booking/requests?${branch}`,
      `/patients/${await chartOf(id)}`,
      `/queue/today?${branch}`,
      '/platform/clinics',
    ]) {
      const res = await p.browser.call('GET', url);
      expect([url, res.statusCode]).toEqual([url, 401]);
    }
    for (const cookie of [w.owner, w.desk.cookie, w.admin]) {
      for (const url of [
        '/patient/session',
        '/patient/persons',
        '/patient/appointments',
        `/patient/appointments/${id}`,
      ]) {
        const res = await get(w.app, url, cookie);
        expect([url, res.statusCode]).toEqual([url, 401]);
      }
    }
    // Both on one browser: each route takes its own.
    const both = w.browser();
    for (const pair of `${p.browser.cookie}; ${w.desk.cookie}`.split('; ')) both.keep(pair);
    expect((await both.call('GET', `/patient/appointments/${id}`)).statusCode).toBe(200);
    expect((await both.call('GET', `/appointments/${id}`)).statusCode).toBe(200);
  });
});

describe('the chart a booking made (criterion 40)', () => {
  it('is compared by who sees both, and that is logged as both opened', async () => {
    const p = await w.patient();
    const { old, mine, chart } = await twins(p, '09:10', 2);
    const pair = SimilarCharts.parse(ok(await similarOf(chart)));
    expect([pair.online.patientId, pair.existing.patientId]).toEqual([chart, old.id]);
    for (const id of [chart, old.id]) {
      const seen = await db().select().from(auditEvent).where(eq(auditEvent.targetId, id));
      expect(seen.map((e) => e.event)).toContain('patient.chart_viewed');
    }
    // A chart that no booking made has no such page, and an accountant opens none.
    expect((await similarOf(old.id)).statusCode).toBe(404);
    const accountant = await w.member('accountant');
    expect((await similarOf(chart, accountant.cookie)).statusCode).toBe(403);
    expect((await listOf(p)).upcoming.map((a) => a.id)).toEqual([mine.id]);
  });

  it('joined: the bookings go to the old chart, and the next one follows', async () => {
    const p = await w.patient();
    const { old, mine, chart } = await twins(p, '09:20', 3);
    const { version } = SimilarCharts.parse(ok(await similarOf(chart)));
    const into = { intoPatientId: old.id };
    expect(said(await online('join', chart, { ...into, expectVersion: version + 1 }))).toEqual([
      409,
      'stale',
    ]);
    const wrong = { intoPatientId: randomUUID(), expectVersion: version };
    expect((await online('join', chart, wrong)).statusCode).toBe(404);
    const body = { commandId: randomUUID(), ...into, expectVersion: version };
    const joined = JoinedPatient.parse(ok(await online('join', chart, body)));
    expect(joined).toMatchObject({ patientId: old.id, appointments: [{ id: mine.id }] });
    expect(JoinedPatient.parse(ok(await online('join', chart, body)))).toEqual(joined);
    expect(await chartOf(mine.id)).toBe(old.id);
    const [gone] = await db().select().from(patient).where(eq(patient.id, chart));
    expect(gone?.state).not.toBe('active');
    // The patient sees one booking as before, and is never told of a chart.
    expect(await mineOf(p, mine.id)).toMatchObject({ state: 'confirmed', person: mine.person });
    const next = await booked(w, p, slot('09:20', day(2)), sameAs(mine));
    expect(await chartOf(next.id)).toBe(old.id);
  });

  it('joined to a chart of another phone, the next booking opens a new chart, not that one', async () => {
    const p = await w.patient();
    const { old, mine, chart } = await twins(p, '09:30', 4);
    const { version } = SimilarCharts.parse(ok(await similarOf(chart)));
    ok(await online('join', chart, { intoPatientId: old.id, expectVersion: version }));
    const { updatedAt } = ok(await get(w.app, `/patients/${old.id}`, w.owner)) as {
      updatedAt: string;
    };
    const change = {
      expectedUpdatedAt: updatedAt,
      // Of somebody else: a phone alone would leave the holder's open file linked (A-11b-04).
      givenName: 'المختلفة',
      contactPhone: w.world.phone(),
    };
    ok(await patch(w.app, `/patients/${old.id}`, change, w.owner));
    const next = await booked(w, p, slot('09:30', day(2)), sameAs(mine));
    expect(await chartOf(next.id)).not.toBe(old.id);
  });

  it.each([
    {
      say: 'another phone',
      n: 10,
      time: '10:20',
      other: () => ({ contactPhone: w.world.phone() }),
    },
    {
      say: 'a birth year two years off',
      n: 11,
      time: '10:30',
      other: () => ({ birthDate: '1989-03-03' }),
    },
  ])('joined to a chart of $say: the account is not linked to it', async ({ n, time, other }) => {
    const p = await w.patient();
    const { old, mine, chart } = await twins(p, time, n, other());
    // What the clinic itself booked on its chart.
    const theirs = await deskBooked(w.app, w.desk.cookie, {
      patientId: old.id,
      branchId: w.clinic.branchId,
      doctorId: w.dentist.membershipId,
      typeId: w.typeId,
      start: at(day(3), time),
    });
    const { version } = SimilarCharts.parse(ok(await similarOf(chart)));
    ok(await online('join', chart, { intoPatientId: old.id, expectVersion: version }));
    expect(await chartOf(mine.id)).toBe(old.id);

    const links = await db().select().from(chartLink).where(eq(chartLink.patientId, old.id));
    expect(links.filter((l) => l.endedAt === null)).toEqual([]);
    expect((await listOf(p)).upcoming.map((a) => a.id)).toEqual([mine.id]);
    const res = await p.browser.call('GET', `/patient/appointments/${theirs.id}`);
    expect(res.statusCode).toBe(404);
    // What they booked stays theirs to read and to cancel.
    const own = await mineOf(p, mine.id);
    expect((await cancelOf(p, own)).statusCode).toBeLessThan(300);
  });

  it('joined after reception wrote the old chart’s phone on it: the account is not linked', async () => {
    const p = await w.patient();
    const contactPhone = w.world.phone();
    const { old, mine, chart } = await twins(p, '11:00', 14, { contactPhone });
    const { updatedAt: expectedUpdatedAt } = ok(
      await get(w.app, `/patients/${chart}`, w.owner),
    ) as { updatedAt: string };
    const change = { expectedUpdatedAt, contactPhone, acknowledgedCandidateIds: [old.id] };
    ok(await patch(w.app, `/patients/${chart}`, change, w.owner));
    const { version } = SimilarCharts.parse(ok(await similarOf(chart)));
    ok(await online('join', chart, { intoPatientId: old.id, expectVersion: version }));
    const links = await db().select().from(chartLink).where(eq(chartLink.patientId, old.id));
    expect(links.filter((l) => l.endedAt === null)).toEqual([]);
    expect((await listOf(p)).upcoming.map((a) => a.id)).toEqual([mine.id]);
  });

  it.each([
    { say: 'ends where the kept chart has not the account’s number', n: 15, time: '11:10' },
    {
      say: 'stays where the kept chart has it as a second number',
      n: 16,
      time: '11:20',
      has: true,
    },
  ])('joined after the account’s number became a second one: the link $say', async (of) => {
    const p = await w.patient();
    const contactPhone = w.world.phone();
    const secondPhone = p.phone;
    const { old, chart } = await twins(p, of.time, of.n, {
      contactPhone,
      ...(of.has ? { secondPhone } : {}),
    });
    const { updatedAt: expectedUpdatedAt } = ok(
      await get(w.app, `/patients/${chart}`, w.owner),
    ) as { updatedAt: string };
    const change = {
      expectedUpdatedAt,
      contactPhone,
      secondPhone,
      acknowledgedCandidateIds: [old.id],
    };
    ok(await patch(w.app, `/patients/${chart}`, change, w.owner));
    const { version } = SimilarCharts.parse(ok(await similarOf(chart)));
    ok(await online('join', chart, { intoPatientId: old.id, expectVersion: version }));
    const links = await db().select().from(chartLink).where(eq(chartLink.patientId, old.id));
    expect(links.filter((l) => l.endedAt === null)).toHaveLength(of.has ? 1 : 0);
  });

  it('booked with a phone that another clinic’s reception confirmed: joined, the link ends', async () => {
    const elsewhere = randomUUID();
    const p = await signedIn(w, w.browser(), w.world.phone(), elsewhere);
    // The very phone and birth year of the old chart: only the proof is another clinic's (ADR-0069).
    const { old, mine, chart } = await twins(p, '10:40', 12);
    const { version } = SimilarCharts.parse(ok(await similarOf(chart)));
    ok(await online('join', chart, { intoPatientId: old.id, expectVersion: version }));
    const links = await db().select().from(chartLink).where(eq(chartLink.patientId, old.id));
    expect(links.filter((l) => l.endedAt === null)).toEqual([]);
    expect((await listOf(p)).upcoming.map((a) => a.id)).toEqual([mine.id]);
  });

  it('and stays where this clinic’s reception agreed to it since', async () => {
    const p = await signedIn(w, w.browser(), w.world.phone(), randomUUID());
    const { old, chart } = await twins(p, '10:50', 13);
    const [item] = (await cardOf(w, chart)).items;
    ok(
      await deskDo(w, chart, `/${item?.id ?? ''}/consent`, {
        present: true,
        agreed: true,
        expectVersion: item?.version,
      }),
    );
    const { version } = SimilarCharts.parse(ok(await similarOf(chart)));
    ok(await online('join', chart, { intoPatientId: old.id, expectVersion: version }));
    const links = await db().select().from(chartLink).where(eq(chartLink.patientId, old.id));
    // Still with no number this clinic has a proof of: the consent alone keeps it.
    expect(links).toMatchObject([{ endedAt: null, access: 'file', phoneHmac: null }]);
  });

  it('kept: they are two people, and nobody is asked again', async () => {
    const p = await w.patient();
    const { chart } = await twins(p, '09:40', 5);
    const { version } = SimilarCharts.parse(ok(await similarOf(chart)));
    const body = { commandId: randomUUID(), expectVersion: version };
    for (let i = 0; i < 2; i += 1) {
      expect((await online('keep', chart, body)).statusCode).toBe(204);
    }
    const [row] = await db().select().from(onlineChart).where(eq(onlineChart.patientId, chart));
    expect(row?.answer).toBe('kept');
    expect((await similarOf(chart)).statusCode).toBe(404);
  });

  it('is joined only until its first visit', async () => {
    const p = await w.patient();
    const { old, mine, chart } = await twins(p, '09:50', 6);
    const { version } = SimilarCharts.parse(ok(await similarOf(chart)));
    const today = await booked(w, p, slot('09:50'), sameAs(mine));
    await arrived(w, today.id);
    const res = await online('join', chart, { intoPatientId: old.id, expectVersion: version });
    expect(said(res)).toEqual([409, 'has_visit']);
  });
});

describe('what leaves (criterion 27)', () => {
  it('no name, phone or chart in a public answer, and none of the patient’s in a log', async () => {
    const p = await w.patient();
    const { mine, chart, old } = await twins(p, '10:00', 7);
    const open = [
      JSON.stringify(await clinicPage(w, w.address)),
      JSON.stringify(await held(w, w.browser(), slot('10:10', day(1)))),
      (await p.browser.call('GET', `/patient/appointments/${mine.id}`)).body,
      (await p.browser.call('GET', '/patient/appointments')).body,
    ];
    for (const body of open) {
      for (const secret of [chart, old.id, p.phone, 'similar', 'noShow', 'fileNumber']) {
        expect(body).not.toContain(secret);
      }
    }
    for (const body of open.slice(0, 2)) expect(body).not.toContain('التجريبي');
    const logs = w.app.logs.text();
    expect(logs.length).toBeGreaterThan(0);
    for (const secret of [p.phone, p.phone.slice(1), 'التجريبي', p.browser.cookie.split('=')[1]]) {
      expect(logs).not.toContain(secret);
    }
    expect(await requestsOf(w)).toEqual([]);
  });
});
