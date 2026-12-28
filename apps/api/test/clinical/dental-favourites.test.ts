// Spec B-01a criteria 18, 22 (slice B-01-02): each dentist's favourites bar, for adults and for milk
// teeth: the usual ones until they choose, in their order, their own in each clinic.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { dentalPack, dentist, favourites, favouritesOf, favourOf } from './teeth-support.ts';

let w: DayWorld;
let doctor: Member;

beforeAll(async () => {
  w = await dayWorld(2027_01_04);
  doctor = await dentist(w);
  await dentalPack(w, true);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const CHOSEN = { adult: ['veneer', 'caries', 'bridge'], child: ['sealant'] };

describe('the favourites bar', () => {
  it('starts with the usual ones; a doctor’s own replace them, and are theirs alone', async () => {
    const other = await dentist(w);
    const usual = favourites(await favouritesOf(w, doctor.cookie));
    expect([usual.adult[0], usual.child.includes('implant')]).toEqual(['caries', false]);
    expect(favourites(await favourOf(w, doctor.cookie, CHOSEN))).toEqual(CHOSEN);
    expect(favourites(await favouritesOf(w, doctor.cookie))).toEqual(CHOSEN);
    const none = { adult: [], child: [] };
    expect(favourites(await favourOf(w, doctor.cookie, none))).toEqual(none);
    expect(favourites(await favouritesOf(w, doctor.cookie))).toEqual(none);
    expect(favourites(await favouritesOf(w, other.cookie))).toEqual(usual);
  });

  it('two savings at once: one of them stands whole', async () => {
    const second = { adult: ['crown'], child: ['caries'] };
    await Promise.all([CHOSEN, second].map((body) => favourOf(w, doctor.cookie, body)));
    expect([CHOSEN, second]).toContainEqual(favourites(await favouritesOf(w, doctor.cookie)));
  });

  it('refuses ten, one twice, an area, and an implant on a milk tooth', async () => {
    for (const wrong of [
      { ...CHOSEN, adult: ['scaling'] },
      { ...CHOSEN, adult: ['crown', 'crown'] },
      { ...CHOSEN, child: ['implant'] },
      { adult: ['caries'] },
      {
        ...CHOSEN,
        adult: [
          'caries',
          'fracture',
          'watch',
          'missing',
          'extracted',
          'filling',
          'crown',
          'veneer',
          'implant',
          'bridge',
        ],
      },
    ]) {
      expect((await favourOf(w, doctor.cookie, wrong)).statusCode).toBe(400);
    }
  });

  it('is of who writes notes, and saved only with `pack.dental`', async () => {
    const assistant = await w.member('assistant');
    for (const cookie of [assistant.cookie, w.desk.cookie, w.owner]) {
      expect((await favouritesOf(w, cookie)).statusCode).toBe(403);
      expect((await favourOf(w, cookie, CHOSEN)).statusCode).toBe(403);
    }
    await dentalPack(w, false);
    const res = await favourOf(w, doctor.cookie, CHOSEN);
    expect([res.statusCode, errorOf(res).code]).toEqual([403, 'feature_unavailable']);
    expect((await favouritesOf(w, doctor.cookie)).statusCode).toBe(200);
  });
});
