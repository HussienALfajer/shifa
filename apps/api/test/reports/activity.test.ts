// «المواعيد والحضور», «المرضى الجدد» and «المتابعات» (spec A-12 criteria 1, 5, 6, 23–26, 55, 57;
// slice A-12-02): counts and the no-show rate, walk-ins apart, by weekday and by how early it was
// booked; a day's edges in each branch's own zone; first visits against returning ones, a merged
// chart once; what became of follow-ups and those nobody booked; a doctor held to their own; no
// clinical field anywhere. Appointments are booked through the API today, then moved as needed.
import { appointment, patient, planBundleApplication, visitFollowUp } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { noShowRate, percentText } from '../../src/modules/reports/activity-events.ts';
import { cancelDirectly } from '../appointments/support.ts';
import { dayPlus } from '../billing/credit-support.ts';
import { addBundle, applied, bundle, partsWith } from '../clinical/bundles-support.ts';
import { bookOf, followUpBody } from '../clinical/extras-support.ts';
import { openOf, visited } from '../clinical/support.ts';
import { at, DAY, type DayWorld, dayWorld, type Member, slotAt } from '../queue/support.ts';
import { patch } from '../scheduling/support.ts';
import { addBranch } from '../team/support.ts';
import {
  type Asked,
  allRows,
  cellText,
  figure,
  figures,
  homeOf,
  reportOf,
  rewritten,
  table,
} from './reports-support.ts';

let w: DayWorld;
let owner: Asked;
let mine: Asked;
let doctor: Member;
let other: Member;
const db = () => superuserDb(workerDatabaseName());
/** A quiet week far enough back for every case to have its own days. */
const day = (back: number) => dayPlus(DAY, -back);

type Moved = Partial<typeof appointment.$inferInsert>;
async function moved(id: string, date: string, time: string, set: Moved = {}): Promise<void> {
  const startsAt = new Date(at(date, time));
  const endsAt = new Date(startsAt.getTime() + 600_000);
  const createdAt = new Date(Math.min(startsAt.getTime(), Date.now() - 60_000));
  await rewritten((tx) =>
    tx
      .update(appointment)
      .set({ startsAt, endsAt, bufferUntil: endsAt, createdAt, ...set })
      .where(eq(appointment.id, id)),
  );
}

let slot = 0;
/** `HH:MM` of the `n`th ten minutes from `hour`. */
const clockOf = (hour: number, n: number): string =>
  [hour + Math.floor(n / 6), (n % 6) * 10].map((x) => String(x).padStart(2, '0')).join(':');
/** A time of day no other moved appointment has. */
const free = (): string => {
  slot += 1;
  return clockOf(2, slot);
};

/** An appointment of a new chart, moved to `date`; its patient. */
async function on(date: string, set: Moved = {}, m = doctor, time = free()) {
  // Booked in the doctor's shift; the slot is free again once it moved.
  const card = await slotAt(w, m.membershipId, clockOf(9, slot % 24));
  await moved(card.id, date, time, set);
  return { id: card.id, patientId: card.patient.id };
}

