// Spec A-07 criteria 13, 19, 29 (CLN-24, CLN-31, OD-228; slice A-07-07): only the visit's doctor signs,
// at the version they read, a visit with a chief complaint or a diagnosis; signing extracts the
// vitals, diagnoses and services and adds the active diagnoses to the problem list, once; every
// write after it is refused, route by route; what reception does to the invoice later does not
// change the signed visit; a merge carries it as it is.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { wallClockOf } from '../../src/modules/scheduling/index.ts';
import {
  type InvoiceWorld,
  invoiceWorld,
  openOf as openInvoiceOf,
  parsed,
  putOf,
  readOf,
} from '../billing/invoices-support.ts';
import { merged } from '../patients/merge-support.ts';
import { registered } from '../patients/support.ts';
import { ZONE } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import {
  addOf,
  changeOf,
  diagnosed,
  enableList,
  listed,
  problemOn,
  removeOf,
  typed,
} from './diagnoses-support.ts';
import { addServiceOf, removeServiceOf, serviced } from './extras-support.ts';
import { summary, summaryOf, timeline, timelineOf } from './history-support.ts';
import {
  conditionsKept,
  observationsKept,
  problemsKept,
  servicesKept,
  signedNow,
  signOf,
  unsignedSignals,
} from './signing-support.ts';
import {
  clinicalAudit,
  inRoom,
  noted,
  openOf,
  saveOf,
  section,
  visited,
  visitOf,
} from './support.ts';
import { correctOf, recorded, recordOf } from './vitals-support.ts';

let w: InvoiceWorld;

