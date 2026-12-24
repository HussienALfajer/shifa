// Spec A-11a criteria 4, 11, 50, 55 (slice A-11a-02): a branch's address, landmark and pin as patients
// read them. They join the platform's queue at the first publishing and at each change after it,
// show at once meanwhile, and go back to the owner with a note that touches no page.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  clinicPage,
  command,
  get,
  type PageWorld,
  pageWorld,
  patch,
  placed,
  post,
  publishedClinic,
  reasonOf,
  refusal,
} from '../public-page/support.ts';
import { openBranchLimit } from '../scheduling/support.ts';
import { ok, queueOf } from './support.ts';

const ADDRESS = 'place-check';
let w: PageWorld;

beforeAll(async () => {
  w = await pageWorld(2026_12_24_09);
  await placed(w, w.clinic, { address: 'عنوان قبل النشر' });
  expect((await queueOf(w.app, w.admin, 'places')).items).toEqual([]);
  await publishedClinic(w, ADDRESS);
}, 240_000);
afterAll(async () => {
  await w.app.app.close();
});

interface Place {
  state: string;
  before: unknown;
  after: unknown;
  version: number;
  note: string | null;
}
const place = async () =>
  ok(await get(w.app, `/platform/places/${w.clinic.branchId}`, w.admin)) as Place;
const check = async (body: Record<string, unknown>, version?: number) =>
  post(
    w.app,
    `/platform/places/${w.clinic.branchId}/check`,
    { ...command(version ?? (await place()).version), ...body },
    w.admin,
  );
const card = async () =>
  (
    ok(await get(w.app, '/branches', w.owner)) as {
      active: { id: string; placeCheck: unknown }[];
    }
  ).active.find((b) => b.id === w.clinic.branchId)?.placeCheck;

describe('a branch’s place (criterion 50)', () => {
  it('waits from the first publishing, in the queue and the owner’s card', async () => {
    const { items, counts } = await queueOf(w.app, w.admin, 'places');
    expect(items).toMatchObject([{ id: w.clinic.branchId, kind: 'place', state: 'waiting' }]);
    expect(counts.places).toBe(1);
    expect(await place()).toMatchObject({
      before: null,
      after: { address: 'شارع النيل، بناء 4', landmark: null, pin: null },
    });
    expect(await card()).toEqual({ state: 'waiting', note: null });
    expect((await check({ ok: true })).json()).toMatchObject({ state: 'checked' });
    expect(refusal(await check({ ok: true }))).toEqual([409, 'already_decided']);
  });

  it('a change shows to patients at once and waits again beside what was right', async () => {
    const landmark = 'مقابل الحديقة العامة';
    const pin = { lat: 36.2021, lng: 37.1343 };
    await placed(w, w.clinic, { landmark, pin });
    w.clock.advanceBy(60_000);
    expect((await clinicPage(w, ADDRESS)).branches).toMatchObject([{ landmark, pin }]);
    expect(await place()).toMatchObject({
      state: 'waiting',
      before: { landmark: null, pin: null },
      after: { landmark, pin },
    });
    // The phone is no place: nothing waits for it.
    const { version } = await place();
    await placed(w, w.clinic, { publicPhone: '+963940044333' });
    expect((await place()).version).toBe(version);
  });

  it('goes back with a note the owner reads, and the page stays as it is', async () => {
    const shown = (await clinicPage(w, ADDRESS)).branches;
    expect(reasonOf(await check({ ok: false }))).toEqual([400, 'body.note', 'reason_required']);
    const { version } = await place();
    const note = 'الدبوس في حي آخر';
    expect((await check({ ok: false, note }, version)).json()).toMatchObject({ state: 'returned' });
    expect(await card()).toEqual({ state: 'returned', note });
    expect((await clinicPage(w, ADDRESS)).branches).toEqual(shown);
    // Changed since it was read: the answer is for what is there now.
    await placed(w, w.clinic, { pin: { lat: 36.21, lng: 37.15 } });
    expect(refusal(await check({ ok: true }, version))).toEqual([409, 'stale']);
  });

  it('a branch added later, or back from the archive, waits too', async () => {
    const waiting = async () =>
      (await queueOf(w.app, w.admin, 'places')).items.map((item) => item.id);
    const add = async (body: Record<string, unknown>) =>
      (await post(w.app, '/branches', body, w.owner)).json<{ id: string }>().id;
    await openBranchLimit({ app: w.app, admin: { cookie: w.admin } }, w.clinic.clinicId);
    const bare = await add({ name: 'فرع بلا عنوان' });
    const added = await add({ name: 'فرع جديد', address: 'شارع فيصل' });
    expect(await waiting()).toContain(added);
    expect(await waiting()).not.toContain(bare);

    expect(
      (await post(w.app, `/platform/places/${added}/check`, { ...command(1), ok: true }, w.admin))
        .statusCode,
    ).toBe(200);
    for (const act of ['archive', 'restore']) {
      expect((await post(w.app, `/branches/${added}/${act}`, {}, w.owner)).statusCode).toBe(200);
    }
    expect(await waiting()).toContain(added);
  });

  it('refuses a landmark with a link or a number', async () => {
    const save = (landmark: string) =>
      patch(w.app, `/branches/${w.clinic.branchId}`, { landmark }, w.owner);
    expect(reasonOf(await save('قرب مركز example.com'))).toEqual([400, 'body.landmark', 'link']);
    expect(reasonOf(await save('اتصل 0940023456'))).toEqual([400, 'body.landmark', 'number']);
  });
});
