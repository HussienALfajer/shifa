// Spec A-11b criteria 21, 24, 56 (slice A-11b-03; contract row `A11bAppSettings`): the owner's patient
// app settings, one version over another; the day the app begins for the clinic; the branches
// without a waiting-room screen. Before the platform names a day nothing appears by itself.
import { randomUUID } from 'node:crypto';
import { DRUGS_2026_1 } from '@shifa/clinical-templates';
import { PatientAppSettings } from '@shifa/contracts';
import { auditEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PatientApp } from '../../src/modules/clinical/patient-app.ts';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { pairedScreen, revokeOf } from '../queue/screen-support.ts';
import { type DayWorld, dayWorld, get, type Member } from '../queue/support.ts';
import { put } from '../scheduling/support.ts';
import { enableList } from './diagnoses-support.ts';
import { okBody } from './drugs-support.ts';
import {
  type Body,
  draftOf,
  issuedOf,
  line,
  PARACETAMOL,
  previewed,
  previewRaw,
  refused,
  visitFor,
} from './prescriptions-support.ts';
import { paperOf, released, releaseOf, setRaw } from './releases-support.ts';

let w: DayWorld;
let doctor: Member;

beforeAll(async () => {
  // As production until A-11b-04: no day yet.
  w = await dayWorld(2027_04_14, {
    clinicalContent: { ...PUBLISHED_CONTENT, drugs: [DRUGS_2026_1] },
  });
  doctor = await w.doctor();
  await enableList('drugs', '2026.1');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const PATH = '/settings/patient-app';
const KINDS = { prescription: true, sickLeave: true, medicalReport: true, referral: true };
const read = async (cookie = w.owner) =>
  PatientAppSettings.parse(okBody(await get(w.world.app, PATH, cookie)));
const save = (expectVersion: number, body: Body = {}, cookie = w.owner) =>
  put(
    w.world.app,
    PATH,
    {
      commandId: randomUUID(),
      kinds: KINDS,
      nearDefault: 3,
      selfCheckIn: false,
      expectVersion,
      ...body,
    },
    cookie,
  );
const saved = (res: Parameters<typeof okBody>[0]) => PatientAppSettings.parse(okBody(res));

describe('the settings', () => {
  it('start as the defaults, and are saved over the version read', async () => {
    const start = await read();
    expect(start).toMatchObject({
      kinds: KINDS,
      nearDefault: 3,
      selfCheckIn: false,
      appSince: null,
      version: 0,
    });
    const commandId = randomUUID();
    const change = {
      commandId,
      kinds: { ...KINDS, referral: false },
      nearDefault: 5,
      selfCheckIn: true,
    };
    const first = saved(await save(0, change));
    expect(first).toEqual({
      ...start,
      kinds: change.kinds,
      nearDefault: 5,
      selfCheckIn: true,
      version: 1,
    });
    expect(await read()).toEqual(first);
    // The same press again is no second save; a save over an old version is refused.
    expect(saved(await save(0, change))).toEqual(first);
    for (const version of [0, 7]) {
      expect(refused(await save(version))).toMatchObject({
        status: 409,
        code: 'stale',
        stale: { updatedAt: w.clock.now().toISOString() },
      });
    }
    expect(saved(await save(1)).version).toBe(2);
    const { tenantId, event, at, data } = auditEvent;
    const rows = await superuserDb(workerDatabaseName())
      .select({ data })
      .from(auditEvent)
      .where(and(eq(tenantId, w.clinic.clinicId), eq(event, 'clinic.patient_app_changed')))
      .orderBy(asc(at));
    const fields = ['referral', 'nearDefault', 'selfCheckIn'];
    expect(rows.map((r) => r.data)).toEqual([
      { version: 1, fields },
      { version: 2, fields },
    ]);
  });

  it('let one of two first saves through', async () => {
    const { owner } = await w.world.clinic();
    const answers = await Promise.all([save(0, {}, owner.cookie), save(0, {}, owner.cookie)]);
    expect(answers.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    // Another clinic's are its own.
    expect((await read(owner.cookie)).version).toBe(1);
  });

  it('take a distance offered and nothing else', async () => {
    for (const body of [{ nearDefault: 4 }, { nearDefault: 1 }, { more: true }]) {
      expect((await save(0, body)).statusCode).toBe(400);
    }
  });

  it('are the owner’s; a support session reads', async () => {
    for (const cookie of [doctor.cookie, w.desk.cookie]) {
      expect((await get(w.world.app, PATH, cookie)).statusCode).toBe(403);
      expect((await save(0, {}, cookie)).statusCode).toBe(403);
    }
    const { tab } = await supportTabOn(w.world, w.clinic);
    expect((await read(tab)).kinds).toEqual(KINDS);
    expect((await save(0, {}, tab)).statusCode).toBe(403);
  });

  it('name each branch until a screen is paired there', async () => {
    const waiting = async () => (await read()).branches.map((b) => b.id);
    expect(await waiting()).toEqual([w.clinic.branchId]);
    const { screen } = await pairedScreen(w, 'شاشة الانتظار', {
      showBy: 'doctor',
      memberIds: [doctor.membershipId],
    });
    expect(await waiting()).toEqual([]);
    expect((await revokeOf(w, screen.id)).statusCode).toBeLessThan(300);
    expect(await waiting()).toEqual([w.clinic.branchId]);
  });
});

describe('before the app begins', () => {
  it('nothing appears by itself, and a doctor may still show a paper', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const draft = await draftOf(w, doctor.cookie, visitId, [line(PARACETAMOL)]);
    expect(previewed(await previewRaw(w, doctor.cookie, draft.id)).appDefault).toBe(false);
    const { id, release } = await paperOf(w, doctor.cookie, (await visitFor(w, doctor)).visitId);
    expect(release).toMatchObject({ state: 'hidden', how: 'by_itself', version: 1 });
    expect(released(await setRaw(w, doctor.cookie, 'documents', id, true, 1)).state).toBe(
      'waiting_account',
    );
    // No first day, so no paper is from before it.
    const next = await visitFor(w, doctor, patientId);
    await issuedOf(w, doctor.cookie, visitId, [line(PARACETAMOL)]);
    expect((await releaseOf(w, doctor.cookie, next.visitId)).older).toEqual([]);
  });

  it('begins on the platform’s day, or on the clinic’s first when that is later', async () => {
    const clinicOn = (day: string) => ({
      select: () => ({
        from: () => Promise.resolve([{ createdAt: new Date(`${day}T22:30:00.000Z`) }]),
      }),
    });
    const since = (platform: string | null, day: string) =>
      new PatientApp(platform).appSince(
        clinicOn(day) as unknown as Parameters<PatientApp['appSince']>[0],
      );
    expect(await since(null, '2026-05-01')).toBeNull();
    expect(await since('2026-06-01', '2026-05-01')).toBe('2026-06-01');
    // Damascus is three hours ahead: the clinic began on the 11th there.
    expect(await since('2026-06-01', '2026-06-10')).toBe('2026-06-11');
  });
});