beforeAll(async () => {
  w = await invoiceWorld(2026_12_97);
  await enableList('diagnoses', '2026.1');
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const tenantId = () => w.day.clinic.clinicId;
const newChart = async () => (await registered(w.day.world, w.owner)).id;
const open = async (patientId: string, m = w.doctor) =>
  visited(
    await openOf(w.day, m.cookie, {
      patientId,
      visitTypeId: w.day.typeId,
      branchId: w.branchId,
    }),
  );
const read = async (id: string, cookie = w.doctor.cookie) =>
  visited(await visitOf(w.day, cookie, id));
const complain = async (id: string, m = w.doctor) =>
  noted(await saveOf(w.day, m.cookie, id, [section('chief_complaint', 'صداع')]));
const diagnose = async (id: string, body: Record<string, unknown>, m = w.doctor) =>
  diagnosed(await addOf(w.day, m.cookie, id, body));
const refusal = (res: Parameters<typeof errorOf>[0]) => [res.statusCode, errorOf(res).code];

describe('who signs, and what (criterion 19)', () => {
  it('refuses another doctor, the assistant and the owner, and a visit with nothing to sign', async () => {
    const { id, version, allowed } = await open(await newChart());
    expect(allowed).toContain('sign');
    expect((await read(id, w.otherDoctor.cookie)).allowed).not.toContain('sign');
    for (const cookie of [w.otherDoctor.cookie, w.assistant.cookie, w.owner]) {
      expect(refusal(await signOf(w.day, cookie, id, version))).toEqual([403, 'forbidden']);
    }
    // A plan is no reason for the visit, and blanks are no chief complaint.
    const sections = [section('plan', 'راحة'), section('chief_complaint', ' \n\u00a0')];
    noted(await saveOf(w.day, w.doctor.cookie, id, sections));
    const res = await signOf(w.day, w.doctor.cookie, id, (await read(id)).version);
    expect(refusal(res)).toEqual([400, 'validation_failed']);
    expect(errorOf(res).details).toMatchObject([{ path: 'body', reason: 'empty_visit' }]);
    expect((await signOf(w.day, w.doctor.cookie, randomUUID(), 1)).statusCode).toBe(404);
    expect((await read(id)).state).toBe('draft');
  });

  it('refuses a version older than the visit’s: the doctor signs what they read', async () => {
    const { id, version } = await open(await newChart());
    await complain(id);
    const res = await signOf(w.day, w.doctor.cookie, id, version);
    expect(refusal(res)).toEqual([409, 'stale']);
    expect((await read(id)).state).toBe('draft');
  });

  it('signs with a diagnosis alone, once, and says who and when', async () => {
    const patientId = await newChart();
    const { id, doctor } = await open(patientId);
    await diagnose(id, typed('زكام'));
    const { version } = await read(id);
    const told = await unsignedSignals(tenantId(), w.doctor.membershipId);
    const both = await Promise.all([
      signOf(w.day, w.doctor.cookie, id, version),
      signOf(w.day, w.doctor.cookie, id, version),
    ]);
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    const refused = both.find((r) => r.statusCode === 409);
    expect(refused && errorOf(refused).code).toBe('visit_signed');
    const body = await read(id);
    expect(body).toMatchObject({
      state: 'signed',
      signed: { at: w.day.clock.now().toISOString(), byName: doctor.name },
      addenda: [],
      version: version + 1,
      allowed: ['add_addendum', 'book_follow_up', 'attach'],
    });
    expect(await unsignedSignals(tenantId(), w.doctor.membershipId)).toBe(told + 1);
    const rows = (await clinicalAudit(tenantId(), 'clinical.visit_signed')).filter(
      (r) => r.targetId === id,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      actorId: w.doctor.userId,
      data: { patientId, version: version + 1, services: 0, observations: 0, conditions: 1 },
    });
  });
});

describe('what signing extracts (CLN-31)', () => {
  it('writes each vital and BMI, each diagnosis and each service as a record', async () => {
    const { visitId, patientId } = await inRoom(w.day, w.doctor, '09:00');
    const values = { systolic: '150', diastolic: '95', weight: '80.5', height: '175' };
    const first = recorded(
      await recordOf(w.day, w.assistant.cookie, { patientId, visitId, values }),
    );
    const again = { patientId, visitId, values: { temperature: '37.2' } };
    recorded(await recordOf(w.day, w.assistant.cookie, again));
    const stye = await diagnose(visitId, listed('H00.0', { laterality: 'left' }));
    const old = await diagnose(visitId, typed('ألم قديم', { certainty: 'provisional' }));
    const gone = { expectVersion: old.version, status: 'resolved' };
    diagnosed(await changeOf(w.day, w.doctor.cookie, visitId, old.id, gone));
    const service = { serviceId: w.services.implant, quantity: 2 };
    const line = serviced(await addServiceOf(w.day, w.doctor.cookie, visitId, service));
    const before = await read(visitId);
    const after = await signedNow(w.day, w.doctor.cookie, visitId);

    const observations = await observationsKept(visitId);
    expect(observations.map((o) => [o.observed, o.code, o.unit, o.value, o.mark]).sort()).toEqual(
      [
        ['systolic', '8480-6', 'mm[Hg]', '150.0', 'high'],
        ['diastolic', '8462-4', 'mm[Hg]', '95.0', 'high'],
        ['weight', '29463-7', 'kg', '80.5', null],
        ['height', '8302-2', 'cm', '175.0', null],
        ['bmi', '39156-5', 'kg/m2', '26.3', 'high'],
        ['temperature', '8310-5', 'Cel', '37.2', 'normal'],
      ].sort(),
    );
    const pressure = observations.find((o) => o.observed === 'systolic');
    expect(pressure).toMatchObject({ vitalSetId: first.set.id, definitionVersion: '2026.1' });

    const conditions = await conditionsKept(visitId);
    expect(conditions).toHaveLength(2);
    expect(conditions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          diagnosisId: stye.id,
          code: 'H00.0',
          listVersion: '2026.1',
          laterality: 'left',
          certainty: 'confirmed',
          status: 'active',
        }),
        expect.objectContaining({ diagnosisId: old.id, text: 'ألم قديم', status: 'resolved' }),
      ]),
    );

    expect((await servicesKept(visitId)).map((s) => [s.position, s.serviceId, s.quantity])).toEqual(
      [
        [0, w.services.visit, 1],
        [1, w.services.implant, 2],
      ],
    );
    expect(after.services).toEqual(before.services.map((s) => ({ ...s, removable: false })));
    expect(after.services[1]).toMatchObject({ invoiceLineId: line.invoiceLineId });
    // Who sees no prices sees none on a signed visit either.
    const seen = await read(visitId, w.assistant.cookie);
    expect(seen.services.map((s) => 'price' in s)).toEqual([false, false]);

    // Reception goes on changing the invoice; the signed visit stays as it was.
    const invoice = parsed(await readOf(w, line.invoiceId));
    const [type] = invoice.lines;
    parsed(
      await putOf(w, invoice, {
        lines: [{ id: type?.id, serviceId: w.services.visit, quantity: 3 }],
      }),
    );
    expect((await read(visitId)).services).toEqual(after.services);
  });
});

