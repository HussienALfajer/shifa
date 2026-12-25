// Spec A-11a criteria 7, 10, 13, 30, 31, 44, 61 (slice A-11a-02): the address (its shape, the
// platform's names, one another clinic has or had, chosen once), the platform's change of it with
// the old one leading to the new for a year, the fee that follows the price list, what the owner
// hides, the poster and the visits.
import { publicAddress, publicVisitDaily } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createService, updateService } from '../billing/services-support.ts';
import type { Member } from '../queue/support.ts';
import type { Clinic } from '../team/support.ts';
import {
  clinicPage,
  command,
  db,
  get,
  open,
  type PageWorld,
  pageOf,
  pageWorld,
  post,
  publishedClinic,
  publishOf,
  put,
  reasonOf,
  refusal,
  stopOf,
} from './support.ts';

const FIRST = 'halab-smile';
const SECOND = 'halab-dental';
const DAY = 86_400_000;
let w: PageWorld;
let doctor: Member;
let elsewhere: Clinic;

beforeAll(async () => {
  w = await pageWorld(2026_12_24_02);
  elsewhere = await w.world.clinic();
  doctor = await publishedClinic(w, ` ${FIRST.toUpperCase()} `);
}, 240_000);
afterAll(async () => {
  await w.app.app.close();
});

const check = (address: string, cookie: string) =>
  post(w.app, '/public-page/address/check', { address }, cookie);
const move = (body: Record<string, unknown>) =>
  put(w.app, `/platform/clinics/${w.clinic.clinicId}/public-address`, body, w.admin);
const addressNow = async () =>
  (await get(w.app, `/platform/clinics/${w.clinic.clinicId}/public-address`, w.admin)).json<
    Record<string, unknown>
  >();

describe('choosing the address (criterion 7)', () => {
  it('keeps it in small letters, and shows it to a stranger in any', async () => {
    expect((await clinicPage(w, FIRST)).address).toBe(FIRST);
    expect((await clinicPage(w, FIRST.toUpperCase())).address).toBe(FIRST);
  });

  it.each([
    ['ab', 'shape'],
    ['a'.repeat(31), 'shape'],
    ['-aleppo', 'shape'],
    ['عيادتي', 'shape'],
    ['two words', 'shape'],
    ['xn--abc', 'shape'],
    ['admin', 'reserved'],
    ['shi-fa', 'reserved'],
    ['shifa-aleppo', 'reserved'],
    [FIRST, 'taken'],
  ])('«%s» may not be chosen: %s', async (address, reason) => {
    const res = await check(address, elsewhere.owner.cookie);
    expect(res.json()).toMatchObject({ free: false, reason });
  });

  it('answers a free one, and the clinic’s own', async () => {
    expect((await check(' Azaz-Care ', elsewhere.owner.cookie)).json()).toEqual({
      address: 'azaz-care',
      free: true,
      reason: null,
    });
    expect((await check(FIRST, w.owner)).json()).toMatchObject({ free: true });
  });

  it('is chosen once', async () => {
    expect(refusal(await publishOf(w, w.owner, 'another-one'))).toEqual([409, 'address_fixed']);
    expect((await publishOf(w, w.owner, FIRST)).statusCode).toBe(200);
  });
});

describe('the platform changes it (criterion 44)', () => {
  it('needs a reason, a new address and the version read', async () => {
    const { version, site } = await addressNow();
    expect([version, site]).toEqual([1, 'http://localhost:5175']);
    expect((await move({ ...command(1), address: SECOND })).statusCode).toBe(400);
    const reason = 'طلب المالك اسمًا أقصر';
    expect(reasonOf(await move({ ...command(1), address: FIRST, reason }))).toEqual([
      400,
      'body.address',
      'nothing_changed',
    ]);
    expect(reasonOf(await move({ ...command(1), address: 'api', reason }))).toEqual([
      400,
      'body.address',
      'reserved',
    ]);
    expect(refusal(await move({ ...command(4), address: SECOND, reason }))).toEqual([409, 'stale']);
  });

  it('leads the old address to the new one, and keeps it from everybody else', async () => {
    const body = { ...command(1), address: SECOND, reason: 'طلب المالك اسمًا أقصر' };
    const res = await move(body);
    expect(res.json()).toMatchObject({ address: SECOND, version: 2 });
    expect((await move(body)).json()).toEqual(res.json());

    const old = await open(w, `/clinics/${FIRST}`);
    expect([old.statusCode, old.headers.location, old.body]).toEqual([301, SECOND, '']);
    expect(old.headers['cache-control']).toContain('no-store');
    // The reads under an old address serve the clinic itself, by its new address.
    expect((await open(w, `/clinics/${FIRST}/doctors/dr-1`)).json()).toMatchObject({
      address: SECOND,
    });
    expect((await check(FIRST, elsewhere.owner.cookie)).json()).toMatchObject({ reason: 'taken' });
    const page = await pageOf(w, w.owner);
    expect(page).toMatchObject({ address: SECOND, movedFrom: { address: FIRST } });
    // The reason is the platform's own: kept on the address, told to no clinic.
    expect(JSON.stringify(page)).not.toContain('أقصر');
    const [row] = await db().select().from(publicAddress).where(eq(publicAddress.address, FIRST));
    expect(row?.changeReason).toBe(body.reason);
  });

  it('gives an old one back, and one that ended leads nowhere', async () => {
    const reason = 'أعيد الاسم السابق';
    expect((await move({ ...command(2), address: FIRST, reason })).json()).toMatchObject({
      address: FIRST,
      version: 3,
    });
    expect((await open(w, `/clinics/${SECOND}`)).headers.location).toBe(FIRST);
    await db()
      .update(publicAddress)
      .set({ redirectsUntil: new Date(w.clock.now().getTime() - DAY) })
      .where(eq(publicAddress.address, SECOND));
    expect(refusal(await open(w, `/clinics/${SECOND}`))).toEqual([404, 'not_found']);
    // Never another clinic's, even then.
    expect((await check(SECOND, elsewhere.owner.cookie)).json()).toMatchObject({ reason: 'taken' });
  });
});

