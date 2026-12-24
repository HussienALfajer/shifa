// Spec A-08 criteria 17, 45 (slice A-08-05, part 2; contract rows «قوالبي وباقاتي»): a doctor keeps
// bundles from scratch or from their own visit, shares them, copies another's; nobody else changes
// them, and a shared one stays usable once its owner left.
import { randomUUID } from 'node:crypto';
import { DRUGS_2026_1 } from '@shifa/clinical-templates';
import { BUNDLE_RULES } from '@shifa/contracts';
import { planBundle } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { freeName } from '../../src/modules/clinical/bundles.service.ts';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { memberWith } from '../appointments/support.ts';
import { DAY, type DayWorld, dayWorld, get, type Member, post } from '../queue/support.ts';
import {
  addBundle,
  applied,
  applyBundle,
  bundle,
  bundlesOf,
  changeBundle,
  coded,
  copyBundle,
  J02,
  namesOf,
  partsWith,
  previewBundle,
  removeBundle,
  undoBundle,
  written,
} from './bundles-support.ts';
import { addOf as diagnose, enableList, listed, typed } from './diagnoses-support.ts';
import { bookOf, followUpBody } from './extras-support.ts';
import {
  AMOXICILLIN,
  cancelRaw,
  draftOf,
  freeLine,
  issuedOf,
  line,
  PARACETAMOL,
  refused,
  visitFor,
} from './prescriptions-support.ts';
import { noted, saveOf, section, signDirectly } from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;