describe('the problem list (criterion 13)', () => {
  it('gains the active diagnoses, dated the visit’s day, and not the resolved', async () => {
    const patientId = await newChart();
    const { id, createdAt } = await open(patientId);
    await diagnose(id, listed('J45.9', { certainty: 'provisional' }));
    const old = await diagnose(id, typed('كسر قديم'));
    const gone = { expectVersion: old.version, status: 'resolved' };
    diagnosed(await changeOf(w.day, w.doctor.cookie, id, old.id, gone));
    await signedNow(w.day, w.doctor.cookie, id);
    const { problems } = summary(await summaryOf(w.day, w.doctor.cookie, patientId));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({
      diagnosis: { list: { code: 'J45.9' }, certainty: 'provisional' },
      // The branch's day, not always the one the timestamp begins with.
      since: wallClockOf(new Date(createdAt), ZONE).date,
      fromVisitId: id,
    });
    const [audit] = (await clinicalAudit(tenantId(), 'clinical.problem_added')).slice(-1);
    expect(audit).toMatchObject({
      targetId: problems[0]?.id,
      data: { patientId, visitId: id, version: 1 },
    });
  });

  it('does not repeat one it has: a provisional one is confirmed, another side is another', async () => {
    const patientId = await newChart();
    const first = await open(patientId);
    await diagnose(first.id, listed('H00.0', { laterality: 'left', certainty: 'provisional' }));
    await diagnose(first.id, typed('إرهاق'));
    await signedNow(w.day, w.doctor.cookie, first.id);
    const second = await open(patientId, w.otherDoctor);
    await diagnose(second.id, listed('H00.0', { laterality: 'left' }), w.otherDoctor);
    await diagnose(second.id, typed(' ارهاق '), w.otherDoctor);
    await signedNow(w.day, w.otherDoctor.cookie, second.id);
    const third = await open(patientId);
    await diagnose(third.id, listed('H00.0', { laterality: 'right' }));
    await signedNow(w.day, w.doctor.cookie, third.id);
    const problems = await problemsKept(patientId);
    expect(problems.map((p) => [p.code, p.laterality, p.certainty, p.version]).sort()).toEqual(
      [
        ['H00.0', 'left', 'confirmed', 2],
        [null, null, 'confirmed', 1],
        ['H00.0', 'right', 'confirmed', 1],
      ].sort(),
    );
    const rows = await clinicalAudit(tenantId(), 'clinical.problem_confirmed');
    expect(rows.at(-1)?.data).toEqual({ patientId, visitId: second.id, version: 2 });
  });

  it('adds one that was resolved again, and one diagnosis once from two signings at once', async () => {
    const patientId = await newChart();
    const [a, b] = [await open(patientId), await open(patientId, w.otherDoctor)];
    await problemOn({
      tenantId: tenantId(),
      patientId,
      fromVisitId: a.id,
      resolvedOn: '2026-12-02',
      resolvedBy: w.doctor.userId,
      resolvedAt: new Date('2026-12-02T09:00:00.000Z'),
    });
    await diagnose(a.id, listed('E11.9'));
    await diagnose(b.id, listed('E11.9'), w.otherDoctor);
    const versions = [(await read(a.id)).version, (await read(b.id)).version] as const;
    const both = await Promise.all([
      signOf(w.day, w.doctor.cookie, a.id, versions[0]),
      signOf(w.day, w.otherDoctor.cookie, b.id, versions[1]),
    ]);
    expect(both.map((r) => r.statusCode)).toEqual([200, 200]);
    const problems = await problemsKept(patientId);
    expect(problems.filter((p) => p.resolvedOn === null)).toHaveLength(1);
    expect(problems).toHaveLength(2);
  });
});

