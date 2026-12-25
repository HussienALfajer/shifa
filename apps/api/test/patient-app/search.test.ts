// Spec A-11b criteria 2, 13, 60 (slice A-11b-04; PAT-14, PAT-18, PAT-19): the listed doctors by name, place
// and specialty, never what a page does not show; the doctors an account keeps, also once their page is
// gone; and an app too old for the server.
import { randomUUID } from 'node:crypto';
import { AppConfig, DoctorSearchResult, FavouriteList, PublicPlaces } from '@shifa/contracts';
import { publishedDoctor, tenant } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DoctorIndex } from '../../src/modules/public-page/doctor-index.ts';
import { type OnlineWorld, onlineWorld } from '../online-booking/support.ts';
import {
  agree,
  clinicPage,
  markVerified,
  patch,
  post,
  publishOf,
  stopOf,
} from '../public-page/support.ts';
import { type App, type AppWorld, db, ok, said, withApps } from './support.ts';

let w: OnlineWorld & AppWorld;
beforeAll(async () => {
  w = withApps(
    await onlineWorld(2028_01_08, {}, { patientApp: { oldest: '1.2.0', latest: '1.3.0' } }),
  );
  const second = await w.doctor();
  await markVerified(w, second, { name: 'أحمد الشامي', specialty: 'orthopedics' });
  await agree(w, second, w.clinic);
}, 180_000);
afterAll(async () => {
  await w.app.app.close();
});

const searchRaw = (body: Record<string, unknown>) =>
  w.browser().call('POST', '/public/doctors/search', body);
const search = async (body: Record<string, unknown>) =>
  DoctorSearchResult.parse(ok(await searchRaw(body)));
const namesOf = async (body: Record<string, unknown>) =>
  (await search(body)).doctors.map((d) => d.name);
const index = () => w.app.app.get(DoctorIndex);

describe('the search (criteria 13, 60)', () => {
  it('finds by a name as people write it, by its clinic, and by specialty', async () => {
    expect(await namesOf({ text: 'سامر' })).toEqual(['سامر الحلبي']);
    // Without the hamza, with a title, and a part of the family name.
    expect(await namesOf({ text: 'د. احمد' })).toEqual(['أحمد الشامي']);
    expect(await namesOf({ text: 'الشام' })).toEqual(['أحمد الشامي']);
    expect(await namesOf({ text: 'سامر الشامي' })).toEqual([]);
    expect(await namesOf({ specialty: 'orthopedics' })).toEqual(['أحمد الشامي']);
    expect(await namesOf({ specialty: 'general' })).toEqual([]);
    const all = await search({});
    expect([all.total, all.doctors.length, all.nextCursor, all.clinics]).toEqual([2, 2, null, []]);
    const { name } = await clinicPage(w, w.address);
    const byClinic = await search({ text: name });
    expect(byClinic.clinics).toMatchObject([{ address: w.address, name }]);
    const open = await searchRaw({ text: 'سامر' });
    for (const secret of [w.dentist.membershipId, w.dentist.userId, w.clinic.clinicId]) {
      expect(open.body).not.toContain(secret);
    }
  });

  it('narrows to a city and an area that have somebody', async () => {
    const made = async (name: string) =>
      ok(await post(w.app, '/platform/cities', { name }, w.admin)) as { id: string };
    const [city, other] = [await made('منبج'), await made('الباب')];
    ok(await patch(w.app, `/branches/${w.clinic.branchId}`, { cityId: city.id }, w.owner));
    await index().refresh(w.clinic.clinicId);
    const places = PublicPlaces.parse(ok(await w.browser().call('GET', '/public/places')));
    expect(places.cities.map((c) => c.id)).toEqual([city.id]);
    expect(places.specialties).toEqual(['dental', 'orthopedics']);
    expect(await namesOf({ city: city.id })).toHaveLength(2);
    expect(await namesOf({ city: other.id })).toEqual([]);
  });

  it('keeps its order from page to page, and refuses a cursor it did not write', async () => {
    const [row] = await db()
      .select()
      .from(publishedDoctor)
      .where(eq(publishedDoctor.memberId, w.dentist.membershipId));
    if (!row) throw new Error('not indexed');
    const more = Array.from({ length: 25 }, () => {
      const { id: _id, ...rest } = row;
      return { ...rest, memberId: randomUUID(), specialty: 'general' as const };
    });
    await db().insert(publishedDoctor).values(more);
    try {
      const first = await search({ specialty: 'general' });
      expect([first.total, first.doctors.length]).toEqual([25, 20]);
      const second = await search({ cursor: first.nextCursor });
      expect([second.total, second.doctors.length, second.nextCursor]).toEqual([25, 5, null]);
      for (const cursor of ['AAAA', 'x', `${first.nextCursor ?? ''}A`]) {
        expect((await searchRaw({ cursor })).statusCode).toBe(400);
      }
    } finally {
      await db().delete(publishedDoctor).where(eq(publishedDoctor.specialty, 'general'));
    }
  });
});