beforeAll(async () => {
  w = await dayWorld(2027_12_04);
  doctor = await w.doctor();
  other = await w.doctor();
  owner = { app: w.world.app, cookie: w.owner };
  mine = { app: w.world.app, cookie: doctor.cookie };
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const only = (date: string, to = date) => ({ from: date, to });

describe('percentages', () => {
  it('one decimal, half up, nothing of nothing', () => {
    expect([percentText(1n, 8n), percentText(1n, 3n), percentText(2n, 4n)]).toEqual([
      '12.5',
      '33.3',
      '50',
    ]);
    expect([percentText(-1n, 8n), percentText(1n, 0n), percentText(1n, 2000n)]).toEqual([
      '-12.5',
      null,
      '0.1',
    ]);
    expect(noShowRate(0, 0)).toBeNull();
  });
});

describe('«المواعيد والحضور»', () => {
  const D = day(40);

  beforeAll(async () => {
    const early = (days: number) => ({ createdAt: new Date(at(dayPlus(D, -days), '09:00')) });
    await on(D, { status: 'done', ...early(0) });
    await on(D, { status: 'in_room', ...early(3) });
    await on(D, { status: 'no_show', ...early(4) }, other);
    const cancelled = await on(D, early(15), other);
    await cancelDirectly(w.clinic.clinicId, cancelled.id);
    await on(D, { status: 'done', source: 'walk_in' });
    await on(D, { status: 'waiting', ...early(8) });
    // The day before, for the change; and both edges of the day in the branch's zone.
    await on(day(41), { status: 'done' }, doctor, '23:59');
    await on(day(39), { status: 'done' }, doctor, '00:00');
  }, 60_000);

  it('booked, seen, cancelled, missed and its rate; walk-ins stand apart', async () => {
    const r = await reportOf(owner, 'appointments', only(D));
    expect(figures(r)).toEqual({
      booked: '5',
      seen: '2',
      cancelled: '1',
      noShow: '1',
      walkIns: '1',
      noShowRate: '33.3',
    });
    expect(figure(r, 'booked').previous).toEqual({ count: 1 });
    expect(figure(r, 'booked').changePct).toBe('400');
    expect(table(r)).toEqual({
      [doctor.membershipId]: {
        booked: '3',
        seen: '2',
        cancelled: '0',
        noShow: '0',
        walkIns: '1',
        noShowRate: '0',
      },
      [other.membershipId]: {
        booked: '2',
        seen: '0',
        cancelled: '1',
        noShow: '1',
        walkIns: '0',
        noShowRate: '100',
      },
    });
    const sources = await reportOf(owner, 'appointments', { ...only(D), groupBy: 'source' });
    expect(Object.keys(table(sources)).sort()).toEqual(['phone', 'walk_in']);
  });

  it('a day is the branch’s: midnight opens the next one', async () => {
    const count = async (date: string) =>
      figures(await reportOf(owner, 'appointments', only(date)))['booked'];
    expect([await count(day(41)), await count(day(39)), await count(day(38))]).toEqual([
      '1',
      '1',
      '0',
    ]);
    const daily = await reportOf(owner, 'appointments', only(day(41), day(39)));
    expect(daily.series.map((p) => cellText(p.values[0]))).toEqual(['1', '5', '1']);
  });

  it('by weekday from Saturday, and by how early it was booked', async () => {
    const r = await reportOf(owner, 'appointments', only(D));
    expect(r.byWeekday.map((b) => b.key)).toEqual([
      'saturday',
      'sunday',
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
    ]);
    const name = new Date(`${D}T12:00:00Z`)
      .toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })
      .toLowerCase();
    expect(r.byWeekday.filter((b) => b.booked > 0)).toEqual([
      { key: name, booked: 5, seen: 2, cancelled: 1, noShow: 1, noShowRate: '33.3' },
    ]);
    expect(r.byLeadTime.map((b) => [b.key, b.booked, b.noShowRate])).toEqual([
      ['same_day', 1, '0'],
      ['days_1_3', 1, '0'],
      ['days_4_7', 1, '100'],
      ['days_8_14', 1, null],
      ['days_15_more', 1, null],
    ]);
  });

  it('each count is its rows, a cancelled one with its reason', async () => {
    const r = await reportOf(owner, 'appointments', only(D));
    for (const key of ['booked', 'seen', 'cancelled', 'noShow', 'walkIns']) {
      const rows = await allRows(owner, 'appointments', { ...only(D), rowsKey: key });
      expect([key, String(rows.items.length)]).toEqual([key, figures(r)[key]]);
      expect(rows.items.every((x) => x.link?.kind === 'appointment')).toBe(true);
    }
    const cancelled = await allRows(owner, 'appointments', { ...only(D), rowsKey: 'cancelled' });
    expect(cancelled.items[0]?.cells[3]).toEqual({ code: 'clinic' });
  });

  it('a doctor sees their own, whoever they ask for', async () => {
    const r = await reportOf(mine, 'appointments', { ...only(D), memberIds: other.membershipId });
    expect(figures(r)).toMatchObject({ booked: '3', noShow: '0' });
    expect(r.filters.memberIds).toEqual([doctor.membershipId]);
    const rows = await allRows(mine, 'appointments', { ...only(D), rowsKey: 'noShow' });
    expect(rows.items).toEqual([]);
  });

  it('another branch keeps its own midnight', async () => {
    const branchId = await addBranch(w.clinic.clinicId, 'فرع اعزاز');
    // 12 hours or so away from the main one, whichever that is.
    const zone = 'Pacific/Kiritimati';
    const saved = await patch(owner.app, `/branches/${branchId}`, { timeZone: zone }, w.owner);
    expect(saved.statusCode).toBe(200);
    const there = (instant: Date) => instant.toLocaleDateString('en-CA', { timeZone: zone });
    const { id } = await on(day(60), { status: 'done', branchId }, doctor, '20:00');
    const [row] = await db().select().from(appointment).where(eq(appointment.id, id));
    const its = there(row?.startsAt ?? new Date(0));
    const asked = { branchIds: branchId };
    const r = await reportOf(owner, 'appointments', { ...only(its), ...asked });
    expect([figures(r)['booked'], r.timeZone]).toEqual(['1', zone]);
    expect(r.coverage).toEqual({ branches: 1, ofBranches: 2 });
    const next = await reportOf(owner, 'appointments', { ...only(dayPlus(its, 1)), ...asked });
    expect(figures(next)['booked']).toBe('0');
  });
});