describe('after signing (CLN-25)', () => {
  it('refuses every write of the visit with 409 `visit_signed`', async () => {
    const { visitId, patientId } = await inRoom(w.day, w.doctor, '09:20');
    const { cookie } = w.doctor;
    const command = randomUUID();
    const note = [section('chief_complaint', 'سعال')];
    const saved = noted(await saveOf(w.day, cookie, visitId, note, command));
    const taken = { patientId, visitId, values: { pulse: '71' } };
    const set = recorded(await recordOf(w.day, w.assistant.cookie, taken)).set;
    const diagnosis = await diagnose(visitId, typed('زكام'));
    const service = { serviceId: w.services.cleaning };
    const line = serviced(await addServiceOf(w.day, cookie, visitId, service));
    const signed = await signedNow(w.day, cookie, visitId);

    const { id } = diagnosis;
    const writes = {
      note: await saveOf(w.day, cookie, visitId, [section('plan', 'راحة')]),
      vitals: await recordOf(w.day, w.assistant.cookie, taken),
      correction: await correctOf(w.day, w.assistant.cookie, set.id, {
        expectVersion: 1,
        values: { pulse: '72' },
      }),
      diagnosis: await addOf(w.day, cookie, visitId, typed('حساسية')),
      change: await changeOf(w.day, cookie, visitId, id, {
        expectVersion: 1,
        certainty: 'provisional',
      }),
      removal: await removeOf(w.day, cookie, visitId, diagnosis),
      service: await addServiceOf(w.day, cookie, visitId, service),
      unservice: await removeServiceOf(w.day, cookie, visitId, line.invoiceLineId),
      again: await signOf(w.day, cookie, visitId, signed.version),
    };
    for (const [name, res] of Object.entries(writes)) {
      expect(refusal(res), name).toEqual([409, 'visit_signed']);
    }
    expect(await read(visitId)).toEqual(signed);
    // A save sent before the signing whose answer was lost still answers what it saved.
    expect(noted(await saveOf(w.day, cookie, visitId, note, command)).sections).toEqual(
      saved.sections,
    );
  });

  it('keeps the visit as signed through a merge', async () => {
    const [keep, left] = [await newChart(), await newChart()];
    const { id } = await open(left);
    await diagnose(id, typed('زكام'));
    const signed = await signedNow(w.day, w.doctor.cookie, id);
    await merged(w.day.world, w.owner, keep, left);
    const body = await read(id);
    expect(body).toMatchObject({
      patient: { id: keep },
      state: 'signed',
      signed: signed.signed,
      sections: signed.sections,
      diagnoses: signed.diagnoses,
      version: signed.version + 1,
    });
    const { items } = timeline(await timelineOf(w.day, w.doctor.cookie, keep));
    expect(items[0]?.visit).toMatchObject({ visitId: id, state: 'signed', hasAddenda: false });
  });

  it('is not signed while an invoice is opened for it: its services are those of the signing', async () => {
    const { visitId, patientId, appointmentId } = await inRoom(w.day, w.doctor, '09:40');
    const signed = await signedNow(w.day, w.doctor.cookie, visitId);
    expect(signed.services).toEqual([]);
    parsed(await openInvoiceOf(w, { appointmentId, patientId }), 201);
    expect((await read(visitId)).services).toEqual([]);
  });
});