describe('the doctors kept (criterion 60)', () => {
  const listed = async (app: App) =>
    FavouriteList.parse(await app.call('GET', '/patient/favourites')).items;

  it('are kept once each, and stay by name when their page is gone', async () => {
    const [app, other] = [await w.phoneApp(), await w.phoneApp()];
    const url = `/patient/favourites/${w.address}/${w.slug}`;
    for (let i = 0; i < 2; i += 1) {
      const { items } = FavouriteList.parse(await app.call('PUT', url));
      expect(items.map((f) => [f.doctorName, f.doctor?.name])).toEqual([
        ['سامر الحلبي', 'سامر الحلبي'],
      ]);
    }
    expect(await listed(other)).toEqual([]);
    const nobody = `/patient/favourites/${w.address}/dr-999`;
    expect((await app.raw('PUT', nobody)).statusCode).toBe(404);

    ok(await stopOf(w, w.owner));
    expect(await namesOf({})).toEqual([]);
    expect(await listed(app)).toMatchObject([
      { slug: w.slug, address: w.address, doctorName: 'سامر الحلبي', doctor: null },
    ]);
    expect((await other.raw('PUT', url)).statusCode).toBe(404);
    // It is still theirs to drop.
    expect(FavouriteList.parse(await app.call('DELETE', url)).items).toEqual([]);
    ok(await publishOf(w, w.owner));
    expect(await namesOf({ text: 'سامر' })).toEqual(['سامر الحلبي']);
  });

  it('a clinic that is stopped by the platform is in no search', async () => {
    const set = (status: 'active' | 'suspended') =>
      db().update(tenant).set({ status }).where(eq(tenant.id, w.clinic.clinicId));
    // Looked at again by the timer's own run, within five minutes.
    const fiveMinutesOn = async () => {
      w.clock.advanceBy(5 * 60_000);
      await index().run();
    };
    await set('suspended');
    await fiveMinutesOn();
    expect(await namesOf({})).toEqual([]);
    await set('active');
    await fiveMinutesOn();
    expect(await namesOf({})).toHaveLength(2);
  });
});

describe('an app too old (criterion 2)', () => {
  it('is told so on every route of the account, and reads what to do', async () => {
    const app = await w.phoneApp();
    const read = (version: string, url: string) =>
      w.app.app.inject({
        method: 'GET',
        url,
        headers: {
          authorization: `Patient ${app.browser.token ?? ''}`,
          'x-shifa-app': `android/${version}`,
        },
      });
    expect(said(await read('1.1.9', '/patient/session'))).toEqual([426, 'app_too_old']);
    expect((await read('1.2.0', '/patient/session')).statusCode).toBe(200);
    const asked = '/public/app-config?platform=android&version=1.1.9';
    const config = AppConfig.parse(ok(await read('1.1.9', asked)));
    expect(config).toMatchObject({ oldest: '1.2.0', latest: '1.3.0' });
  });
});