beforeAll(async () => {
  w = await dayWorld(2027_04_06, {
    clinicalContent: { ...PUBLISHED_CONTENT, drugs: [DRUGS_2026_1] },
  });
  doctor = await w.doctor();
  other = await w.doctor();
  await enableList('diagnoses', '2026.1');
  await enableList('drugs', '2026.1');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const PARTS = partsWith({
  diagnoses: [coded(J02), written('إرهاق عام')],
  lines: [line(PARACETAMOL), freeLine('غرغرة')],
  advice: 'راحة وسوائل دافئة',
  followUp: '1w',
});
const kept = async (name: string, body = {}, m = doctor) =>
  bundle(await addBundle(w, m.cookie, name, { parts: PARTS, ...body }));

describe('keeping one', () => {
  it('from scratch, with its drugs and diagnoses named, once for one command', async () => {
    const commandId = randomUUID();
    const made = await kept('التهاب بلعوم', { commandId });
    expect(made).toMatchObject({
      own: true,
      shared: false,
      owner: { active: true },
      parts: {
        diagnoses: [{ kind: 'list', list: { code: J02 } }, { text: 'إرهاق عام' }],
        lines: [{ drug: { id: PARACETAMOL } }, { drug: null, freeText: { name: 'غرغرة' } }],
        advice: 'راحة وسوائل دافئة',
        followUp: '1w',
      },
      useCount: 0,
      lastUsedAt: null,
      version: 1,
      allowed: ['edit_bundle', 'share_bundle'],
    });
    expect((await kept('التهاب بلعوم', { commandId })).id).toBe(made.id);
    expect(
      refused(await addBundle(w, doctor.cookie, 'غيره', { commandId, parts: PARTS })).code,
    ).toBe('command_id_taken');
    expect(await namesOf(w, doctor.cookie)).toEqual(['التهاب بلعوم']);
    expect(await namesOf(w, other.cookie)).toEqual([]);
  });

  it('not without a part, under a name one has, nor with what clinics never had', async () => {
    const add = (name: string, parts: Record<string, unknown>) =>
      addBundle(w, doctor.cookie, name, { parts: partsWith(parts) });
    await kept('سعال');
    const again = refused(await addBundle(w, doctor.cookie, ' سُعال ', { parts: PARTS }));
    expect([again.code, again.existingName]).toEqual(['name_taken', 'سعال']);
    expect(refused(await add('فارغة', {})).reason).toBe('empty_bundle');
    const drug = refused(await add('دواء', { lines: [line('no-such-drug')] }));
    expect([drug.reason, drug.details?.[0]?.path]).toEqual([
      'unknown_drug',
      'body.parts.lines.0.drug',
    ]);
    const unknown = refused(await add('تشخيص', { diagnoses: [coded('Z99.9')] }));
    expect([unknown.reason, unknown.details?.[0]?.path]).toEqual([
      'unknown_diagnosis',
      'body.parts.diagnoses.0.code',
    ]);
    const sided = await add('جهة', { diagnoses: [coded(J02, { laterality: 'left' })] });
    expect(refused(sided).reason).toBe('not_lateral');
    const long = Array.from({ length: 16 }, () => freeLine('سطر'));
    expect(refused(await add('طويلة', { lines: long })).reason).toBe('too_many_lines');
    const both = { parts: PARTS, fromVisitId: randomUUID() };
    expect((await addBundle(w, doctor.cookie, 'كلاهما', both)).statusCode).toBe(400);
    expect((await addBundle(w, doctor.cookie, 'لا شيء')).statusCode).toBe(400);
  });

  it('a hundred at most', async () => {
    const full = await w.doctor();
    const at = w.clock.now();
    const owned = {
      createdAt: at,
      updatedAt: at,
      tenantId: w.clinic.clinicId,
      memberId: full.membershipId,
      shared: false,
      diagnoses: [],
      lines: [],
      advice: 'راحة',
      followUp: null,
    };
    const db = superuserDb(workerDatabaseName());
    await db.insert(planBundle).values(
      Array.from({ length: 100 }, (_, i) => {
        const name = `باقة ${String(i)}`;
        return { ...owned, name, matchKey: name };
      }),
    );
    const { id } = await kept('للنسخ', { shared: true });
    for (const res of [
      await addBundle(w, full.cookie, 'أخرى', { parts: PARTS }),
      await copyBundle(w, full.cookie, id),
    ]) {
      expect(refused(res)).toMatchObject({
        code: 'limit_reached',
        limitReached: { key: 'plan_bundles', limit: 100, used: 100 },
      });
    }
  });
});

describe('from one’s own visit', () => {
  const from = (name: string, visitId: string, m = doctor) =>
    addBundle(w, m.cookie, name, { fromVisitId: visitId });

  it('takes its diagnoses, its last prescription and its follow-up, never the note', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    noted(await saveOf(w, doctor.cookie, visitId, [section('plan', 'خطة لا تُنقل')]));
    await diagnose(w, doctor.cookie, visitId, listed(J02));
    await diagnose(w, doctor.cookie, visitId, typed('إرهاق'));
    await draftOf(w, doctor.cookie, visitId, [line(PARACETAMOL)], { advice: 'بعد الطعام' });
    const wrong = await issuedOf(w, doctor.cookie, visitId, [line(AMOXICILLIN)]);
    expect((await cancelRaw(w, doctor.cookie, wrong.id)).statusCode).toBe(200);
    const doctorId = doctor.membershipId;
    const where = { doctorId, patientId, visitId };
    const body = followUpBody(w, where, addDays(DAY, 7), '09:00');
    const booked = await bookOf(w, doctor.cookie, body);
    expect(booked.statusCode, booked.body).toBe(201);
    // A signed visit gives its bundle too.
    await signDirectly(visitId);
    const made = bundle(await from('من الزيارة', visitId));
    expect(made.parts.diagnoses.map((d) => d.list?.code ?? d.text)).toEqual([J02, 'إرهاق']);
    expect(made.parts.lines.map((l) => l.drug?.id)).toEqual([PARACETAMOL]);
    expect([made.parts.advice, made.parts.followUp]).toEqual(['بعد الطعام', '1w']);
    expect(JSON.stringify(made)).not.toContain('خطة');
  });

  it('refuses an empty visit and another doctor’s', async () => {
    const { visitId } = await visitFor(w, doctor);
    noted(await saveOf(w, doctor.cookie, visitId, [section('plan', 'خطة')]));
    expect(refused(await from('فارغة من زيارة', visitId)).reason).toBe('empty_bundle');
    expect((await from('ليست لي', visitId, other)).statusCode).toBe(403);
    expect((await from('مجهولة', randomUUID())).statusCode).toBe(404);
  });
});

describe('sharing (criterion 45)', () => {
  it('the clinic’s other doctors see, use and copy it; only its owner changes it', async () => {
    const mine = await kept('نزلة موسمية', { shared: true });
    const secret = await kept('خاصة بي');
    const [seen] = (await bundlesOf(w, other.cookie, 'shared')).items.filter(
      (b) => b.id === mine.id,
    );
    expect(seen).toMatchObject({ own: false, allowed: [], parts: mine.parts });
    expect(await namesOf(w, doctor.cookie, 'shared')).toEqual([]);
    const change = { expectVersion: 1, name: 'اسم آخر', shared: false, parts: PARTS };
    expect((await changeBundle(w, other.cookie, mine.id, change)).statusCode).toBe(403);
    expect((await removeBundle(w, other.cookie, mine.id, 1)).statusCode).toBe(403);
    expect((await changeBundle(w, other.cookie, secret.id, change)).statusCode).toBe(404);
    expect((await removeBundle(w, other.cookie, secret.id, 1)).statusCode).toBe(404);
    expect((await copyBundle(w, other.cookie, secret.id)).statusCode).toBe(404);

    const commandId = randomUUID();
    const first = bundle(await copyBundle(w, other.cookie, mine.id, commandId));
    expect(first).toMatchObject({ name: 'نزلة موسمية', own: true, shared: false, version: 1 });
    expect(first.id).not.toBe(mine.id);
    expect(bundle(await copyBundle(w, other.cookie, mine.id, commandId)).id).toBe(first.id);
    expect(bundle(await copyBundle(w, other.cookie, mine.id)).name).toBe('نزلة موسمية (2)');
    // One's own is copied too, and a copy outlives what it was copied from.
    expect(bundle(await copyBundle(w, doctor.cookie, secret.id)).name).toBe('خاصة بي (2)');
    expect((await removeBundle(w, doctor.cookie, mine.id, 1)).statusCode).toBe(204);
    expect(await namesOf(w, other.cookie)).toContain('نزلة موسمية');
    const shared = await namesOf(w, other.cookie, 'shared');
    expect(shared).not.toContain('نزلة موسمية');
  });

  it('it is changed over its version, and unshared it is out of the others’ reach', async () => {
    const mine = await kept('تُحجب', { shared: true });
    const { visitId } = await visitFor(w, other);
    expect((await previewBundle(w, other.cookie, visitId, mine.id)).statusCode).toBe(200);
    const parts = partsWith({ advice: 'راحة' });
    const change = { expectVersion: 1, name: 'تُحجب', shared: false, parts };
    const next = bundle(await changeBundle(w, doctor.cookie, mine.id, change));
    expect([next.version, next.shared, next.parts.lines]).toEqual([2, false, []]);
    const stale = refused(await changeBundle(w, doctor.cookie, mine.id, change));
    expect([stale.code, stale.stale?.updatedByName]).toEqual(['stale', mine.owner.name]);
    expect(refused(await removeBundle(w, doctor.cookie, mine.id, 1)).code).toBe('stale');
    expect((await previewBundle(w, other.cookie, visitId, mine.id)).statusCode).toBe(404);
    const another = await kept('اسم محجوز');
    const taken = { ...change, expectVersion: 2, name: another.name };
    expect(refused(await changeBundle(w, doctor.cookie, mine.id, taken)).code).toBe('name_taken');
  });

  it('stays usable once its owner left, with their name', async () => {
    const leaving = await w.doctor();
    const { id, owner } = await kept('باقة المغادر', { shared: true }, leaving);
    const url = `/team/members/${leaving.membershipId}/deactivate`;
    expect((await post(w.world.app, url, {}, w.owner)).statusCode).toBeLessThan(300);
    const { items } = await bundlesOf(w, other.cookie, 'shared');
    const left = items.find((b) => b.id === id);
    expect(left?.owner).toEqual({ name: owner.name, active: false });
    expect(bundle(await copyBundle(w, other.cookie, id)).own).toBe(true);
    const { visitId } = await visitFor(w, other);
    expect((await previewBundle(w, other.cookie, visitId, id)).statusCode).toBe(200);
  });

  it('never with another clinic', async () => {
    const { id } = await kept('عيادتنا فقط', { shared: true });
    const { visitId } = await visitFor(w, doctor);
    const { applicationId } = await applied(w, doctor.cookie, visitId, id);
    const { cookie } = await memberWith(w.world, await w.world.clinic(), 'doctor', []);
    const body = { bundleId: id, bundleVersion: 1, expectVersion: 1, parts: ['advice'] };
    for (const res of [
      await previewBundle(w, cookie, visitId, id),
      await applyBundle(w, cookie, visitId, body),
      await undoBundle(w, cookie, visitId, applicationId),
      await copyBundle(w, cookie, id),
      await removeBundle(w, cookie, id, 1),
      await changeBundle(w, cookie, id, {
        expectVersion: 1,
        name: 'س',
        shared: true,
        parts: PARTS,
      }),
    ]) {
      expect(res.statusCode, res.body).toBe(404);
    }
    expect((await bundlesOf(w, cookie, 'shared')).items).toEqual([]);
  });
});

it('half of a surrogate pair is refused as text, not met by the database', async () => {
  const broken = await addBundle(w, doctor.cookie, 'سعال \ud83d', { parts: PARTS });
  expect(refused(broken).code).toBe('validation_failed');
  const parts = partsWith({ lines: [freeLine('غرغرة \ud83d')] });
  expect(refused(await addBundle(w, doctor.cookie, 'سعال', { parts })).code).toBe(
    'validation_failed',
  );
});

it('its lists are opened so often a minute by one member', async () => {
  const { cookie } = await w.doctor();
  const list = () => get(w.world.app, '/clinical/bundles?scope=mine', cookie);
  const opened = await Promise.all(Array.from({ length: BUNDLE_RULES.listsPerMinute }, list));
  expect(opened.every((r) => r.statusCode === 200)).toBe(true);
  expect((await list()).statusCode).toBe(429);
  expect((await bundlesOf(w, doctor.cookie, 'mine')).limit).toBeGreaterThan(0);
});

it('a copy’s name gains the first free number, within the longest name', () => {
  expect(freeName('سعال', [])).toBe('سعال');
  expect(freeName('سعال', ['سعال', 'سعال (2)', 'زكام'])).toBe('سعال (3)');
  const long = 'س'.repeat(80);
  expect(freeName(long, [long])).toBe(`${'س'.repeat(76)} (2)`);
});