describe('«المرضى الجدد»', () => {
  const D = day(20);
  const registered = (id: string, date: string, set: Partial<typeof patient.$inferInsert> = {}) =>
    rewritten((tx) =>
      tx
        .update(patient)
        .set({ createdAt: new Date(at(date, '08:00')), ...set })
        .where(eq(patient.id, id)),
    );

  it('charts opened, a merged one once; seen for the first time or again', async () => {
    const first = await on(D, { status: 'done' });
    await registered(first.patientId, D);
    const back = await on(D, { status: 'done' }, other);
    await registered(back.patientId, day(30));
    const before = await on(day(30), { status: 'done' }, other);
    await rewritten((tx) =>
      tx
        .update(appointment)
        .set({ patientId: back.patientId })
        .where(eq(appointment.id, before.id)),
    );
    const double = await on(D);
    await registered(double.patientId, D, { mergedIntoId: first.patientId, state: 'merged' });

    const r = await reportOf(owner, 'new_patients', only(D));
    expect(figures(r)).toEqual({ registered: '1', firstVisits: '1', returning: '1' });
    const rows = await allRows(owner, 'new_patients', { ...only(D), rowsKey: 'returning' });
    expect(rows.items.map((x) => x.link)).toEqual([{ kind: 'patient', id: back.patientId }]);
    // The doctor's own: the returning one is another's patient.
    expect(figures(await reportOf(mine, 'new_patients', only(D)))).toEqual({
      registered: '1',
      firstVisits: '1',
      returning: '0',
    });
  });
});

