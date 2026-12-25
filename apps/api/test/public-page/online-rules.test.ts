// Spec A-11a criteria 14, 15, 31, 45, 54, 56, 64 (slice A-11a-02): who sets a doctor's online rules
// and reads them, what a save refuses, and what a stranger is then offered: off until turned on,
// the chosen types alone with their own price and words, the times and numbers under the rule as it
// stands now, and never who took one that is missing.
import { randomUUID } from 'node:crypto';
import {
  type OnlineRule,
  PublicDoctorPage,
  PublicFreeTime,
  PublicTypeList,
} from '@shifa/contracts';
import { auditEvent } from '@shifa/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { booked, bookingBody, chartId } from '../appointments/support.ts';
import { createService } from '../billing/services-support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { at, DAY, type Member, moveTo, NEXT_DAY } from '../queue/support.ts';
import { createType } from '../scheduling/support.ts';
import { addBranch } from '../team/support.ts';
import {
  command,
  db,
  online,
  open,
  type PageWorld,
  pageOf,
  pageWorld,
  post,
  publishedClinic,
  put,
  reasonOf,
  refusal,
  ruleBody,
  ruleFor,
  rulesOf,
} from './support.ts';

const ADDRESS = 'azaz-dental';
let w: PageWorld;
let doctor: Member;
let other: Member;
let patientId: string;

beforeAll(async () => {
  w = await pageWorld(2026_12_24_03);
  doctor = await publishedClinic(w, ADDRESS);
  other = await w.doctor();
  patientId = await chartId(w.world, w.clinic);
}, 240_000);
afterAll(async () => {
  await w.app.app.close();
});

const save = (rule: OnlineRule, body: Record<string, unknown>, cookie = w.owner) =>
  put(w.app, `/booking/online-rules/${rule.scheduleId}`, body, cookie);
const doctorPath = (rest = '') => `/clinics/${ADDRESS}/doctors/dr-1${rest}`;
const doctorPage = async (rest = '') =>
  PublicDoctorPage.parse((await open(w, doctorPath(rest))).json());
const freeOf = (typeId: string, from = DAY, days = 2) =>
  open(w, doctorPath(`/free-time?typeId=${typeId}&from=${from}&days=${String(days)}`));
const free = async (typeId: string, from = DAY, days = 2) =>
  PublicFreeTime.parse((await freeOf(typeId, from, days)).json());

describe('who sets them (criterion 14, permissions)', () => {
  it('starts off, with the defaults', async () => {
    const rule = await ruleFor(w, doctor);
    expect(rule).toMatchObject({
      on: false,
      typeIds: [],
      daysAhead: 30,
      noticeHours: 2,
      maxPerShift: null,
      deadlineHours: 4,
      approval: false,
      version: 0,
      modes: ['slots', 'queue'],
    });
    expect(rule.types.map((t) => t.id)).toEqual([w.typeId]);
    expect((await doctorPage()).doctor).toMatchObject({ online: 'off' });
    expect(refusal(await open(w, doctorPath('/types')))).toEqual([409, 'online_off']);
    expect(refusal(await freeOf(w.typeId))).toEqual([409, 'online_off']);
  });

  it('the owner and reception read every doctor’s; a doctor their own', async () => {
    const ids = async (cookie: string) =>
      (await rulesOf(w, cookie)).map((r) => r.doctor.memberId).sort();
    const both = [doctor.membershipId, other.membershipId].sort();
    expect(await ids(w.owner)).toEqual(both);
    expect(await ids(w.desk.cookie)).toEqual(both);
    expect(await ids(doctor.cookie)).toEqual([doctor.membershipId]);
  });

  it('a doctor saves their own only, and no role else saves any', async () => {
    const mine = await ruleFor(w, other);
    const theirs = await ruleFor(w, doctor);
    const body = { ...command(0), ...ruleBody(mine, { on: false, daysAhead: 7 }) };
    expect((await save(mine, body, other.cookie)).json()).toMatchObject({ daysAhead: 7 });
    expect(refusal(await save(theirs, { ...body, ...command(0) }, other.cookie))).toEqual([
      404,
      'not_found',
    ]);
    const accountant = await w.member('accountant');
    expect(refusal(await save(theirs, body, accountant.cookie))).toEqual([403, 'forbidden']);
    const { tab } = await supportTabOn(w.world, w.clinic);
    expect(refusal(await save(theirs, body, tab))).toEqual([403, 'support_read_only']);
    // Another clinic's owner finds no such schedule.
    const stranger = await w.world.clinic();
    expect(refusal(await save(theirs, body, stranger.owner.cookie))).toEqual([404, 'not_found']);
  });
});

