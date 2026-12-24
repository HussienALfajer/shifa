// Spec A-11a criteria 8, 42, 43, 46, 51 (slice A-11a-02): what publishing needs, then each of the
// conditions that keep a doctor on the page removed in turn, whoever removes it: the doctor is gone
// within a minute, their own page tells them which is missing, and back once it holds again. A
// condition removed through the page itself is gone at once; one removed elsewhere (the platform's
// stop, a role, a week, the entitlement, a suspension) by the copy's age alone.
import { membership, tenant } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Member } from '../queue/support.ts';
import { setWeek } from '../scheduling/schedule-support.ts';
import {
  agree,
  clinicPage,
  command,
  db,
  errorOf,
  get,
  markVerified,
  open,
  type PageWorld,
  pageOf,
  pageWorld,
  placed,
  profileOf,
  publishOf,
  put,
  refusal,
  shown,
  stopOf,
} from './support.ts';

const ADDRESS = 'nile-clinic';
let w: PageWorld;
let doctor: Member;
let other: Member;

beforeAll(async () => {
  w = await pageWorld(2026_12_24_01);
  doctor = await w.doctor();
  other = await w.doctor();
}, 240_000);
afterAll(async () => {
  await w.app.app.close();
});

const checks = async () =>
  Object.fromEntries((await pageOf(w, w.owner)).checks.map((c) => [c.key, c.ok]));
/** The conditions the doctor's own page says are missing, with their word. */
const missing = async (who: Member) => {
  const { clinics } = await profileOf(w.app, who.cookie);
  return (clinics[0]?.listing.checks ?? []).filter((c) => !c.ok).map((c) => [c.key, c.detail]);
};
const minuteLater = () => {
  w.clock.advanceBy(60_000);
};

describe('what publishing needs (criterion 42)', () => {
  it('says each missing part, and refuses with them', async () => {
    expect(await checks()).toEqual({
      doctor_ready: false,
      branch_address: false,
      public_phone: false,
      schedule: true,
    });
    const res = await publishOf(w, w.owner, ADDRESS);
    expect(refusal(res)).toEqual([409, 'not_ready']);
    expect(
      (errorOf(res) as unknown as { pageChecks: { key: string; ok: boolean }[] }).pageChecks,
    ).toHaveLength(4);
    expect(refusal(await open(w, `/clinics/${ADDRESS}`))).toEqual([404, 'not_found']);

    await placed(w, w.clinic);
    await markVerified(w, doctor);
    expect(await checks()).toMatchObject({ doctor_ready: false, branch_address: true });
    await agree(w, doctor, w.clinic);
    expect(Object.values(await checks())).toEqual([true, true, true, true]);
    expect((await publishOf(w, w.owner, ADDRESS)).statusCode).toBe(200);
    expect(await shown(w, ADDRESS)).toEqual(['dr-1']);
  });
});