describe('«المتابعات»', () => {
  const D = day(10);
  const typed = 'نص سريري لا يخرج من الزيارة';

  async function opened(m: Member, date?: string) {
    const { patientId } = await on(date ?? day(50), { status: 'done' }, m);
    const res = await openOf(w, m.cookie, {
      patientId,
      visitTypeId: w.typeId,
      branchId: w.clinic.branchId,
    });
    return { patientId, visitId: visited(res).id };
  }

  async function followUp(date: string, set: Moved = {}, m = doctor) {
    const { patientId, visitId } = await opened(m);
    const time = free();
    const booked = clockOf(9, slot % 24);
    const body = followUpBody(w, { doctorId: m.membershipId, patientId, visitId }, DAY, booked);
    const res = await bookOf(w, m.cookie, body);
    if (res.statusCode !== 201) throw new Error(`follow-up: ${res.body}`);
    const [link] = await db()
      .select()
      .from(visitFollowUp)
      .where(eq(visitFollowUp.visitId, visitId));
    const id = link?.appointmentId ?? '';
    await moved(id, date, time, { createdAt: new Date(at(day(30), '10:00')), ...set });
    return { id, patientId };
  }

  /** A visit whose applied bundle asks to come back in a week, with nothing booked. */
  async function unbooked(m: Member) {
    const { patientId, visitId } = await opened(m, day(3));
    const made = bundle(
      await addBundle(w, m.cookie, `باقة ${visitId.slice(-8)}`, {
        parts: partsWith({ advice: typed, followUp: '1w' }),
      }),
    );
    const plan = await applied(w, m.cookie, visitId, made.id);
    return { patientId, visitId, on: plan.followUp?.date ?? dayPlus(DAY, 7) };
  }

  it('by what became of them', async () => {
    await followUp(D, { status: 'done' });
    await followUp(D, { status: 'no_show' });
    // Its day went by and nobody marked it.
    await followUp(D, { status: 'confirmed', confirmedChannel: 'phone' });
    const dropped = await followUp(D);
    await cancelDirectly(w.clinic.clinicId, dropped.id);
    await followUp(D, { status: 'done' }, other);
    await followUp(dayPlus(DAY, 5));
    const r = await reportOf(owner, 'follow_ups', only(D, dayPlus(DAY, 5)));
    expect(figures(r)).toEqual({
      attended: '2',
      coming: '1',
      missed: '2',
      cancelled: '1',
      unbooked: '0',
    });
    expect(figures(await reportOf(mine, 'follow_ups', only(D)))).toMatchObject({ attended: '1' });
  });

  it('those a doctor set and nobody booked, on the report and on the home', async () => {
    const waiting = await unbooked(doctor);
    const later = await unbooked(other);
    const period = only(DAY, dayPlus(DAY, 10));
    const r = await reportOf(owner, 'follow_ups', period);
    expect(figures(r)['unbooked']).toBe('2');
    const rows = await allRows(owner, 'follow_ups', { ...period, rowsKey: 'unbooked' });
    expect(rows.columns.map((c) => c.key)).toEqual(['patient', 'doctor', 'branch']);
    expect(rows.items.map((x) => x.link?.id).sort()).toEqual(
      [waiting.patientId, later.patientId].sort(),
    );
    // No clinical text, whatever the visit holds (criterion 26).
    expect(JSON.stringify([r, rows])).not.toContain(typed);
    const own = await allRows(mine, 'follow_ups', { ...period, rowsKey: 'unbooked' });
    expect(own.items.map((x) => x.link?.id)).toEqual([waiting.patientId]);
    // The home's card says who still waits for a date, not who came.
    const card = (await homeOf(owner)).cards.find((c) => c.key === 'follow_ups');
    expect(card?.figure?.key).toBe('unbooked');
    // A week ahead is not a call for today; four days later it is.
    const waits = async () =>
      (await homeOf(owner)).attention.find((a) => a.key === 'unbooked')?.count ?? 0;
    expect(await waits()).toBe(0);
    await rewritten((tx) =>
      tx
        .update(planBundleApplication)
        .set({ followUpOn: dayPlus(DAY, 3) })
        .where(eq(planBundleApplication.visitId, waiting.visitId)),
    );
    expect(await waits()).toBe(1);
    // Booking any later appointment with the doctor takes it off.
    await on(DAY, {
      patientId: waiting.patientId,
      startsAt: new Date(at(dayPlus(DAY, 9), '10:00')),
      endsAt: new Date(at(dayPlus(DAY, 9), '10:10')),
      bufferUntil: new Date(at(dayPlus(DAY, 9), '10:10')),
    });
    expect(await waits()).toBe(0);
  });
});