describe('what a save refuses (criterion 14)', () => {
  it.each([
    ['daysAhead', 0],
    ['daysAhead', 61],
    ['noticeHours', -1],
    ['noticeHours', 49],
    ['maxPerShift', 0],
    ['deadlineHours', 73],
  ])('%s of %i', async (field, value) => {
    const rule = await ruleFor(w, doctor);
    const res = await save(rule, { ...command(rule.version), ...ruleBody(rule), [field]: value });
    expect(refusal(res)).toEqual([400, 'validation_failed']);
  });

  it('on without a type, a type the doctor does not offer, and a version behind', async () => {
    const rule = await ruleFor(w, doctor);
    const own = await createType(w.app, w.owner, { doctorIds: [other.membershipId] });
    const body = (typeIds: string[]) => ({ ...command(rule.version), ...ruleBody(rule), typeIds });
    expect(reasonOf(await save(rule, body([])))).toEqual([400, 'body.typeIds', 'no_type']);
    expect(reasonOf(await save(rule, body([own.id])))).toEqual([
      400,
      'body.typeIds',
      'not_offered',
    ]);
    const behind = { ...body([w.typeId]), expectVersion: rule.version + 3 };
    expect(refusal(await save(rule, behind))).toEqual([409, 'stale']);
  });

  it('the same command twice is one change, audited without a name', async () => {
    const rule = await ruleFor(w, doctor);
    const body = { ...command(rule.version), ...ruleBody(rule, { noticeHours: 0 }) };
    const first = await save(rule, body);
    expect(first.json()).toMatchObject({ on: true, version: rule.version + 1 });
    expect((await save(rule, body)).json()).toMatchObject({ version: rule.version + 1 });
    const rows = await db()
      .select()
      .from(auditEvent)
      .where(
        and(
          eq(auditEvent.targetId, rule.scheduleId),
          eq(auditEvent.event, 'booking.online_rules_changed'),
        ),
      );
    expect(rows.map((r) => r.data)).toEqual([
      { version: 1, on: true, fields: ['on', 'typeIds', 'noticeHours'] },
    ]);
  });
});

describe('what a stranger is offered (criteria 14, 15)', () => {
  it('the times of the type and the evening’s number, and a taken time without a word', async () => {
    const start = at(DAY, '10:00');
    const before = await free(w.typeId);
    expect(before.days[0]?.times).toContain(start);
    const base = { patientId, branchId: w.clinic.branchId, doctorId: doctor.membershipId };
    await booked(w.app, w.owner, { ...base, typeId: w.typeId, start });
    await booked(w.app, w.owner, {
      ...base,
      patientId: await chartId(w.world, w.clinic),
      typeId: w.typeId,
      queue: { date: DAY, shiftId: '17:00' },
    });
    const res = await freeOf(w.typeId);
    const after = PublicFreeTime.strict().parse(res.json());
    expect(after.days[0]?.times).not.toContain(start);
    expect(after.days[0]?.times).toHaveLength((before.days[0]?.times.length ?? 0) - 1);
    expect(after.days[0]?.queues).toMatchObject([{ nextNumber: 2, now: null, full: null }]);
    expect(after.nearest).toMatchObject({ kind: 'slot', startsAt: at(DAY, '09:00') });
    expect(res.body).not.toContain(patientId);
    // The clinic's page and the doctor's say the same nearest time.
    w.clock.advanceBy(15_000);
    expect((await doctorPage()).next).toEqual(after.nearest);
  });

  it('counts the notice and the days from now', async () => {
    await online(w, doctor, { noticeHours: 48, daysAhead: 2 });
    const answer = await free(w.typeId, DAY, 14);
    expect(answer.days.map((d) => d.date)).toHaveLength(3);
    expect(answer.days.flatMap((d) => d.times.slice(0, 1))).toEqual([
      expect.stringContaining('T') as string,
    ]);
    expect(answer.searchedUntil).toBe(answer.days.at(-1)?.date);
    // Numbers are not held back by it.
    expect(answer.days[0]?.queues).toHaveLength(1);
    expect(answer.needsApproval).toBe(false);
    await online(w, doctor, { approval: true });
    expect((await free(w.typeId)).needsApproval).toBe(true);
    await online(w, doctor, { noticeHours: 0, daysAhead: 30 });
    // Dates gone and dates past the rule give nothing, without an error.
    expect((await free(w.typeId, '2020-01-01', 1)).days.map((d) => d.date)).toEqual([DAY]);
    expect((await free(w.typeId, '2099-01-01', 1)).days).toEqual([]);
  });

  it('refuses a type not taken online, whoever knows its id', async () => {
    const second = await createType(w.app, w.owner);
    for (const id of [second.id, randomUUID()]) {
      expect(reasonOf(await freeOf(id))).toEqual([400, 'query.typeId', 'not_offered']);
    }
  });

  it('nobody books through these reads: there is no public write but the visit', async () => {
    const body = bookingBody({
      patientId,
      branchId: w.clinic.branchId,
      doctorId: doctor.membershipId,
      typeId: w.typeId,
    });
    expect((await post(w.app, '/appointments', body)).statusCode).toBe(401);
    expect((await post(w.app, `/public${doctorPath('/free-time')}`, body)).statusCode).toBe(404);
  });
});