describe('a condition that ends (criteria 8, 46)', () => {
  it('a doctor who is not verified, or did not agree, is on no page', async () => {
    expect(await missing(other)).toEqual([
      ['verified', 'not_sent'],
      ['agreed', null],
    ]);
    await markVerified(w, other, { name: 'ليلى الخطيب', specialty: 'general' });
    minuteLater();
    expect(await shown(w, ADDRESS)).toEqual(['dr-1']);
    await agree(w, other, w.clinic);
    expect((await shown(w, ADDRESS)).sort()).toEqual(['dr-1', 'dr-2']);
  });

  it('taking the agreement back shows at once', async () => {
    await agree(w, doctor, w.clinic, false);
    expect(await shown(w, ADDRESS)).toEqual(['dr-2']);
    expect(refusal(await open(w, `/clinics/${ADDRESS}/doctors/dr-1`))).toEqual([404, 'not_found']);
    expect(await missing(doctor)).toEqual([['agreed', null]]);
    // The number of the doctor's own link never changes.
    await agree(w, doctor, w.clinic);
    expect((await shown(w, ADDRESS)).sort()).toEqual(['dr-1', 'dr-2']);
  });

  it('the platform’s stop: off the list, and a kept link says it takes no booking', async () => {
    await markVerified(w, doctor, { standing: 'stopped' });
    minuteLater();
    expect(await shown(w, ADDRESS)).toEqual(['dr-2']);
    const kept = await open(w, `/clinics/${ADDRESS}/doctors/dr-1`);
    expect(kept.json()).toMatchObject({
      doctor: { online: 'halted', verified: false, photoUrl: null, text: null },
      others: [{ slug: 'dr-2' }],
    });
    expect(kept.body).not.toContain('stopped');
    expect(await missing(doctor)).toEqual([['verified', 'stopped']]);
    await markVerified(w, doctor);
    minuteLater();
    expect((await shown(w, ADDRESS)).sort()).toEqual(['dr-1', 'dr-2']);
  });

  it('a week without a shift', async () => {
    const at = `/scheduling/schedules/${doctor.membershipId}?branchId=${w.clinic.branchId}`;
    const before = (await get(w.app, at, w.owner)).json<{ updatedAt: string }>();
    await setWeek(w.app, w.owner, doctor.membershipId, {
      branchId: w.clinic.branchId,
      shifts: [],
      expectedUpdatedAt: before.updatedAt,
    });
    minuteLater();
    expect(await shown(w, ADDRESS)).toEqual(['dr-2']);
    expect(await missing(doctor)).toEqual([['has_week', null]]);
  });

  it('a member deactivated', async () => {
    const set = (status: 'active' | 'deactivated') =>
      db().update(membership).set({ status }).where(eq(membership.id, other.membershipId));
    await set('deactivated');
    minuteLater();
    expect(await shown(w, ADDRESS)).toEqual([]);
    await set('active');
    minuteLater();
    expect(await shown(w, ADDRESS)).toEqual(['dr-2']);
  });

  it('the entitlement turned off: the phone alone, and publishing is refused', async () => {
    const path = `/platform/clinics/${w.clinic.clinicId}/overrides/public.booking`;
    const off = { value: false, reason: 'إيقاف الصفحة العامة للتجربة' };
    expect((await put(w.app, path, off, w.admin)).statusCode).toBe(200);
    minuteLater();
    expect(await clinicPage(w, ADDRESS)).toEqual({
      state: 'stopped',
      address: ADDRESS,
      name: expect.any(String) as string,
      phone: '+963940044111',
    });
    expect(await missing(other)).toEqual([['entitled', null]]);
    expect(refusal(await publishOf(w, w.owner))).toEqual([403, 'feature_unavailable']);
    expect((await put(w.app, path, { ...off, value: true }, w.admin)).statusCode).toBe(200);
    minuteLater();
    expect(await shown(w, ADDRESS)).toEqual(['dr-2']);
  });

  it('a suspended clinic', async () => {
    const set = (status: 'active' | 'suspended') =>
      db().update(tenant).set({ status }).where(eq(tenant.id, w.clinic.clinicId));
    await set('suspended');
    minuteLater();
    expect((await clinicPage(w, ADDRESS)).state).toBe('stopped');
    await set('active');
    minuteLater();
    expect(await shown(w, ADDRESS)).toEqual(['dr-2']);
  });
});

describe('the owner’s stop (criterion 43)', () => {
  it('leaves the name and the phone, and the address stays', async () => {
    expect((await stopOf(w, w.owner)).statusCode).toBe(200);
    expect(Object.keys(await clinicPage(w, ADDRESS)).sort()).toEqual([
      'address',
      'name',
      'phone',
      'state',
    ]);
    for (const path of ['/next', '/doctors/dr-2', '/doctors/dr-2/types']) {
      expect(refusal(await open(w, `/clinics/${ADDRESS}${path}`)), path).toEqual([
        404,
        'not_found',
      ]);
    }
    expect(await missing(other)).toEqual([['clinic_published', 'stopped']]);
    expect(refusal(await stopOf(w, w.owner))).toEqual([409, 'not_published']);
    // Again, without an address: it has one.
    expect((await publishOf(w, w.owner)).statusCode).toBe(200);
    expect(await shown(w, ADDRESS)).toEqual(['dr-2']);
  });

  it('a command sent again answers the same, and one behind is stale', async () => {
    const { version } = await pageOf(w, w.owner);
    const body = command(version);
    const send = () =>
      w.app.app.inject({
        method: 'POST',
        url: '/public-page/stop',
        headers: { cookie: w.owner },
        payload: body,
      });
    expect((await send()).json()).toMatchObject({ state: 'stopped', version: version + 1 });
    expect((await send()).json()).toMatchObject({ state: 'stopped', version: version + 1 });
    const behind = await w.app.app.inject({
      method: 'POST',
      url: '/public-page/publish',
      headers: { cookie: w.owner },
      payload: command(version),
    });
    expect(refusal(behind)).toEqual([409, 'stale']);
  });
});
