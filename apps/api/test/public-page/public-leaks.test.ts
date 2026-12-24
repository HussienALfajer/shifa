// Spec A-11a "Money, abuse and privacy", criterion 15 (slice A-11a-02): every public answer of a
// clinic at work (published with bookings, a queue in progress, a doctor stopped, one not listed,
// the page stopped, an old address and each refusal) has the contract's fields alone and holds no
// patient, no id of a member, person, branch, schedule, clinic or booking, no name the clinic typed
// for a member, no licence, and none of the platform's words. Also the headers, and the limits.
import {
  PrivacyText,
  PublicClinic,
  PublicDoctorPage,
  PublicFreeTime,
  PublicNextList,
  PublicTypeList,
} from '@shifa/contracts';
import { appointment } from '@shifa/db';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { booked, chartId } from '../appointments/support.ts';
import { DAY, type Member } from '../queue/support.ts';
import {
  agree,
  clinicPage,
  command,
  db,
  get,
  markVerified,
  online,
  open,
  type PageWorld,
  pageWorld,
  publishedClinic,
  put,
  rulesOf,
  stopOf,
} from './support.ts';

const FIRST = 'open-door';
const ADDRESS = 'quiet-door';
const STOP_WORDS = 'وثيقة لا تطابق صاحبها';
let w: PageWorld;
const answers: { path: string; schema: z.ZodObject | null; res: LightMyRequestResponse }[] = [];
const secrets = new Map<string, string>();

const read = async (path: string, schema: z.ZodObject | null) => {
  answers.push({ path, schema, res: await open(w, path) });
};

async function readAll(address: string, slugs: readonly string[]): Promise<void> {
  const at = `/clinics/${address}`;
  await read(at, PublicClinic);
  await read(`${at}/next`, PublicNextList);
  for (const slug of slugs) {
    await read(`${at}/doctors/${slug}`, PublicDoctorPage);
    await read(`${at}/doctors/${slug}/types`, PublicTypeList);
    await read(
      `${at}/doctors/${slug}/free-time?typeId=${w.typeId}&from=${DAY}&days=14`,
      PublicFreeTime,
    );
  }
}

beforeAll(async () => {
  w = await pageWorld(2026_12_24_05);
  const doctor = await publishedClinic(w, FIRST);
  const halted = await w.doctor();
  const unlisted = await w.doctor();
  await markVerified(w, halted, { name: 'هالة الموقوفة' });
  await agree(w, halted, w.clinic);
  for (const d of [doctor, halted]) await online(w, d, { noticeHours: 0 });
  const patients: string[] = [];
  for (const [i, d] of [doctor, doctor, unlisted].entries()) {
    const patientId = await chartId(w.world, w.clinic);
    patients.push(patientId);
    const card = await booked(w.app, w.owner, {
      patientId,
      branchId: w.clinic.branchId,
      doctorId: d.membershipId,
      typeId: w.typeId,
      queue: { date: DAY, shiftId: '17:00' },
    });
    secrets.set(`patient ${String(i)}`, card.patient.displayName);
  }
  patients.forEach((id, i) => secrets.set(`chart ${String(i)}`, id));
  for (const { id } of await db().select({ id: appointment.id }).from(appointment)) {
    secrets.set(`booking ${id}`, id);
  }
  for (const rule of await rulesOf(w)) {
    secrets.set(`schedule of ${rule.doctor.name}`, rule.scheduleId);
  }
  const people: [string, Member][] = [
    ['doctor', doctor],
    ['halted', halted],
    ['unlisted', unlisted],
  ];
  for (const [who, m] of people) {
    secrets.set(`member ${who}`, m.membershipId);
    secrets.set(`person ${who}`, m.userId);
  }
  secrets.set('clinic', w.clinic.clinicId);
  secrets.set('branch', w.clinic.branchId);
  secrets.set('name typed by the clinic', 'موظف تجريبي');
  secrets.set('licence', 'LIC-7');
  secrets.set('stop', STOP_WORDS);
  secrets.set('owner’s phone', w.clinic.ownerPhone);

  await readAll(FIRST, ['dr-1', 'dr-2']);
  await markVerified(w, halted, { name: 'هالة الموقوفة', standing: 'stopped' });
  w.clock.advanceBy(60_000);
  await readAll(FIRST, ['dr-1', 'dr-2', 'dr-3']);
  const moved = await put(
    w.app,
    `/platform/clinics/${w.clinic.clinicId}/public-address`,
    { ...command(1), address: ADDRESS, reason: STOP_WORDS },
    w.admin,
  );
  if (moved.statusCode !== 200) throw new Error(moved.body);
  await readAll(FIRST, ['dr-1']);
  await readAll(ADDRESS, ['dr-1']);
  await stopOf(w, w.owner);
  await readAll(ADDRESS, ['dr-1']);
  await read('/clinics/nobody-here', PublicClinic);
  await read('/clinics/%2e%2e', PublicClinic);
  await read(`/clinics/${ADDRESS}/doctors/DR-1`, PublicDoctorPage);
  await read('/privacy', PrivacyText);
}, 300_000);
afterAll(async () => {
  await w.app.app.close();
});