describe('types, prices and what to bring (criteria 54, 56)', () => {
  const types = async () =>
    PublicTypeList.parse((await open(w, doctorPath('/types'))).json()).items;
  const bring = async (typeId: string, version: number, text: string | null, cookie = w.owner) =>
    put(w.app, `/booking/types/${typeId}/bring`, { ...command(version), bring: text }, cookie);

  it('shows the type’s own service price only while the doctor shows a price', async () => {
    const linked = await createType(w.app, w.owner, { name: 'مراجعة' });
    const service = await createService(w.app, w.owner, {
      price: '900000',
      appointmentTypeIds: [linked.id],
    });
    await online(w, doctor, { typeIds: [linked.id, w.typeId] });
    const fees = async () => Object.fromEntries((await types()).map((t) => [t.id, t.fee]));
    expect(await fees()).toEqual({
      [linked.id]: { kind: 'at_clinic' },
      [w.typeId]: { kind: 'at_clinic' },
    });
    const { version } = await pageOf(w, w.owner);
    const path = `/public-page/doctors/${doctor.membershipId}/fee`;
    const chosen = await put(w.app, path, { ...command(version), serviceId: service.id }, w.owner);
    expect(chosen.statusCode).toBe(200);
    expect(await fees()).toMatchObject({
      [linked.id]: { kind: 'service', amount: '900000', currency: 'SYP' },
      [w.typeId]: { kind: 'at_clinic' },
    });
    expect((await types()).find((t) => t.id === linked.id)).toMatchObject({ hint: 'follow_up' });
  });

  it('«ماذا تحضر معك»: written by the clinic, never a doctor, without a link or a number', async () => {
    expect(refusal(await bring(w.typeId, 0, 'الصور السابقة', doctor.cookie))).toEqual([
      403,
      'forbidden',
    ]);
    expect(reasonOf(await bring(w.typeId, 0, 'اتصل 0940 023 456'))).toEqual([
      400,
      'body.bring',
      'number',
    ]);
    const saved = await bring(w.typeId, 0, 'الصور السابقة', w.desk.cookie);
    expect(saved.json()).toMatchObject({ bring: 'الصور السابقة', version: 1 });
    expect(refusal(await bring(w.typeId, 0, 'غير ذلك'))).toEqual([409, 'stale']);
    expect((await types()).find((t) => t.id === w.typeId)?.bring).toBe('الصور السابقة');
  });
});

describe('two branches (criterion 31)', () => {
  it('asks for the branch before any time, and answers for the one chosen', async () => {
    const branchId = await addBranch(w.clinic.clinicId);
    const res = await put(
      w.app,
      `/scheduling/schedules/${doctor.membershipId}`,
      {
        branchId,
        stepMinutes: 15,
        overbookLimit: 0,
        effectiveUntil: null,
        expectedUpdatedAt: null,
        shifts: [{ weekday: 1, start: '14:00', end: '15:00', mode: 'slot', capacity: null }],
      },
      w.owner,
    );
    expect(res.statusCode).toBe(200);
    w.clock.advanceBy(60_000);
    const page = await doctorPage();
    expect(page).toMatchObject({ branch: null, next: null, days: [] });
    expect(page.branches.map((b) => b.branch.slug)).toEqual(['b-1', 'b-2']);
    expect(page.branches[1]?.next).toBeNull();
    expect(refusal(await open(w, doctorPath('/types')))).toEqual([400, 'branch_required']);
    const chosen = await doctorPage('?branch=b-1');
    expect(chosen).toMatchObject({ branch: { slug: 'b-1' }, branches: [] });
    expect(chosen.next).not.toBeNull();
    expect((await doctorPage('?branch=b-2')).doctor.online).toBe('off');
    expect(refusal(await open(w, doctorPath('?branch=b-9')))).toEqual([404, 'not_found']);
  });
});

describe('later in the day (criterion 15)', () => {
  it('the number is taken until the shift ends, and times gone are not offered', async () => {
    await moveTo(w, '12:55');
    const ask = `/free-time?typeId=${w.typeId}&from=${DAY}&days=1&branch=b-1`;
    const read = async () => PublicFreeTime.parse((await open(w, doctorPath(ask))).json());
    expect((await read()).days[0]?.times).toEqual([]);
    expect((await read()).nearest).toMatchObject({ kind: 'queue', nextNumber: 2, date: DAY });
    await moveTo(w, '17:05');
    expect((await read()).days[0]?.queues).toHaveLength(1);
    expect(NEXT_DAY > DAY).toBe(true);
  });
});
