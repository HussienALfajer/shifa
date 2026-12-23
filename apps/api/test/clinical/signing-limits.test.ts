// Spec A-07 criteria 19–21, 42 (slice A-07-07; the slice's reviews): services reception changed after
// the doctor read the visit are not signed unseen; a draft holding only a service, a booked
// follow-up or its own invoice is never deleted as empty; a doctor who may not view the chart
// neither signs nor writes an addendum; the list and «دوري»'s count drop a draft in a branch its
// doctor does not work in, which the owner's count keeps.
import { visit } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { chartId } from '../appointments/support.ts';
import {
  type InvoiceWorld,
  invoiceWorld,
  parsed,
  putOf,
  readOf,
} from '../billing/invoices-support.ts';
import { setMyPatientsOnly } from '../patients/reads-support.ts';
import { DAY, type Member } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { activeMember, addBranch } from '../team/support.ts';
import { addServiceOf, bookOf, followUpBody, removeServiceOf, serviced } from './extras-support.ts';
import {
  addendaKept,
  addendumOf,
  aged,
  byDoctor,
  byDoctorOf,
  deleteEmptyOf,
  mineCounts,
  servicesKept,
  signedNow,
  signOf,
  unsigned,
  unsignedOf,
} from './signing-support.ts';
import { noted, openOf, saveOf, section, visited, visitOf } from './support.ts';

let w: InvoiceWorld;
let elsewhere: string;
/** Doctors of one branch each: the visits' and another. */
let near: Member;
let far: Member;

beforeAll(async () => {
  w = await invoiceWorld(2026_12_96);
  elsewhere = await addBranch(w.day.clinic.clinicId, 'فرع بعيد');
  const doctorIn = (branchId: string) =>
    activeMember(w.day.world, w.day.clinic, [{ role: 'doctor', branchId }]);
  near = await doctorIn(w.day.clinic.branchId);
  far = await doctorIn(elsewhere);
  w.day.cookies.add(near.cookie);
  w.day.cookies.add(far.cookie);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const open = async () =>
  visited(
    await openOf(w.day, w.doctor.cookie, {
      patientId: await chartId(w.day.world, w.day.clinic),
      visitTypeId: w.day.typeId,
      branchId: w.day.clinic.branchId,
    }),
  );
const read = async (id: string) => visited(await visitOf(w.day, w.doctor.cookie, id));
const addImplant = async (id: string) =>
  serviced(await addServiceOf(w.day, w.doctor.cookie, id, { serviceId: w.services.implant }));

describe('services changed since they were read (criterion 19)', () => {
  it('are not signed unseen: 409 `stale`, then signed once read', async () => {
    const { id } = await open();
    noted(await saveOf(w.day, w.doctor.cookie, id, [section('chief_complaint', 'صداع')]));
    const line = await addImplant(id);
    const seen = await read(id);
    const invoice = parsed(await readOf(w, line.invoiceId));
    parsed(await putOf(w, invoice, { lines: [{ serviceId: w.services.cleaning, quantity: 7 }] }));
    const sign = ({ version, servicesVersion }: typeof seen) =>
      signOf(w.day, w.doctor.cookie, id, version, servicesVersion);
    const refused = await sign(seen);
    expect([refused.statusCode, errorOf(refused).code]).toEqual([409, 'stale']);
    expect(await servicesKept(id)).toEqual([]);
    const now = await read(id);
    // The visit's own version did not move: only the services' did.
    expect(now.version).toBe(seen.version);
    expect(now.servicesVersion).not.toBe(seen.servicesVersion);
    const signed = visited(await sign(now));
    expect(signed.services).toMatchObject([{ serviceId: w.services.cleaning, quantity: 7 }]);
    expect(signed.servicesVersion).toBe(now.servicesVersion);
  });
});

describe('a draft with nothing written (gap 14)', () => {
  const keptOf = async (id: string) => {
    expect((await read(id)).empty).toBe(false);
    const res = await deleteEmptyOf(w.day, w.doctor.cookie, [id]);
    expect([res.statusCode, errorOf(res).code]).toEqual([409, 'not_empty']);
    expect(res.json()).toMatchObject({ error: { visitIds: [id] } });
    const { empty, today } = unsigned(await unsignedOf(w.day, w.doctor.cookie));
    expect(empty.map((v) => v.visitId)).not.toContain(id);
    expect(today.map((v) => v.visitId)).toContain(id);
  };

  it('is kept when it holds a service, and while its own invoice does', async () => {
    const { id } = await open();
    const { invoiceLineId } = await addImplant(id);
    await keptOf(id);
    // The consultation the draft was opened with stays on it, and only this visit names it.
    const removed = await removeServiceOf(w.day, w.doctor.cookie, id, invoiceLineId);
    expect(removed.statusCode, removed.body).toBe(204);
    expect((await read(id)).services).toMatchObject([{ serviceId: w.services.visit }]);
    await keptOf(id);
  });

  it('is kept when a follow-up was booked from it', async () => {
    const { id, patient } = await open();
    const of = { doctorId: w.doctor.membershipId, patientId: patient.id, visitId: id };
    const body = followUpBody(w.day, of, addDays(DAY, 7), '09:00');
    const booked = await bookOf(w.day, w.doctor.cookie, body);
    expect(booked.statusCode, booked.body).toBe(201);
    await keptOf(id);
  });
});

describe('a doctor who may not view the chart (criteria 19, 20)', () => {
  it('neither signs its draft nor writes an addendum: 404', async () => {
    const draft = await open();
    const signed = await signedNow(w.day, w.doctor.cookie, (await open()).id);
    const statuses = async (cookie: string) => [
      (await signOf(w.day, cookie, draft.id, draft.version)).statusCode,
      (await addendumOf(w.day, cookie, signed.id)).statusCode,
    ];
    expect(await statuses(far.cookie)).toEqual([404, 404]);
    await setMyPatientsOnly(w.day.world, w.day.clinic, true);
    const limited = await statuses(near.cookie);
    await setMyPatientsOnly(w.day.world, w.day.clinic, false);
    expect(limited).toEqual([404, 404]);
    expect(await addendaKept(signed.id)).toEqual([]);
    expect((await read(draft.id)).state).toBe('draft');
  });
});

describe('a draft in a branch its doctor does not work in (criteria 21, 42)', () => {
  it('leaves the doctor’s list and count together, never the owner’s', async () => {
    const { id } = await open();
    noted(await saveOf(w.day, w.doctor.cookie, id, [section('plan', 'راحة')]));
    await aged(id, 30);
    const db = superuserDb(workerDatabaseName());
    await db.update(visit).set({ doctorMemberId: near.membershipId }).where(eq(visit.id, id));
    const seen = async () => {
      const { overdue } = unsigned(await unsignedOf(w.day, near.cookie));
      const [count] = await mineCounts(w.day, near.cookie);
      const { doctors } = byDoctor(await byDoctorOf(w.day, w.owner));
      const owner = doctors.find((d) => d.memberId === near.membershipId)?.count;
      return [overdue.map((v) => v.visitId), count, owner];
    };
    expect(await seen()).toEqual([[id], 1, 1]);
    await db.update(visit).set({ branchId: elsewhere }).where(eq(visit.id, id));
    expect(await seen()).toEqual([[], 0, 1]);
    expect((await visitOf(w.day, near.cookie, id)).statusCode).toBe(404);
  });
});