describe('the public site’s leak test', () => {
  it('read every kind of answer', () => {
    const codes = new Set(answers.map(({ res }) => res.statusCode));
    expect([...codes].sort()).toEqual([200, 301, 400, 404, 409]);
    const pages = answers.filter((a) => a.schema === PublicClinic && a.res.statusCode === 200);
    expect(new Set(pages.map((a) => PublicClinic.parse(a.res.json()).state))).toEqual(
      new Set(['published', 'stopped']),
    );
    expect(secrets.size).toBeGreaterThan(18);
  });

  it('has only the contract’s fields', () => {
    for (const { path, schema, res } of answers.filter((a) => a.res.statusCode === 200)) {
      if (!schema) continue;
      const body: unknown = res.json();
      // Fields the contract does not know are dropped by its schema at every depth.
      expect(schema.parse(body), path).toEqual(body);
    }
  });

  it('holds nothing of a person or of the clinic’s own', () => {
    for (const { path, res } of answers) {
      for (const [what, secret] of secrets) {
        expect(res.body.includes(secret), `${path} holds the ${what}`).toBe(false);
      }
    }
  });

  it('is never kept by a browser, sends no address on, and sets no cookie', () => {
    for (const { path, res } of answers) {
      expect(res.headers['cache-control'], path).toContain('no-store');
      expect(res.headers['referrer-policy'], path).toBe('no-referrer');
      expect(res.headers['set-cookie'], path).toBeUndefined();
    }
  });

  it('answers the same 404 for no clinic, a stopped page’s doctor and an odd address', () => {
    const missed = answers.filter((a) => a.res.statusCode === 404).map((a) => a.res.body);
    expect(missed.length).toBeGreaterThan(3);
    expect(new Set(missed).size).toBe(1);
  });

  it('writes no address or doctor’s name to the log', () => {
    for (const secret of [FIRST, ADDRESS, 'سامر الحلبي', STOP_WORDS]) {
      expect(w.app.logs.text().includes(secret)).toBe(false);
    }
  });
});

describe('the limits (criterion 25, abuse)', () => {
  it('slows a network down that guesses addresses, before its other reads', async () => {
    w.clock.advanceBy(60_000);
    let last: LightMyRequestResponse | null = null;
    for (let i = 0; i < 61; i += 1) last = await open(w, `/clinics/guess-${String(i)}`);
    expect(last?.statusCode).toBe(429);
    expect(Number(last?.headers['retry-after'])).toBeGreaterThan(0);
    // The clinic everybody knows still answers.
    expect((await clinicPage(w, ADDRESS)).state).toBe('stopped');
    expect((await get(w.app, '/public-page', w.owner)).statusCode).toBe(200);
  });
});