describe('the fee and what the owner hides (criteria 9, 10)', () => {
  const saveFee = async (serviceId: string | null) =>
    put(
      w.app,
      `/public-page/doctors/${doctor.membershipId}/fee`,
      { ...command((await pageOf(w, w.owner)).version), serviceId },
      w.owner,
    );
  const fee = async () => (await clinicPage(w, FIRST)).doctors?.[0]?.fee;

  it('follows the chosen service’s price in its own currency, then falls to the clinic', async () => {
    expect(await fee()).toEqual({ kind: 'at_clinic' });
    const service = await createService(w.app, w.owner, { currency: 'USD', price: '2500' });
    expect((await saveFee(service.id)).statusCode).toBe(200);
    expect(await fee()).toMatchObject({ kind: 'service', amount: '2500', currency: 'USD' });

    const dearer = await updateService(w.app, w.owner, service, { price: '2600' });
    w.clock.advanceBy(60_000);
    expect(await fee()).toMatchObject({ amount: '2600' });

    await updateService(w.app, w.owner, dearer, { active: false });
    w.clock.advanceBy(60_000);
    expect(await fee()).toEqual({ kind: 'at_clinic' });
    const [row] = (await pageOf(w, w.owner)).doctors;
    expect(row?.fee).toEqual({ serviceId: service.id, fell: true, shown: { kind: 'at_clinic' } });
    expect(reasonOf(await saveFee(service.id))).toEqual([400, 'body.serviceId', 'not_offered']);
    expect((await saveFee(null)).statusCode).toBe(200);
  });

  it('answers 404 for a member who is no doctor of the clinic', async () => {
    const { version } = await pageOf(w, w.owner);
    const res = await put(
      w.app,
      `/public-page/doctors/${w.desk.membershipId}/hidden`,
      { ...command(version), photo: true, text: true },
      w.owner,
    );
    expect(refusal(res)).toEqual([404, 'not_found']);
  });
});

describe('visits and the poster (criteria 13, 61)', () => {
  const visit = (agent: string | null, address = FIRST) =>
    w.app.app.inject({
      method: 'POST',
      url: `/public/clinics/${address}/visits`,
      headers: { 'user-agent': agent ?? '' },
    });

  it('counts people, not programs, and nothing of them', async () => {
    const phone = 'Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile';
    for (const agent of [phone, phone, 'WhatsApp/2.23', 'Googlebot/2.1', null]) {
      expect((await visit(agent)).statusCode).toBe(204);
    }
    expect((await visit(phone, 'nobody-here')).statusCode).toBe(404);
    expect((await get(w.app, '/public-page/figures', w.owner)).json()).toMatchObject({
      visits: 2,
      booked: 0,
      cancelledByPatient: 0,
    });
    const rows = await db().select().from(publicVisitDaily);
    expect(rows).toEqual([
      {
        id: expect.any(String) as string,
        tenantId: w.clinic.clinicId,
        day: expect.any(String) as string,
        visits: 2,
      },
    ]);
  });

  it('prints what the page shows, and nothing once stopped', async () => {
    const poster = await get(w.app, '/public-page/poster', w.owner);
    expect(poster.json()).toEqual({
      address: FIRST,
      site: 'http://localhost:5175',
      clinicName: expect.any(String) as string,
      phone: '+963940044111',
      doctors: [{ slug: 'dr-1', name: 'سامر الحلبي', specialty: 'dental' }],
    });
    expect((await stopOf(w, w.owner)).statusCode).toBe(200);
    expect(refusal(await get(w.app, '/public-page/poster', w.owner))).toEqual([
      409,
      'not_published',
    ]);
  });
});
