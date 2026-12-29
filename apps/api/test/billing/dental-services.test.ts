// Spec B-02a criteria 1–3 (slice B-02-02): Shifa's ready treatments, taken into the price list with a
// price or without one, all or none; many prices at once; the dental details of a service; and one
// that waits for its price, which is nowhere but in the owner's list.
import { randomUUID } from 'node:crypto';
import {
  BranchServiceList,
  PlanTreatments,
  ReadyTreatments,
  type Service,
  ServiceDetail,
} from '@shifa/contracts';
import { READY } from '@shifa/dental-plans';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { okBody } from '../clinical/drugs-support.ts';
import { dentalPack, dentist } from '../clinical/teeth-support.ts';
import { figures, pickRaw, refusal, rowsOf, setBilling } from '../dental-plans/support.ts';
import { put } from '../entitlements/support.ts';
import { type DayWorld, dayWorld, get, type Member } from '../queue/support.ts';
import { tenantAuditRows } from '../team/support.ts';
import { createService, updateService } from './services-support.ts';

let w: DayWorld;
let doctor: Member;
beforeAll(async () => {
  w = await dayWorld(2030_01_08);
  doctor = await dentist(w);
  await dentalPack(w, true);
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const pick = (readyKey: string, price: string | null = null, currency = 'SYP') => ({
  ...{ readyKey, price, currency },
});
const readyRaw = (cookie: string) => get(w.world.app, '/billing/services/dental-ready', cookie);
const ready = async () => ReadyTreatments.parse(okBody(await readyRaw(w.owner))).items;
const taken = async () => (await ready()).filter((t) => t.taken).map((t) => t.key);
const pricesRaw = (rows: readonly object[], commandId = randomUUID(), cookie = w.owner) =>
  put(w.world.app, '/billing/services/prices', { commandId, rows }, cookie);
const row = (s: Service, price: string, currency: string = s.currency) => ({
  ...{ id: s.id, expectVersion: s.version, price, currency },
});
const inBranch = async () =>
  BranchServiceList.parse(
    okBody(await get(w.world.app, `/billing/services?branchId=${w.clinic.branchId}`, w.owner)),
  ).items.map((s) => s.id);
const forPlans = async () =>
  PlanTreatments.parse(
    okBody(
      await get(
        w.world.app,
        `/clinical/dental-services?branchId=${w.clinic.branchId}`,
        doctor.cookie,
      ),
    ),
  ).items;
const detail = async (id: string) =>
  ServiceDetail.parse(okBody(await get(w.world.app, `/billing/services/${id}`, w.owner)));
const first = (rows: readonly Service[]) => {
  const [one] = rows;
  if (!one) throw new Error('no service');
  return one;
};

describe('Shifa’s ready list (criterion 2)', () => {
  it('is the owner’s to read, whole, without a price, and says what the clinic has', async () => {
    const all = await ready();
    expect(all.map((t) => t.key)).toEqual(READY.map((t) => t.key));
    expect(all.every((t) => !t.taken)).toBe(true);
    expect(JSON.stringify(all)).not.toContain('price');
    for (const cookie of [doctor.cookie, w.desk.cookie]) {
      expect(refusal(await readyRaw(cookie))).toEqual([403, 'forbidden']);
    }
  });

  it('is taken with a price or without one; the same command takes it once', async () => {
    const commandId = randomUUID();
    const picks = [pick('filling_two', '100000'), pick('crown_zirconia', null, 'USD')];
    const [filling, crown] = rowsOf(await pickRaw(w, picks, commandId));
    expect(filling).toMatchObject({
      ...{ price: { currency: 'SYP', minor: '100000' }, active: true, version: 0 },
      dental: { readyKey: 'filling_two', per: 'tooth', teeth: ['front', 'premolar', 'molar'] },
    });
    expect(crown).toMatchObject({ price: null, currency: 'USD', dental: { lab: true } });
    expect(rowsOf(await pickRaw(w, picks, commandId)).map((r) => r.id)).toEqual([
      ...[filling?.id, crown?.id],
    ]);
    expect(await taken()).toEqual(['filling_two', 'crown_zirconia']);
    const audit = (await tenantAuditRows(w.clinic.clinicId)).filter(
      (r) => r.targetId === crown?.id,
    );
    expect(audit.map((r) => [r.event, r.data])).toEqual([
      ['billing.service_created', { currency: 'USD', readyKey: 'crown_zirconia', priced: false }],
    ]);
  });

  it('takes all or none: one there already, a name in use, a key the list does not have', async () => {
    const before = await taken();
    const twice = await pickRaw(w, [pick('scaling'), pick('filling_two')]);
    expect(refusal(twice)).toEqual([409, 'name_taken']);
    expect(figures(twice)['readyKey']).toBe('filling_two');
    const sealant = READY.find((t) => t.key === 'sealant');
    const own = await createService(w.world.app, w.owner, { name: sealant?.name });
    const named = await pickRaw(w, [pick('scaling'), pick('sealant')]);
    expect(figures(named)).toMatchObject({ readyKey: 'sealant', serviceId: own.id });
    expect((await pickRaw(w, [pick('scaling'), pick('no_such')])).statusCode).toBe(400);
    expect(await taken()).toEqual(before);
  });
});

describe('one that waits for its price (criterion 2)', () => {
  it('is in no branch’s list and in no plan until it is priced', async () => {
    const [waits] = rowsOf(await pickRaw(w, [pick('root_molar')]));
    if (!waits) throw new Error('not taken');
    expect(await inBranch()).not.toContain(waits.id);
    expect((await forPlans()).map((t) => t.serviceId)).not.toContain(waits.id);
    const [priced] = rowsOf(await pricesRaw([row(waits, '300000')]));
    expect(priced).toMatchObject({ version: 1, price: { minor: '300000' } });
    expect(await inBranch()).toContain(waits.id);
    expect((await forPlans()).find((t) => t.serviceId === waits.id)).toMatchObject({
      ...{ price: { currency: 'SYP', minor: '300000' }, priceSource: 'clinic' },
    });
  });
});

describe('many prices at once (criterion 2)', () => {
  it('all or none: one saved since names itself and saves nothing', async () => {
    const [a, b] = rowsOf(
      await pickRaw(w, [pick('scaling', '50000'), pick('extraction', '80000')]),
    );
    if (!a || !b) throw new Error('not taken');
    const newer = first(rowsOf(await pricesRaw([row(a, '55000')])));
    const res = await pricesRaw([row(b, '85000'), row(a, '60000')]);
    expect(refusal(res)).toEqual([409, 'stale']);
    expect(figures(res)['serviceIds']).toEqual([a.id]);
    expect((await detail(b.id)).price?.minor).toBe('80000');
    const gone = { ...row(b, '85000'), id: randomUUID() };
    expect((await pricesRaw([row(b, '85000'), gone])).statusCode).toBe(404);
    const commandId = randomUUID();
    const rows = [row(b, '85000'), row(newer, '60000')];
    const saved = rowsOf(await pricesRaw(rows, commandId));
    expect(saved.map((s) => [s.id, s.price?.minor])).toEqual([
      [b.id, '85000'],
      [a.id, '60000'],
    ]);
    expect(rowsOf(await pricesRaw(rows, commandId))).toEqual(saved);
    expect((await detail(a.id)).history.map((h) => h.kind)).toEqual(['price', 'price', 'created']);
    expect(refusal(await pricesRaw(rows, randomUUID(), w.desk.cookie))).toEqual([
      ...[403, 'forbidden'],
    ]);
  });
});

describe('the dental details of a service (criterion 1)', () => {
  const details = {
    ...{ fits: [{ item: 'crown', details: ['zirconia'] }], teeth: [], per: 'unit', minutes: 60 },
    ...{ lab: true, consentKind: null, nameEn: null, plain: 'تاج أبيض' },
  };

  /** Of the clinic's own: made as any service, then said what it treats. */
  async function treatment() {
    const made = await createService(w.world.app, w.owner);
    const { name, currency } = made;
    const body = { name, currency, price: '150000', dental: details };
    return updateService(w.world.app, w.owner, made, body);
  }

  it('the clinic writes its own, and a price is saved without them', async () => {
    const own = await treatment();
    expect(own.dental).toEqual({ readyKey: null, ...details });
    const { name, currency } = own;
    const next = await updateService(w.world.app, w.owner, own, { name, currency, price: '7000' });
    expect(next.dental).toEqual(own.dental);
    expect((await forPlans()).find((t) => t.serviceId === own.id)?.price?.minor).toBe('7000');
    const loose = { ...details, fits: [], per: 'tooth' };
    const res = await put(
      w.world.app,
      `/billing/services/${own.id}`,
      { ...{ name, currency }, expectVersion: next.version, price: '7000', dental: loose },
      w.owner,
    );
    expect(refusal(res)).toEqual([400, 'validation_failed', 'per_without_chart']);
  });

  it('without the pack the list is not read nor taken from, and prices are still saved', async () => {
    const own = await treatment();
    await dentalPack(w, false);
    try {
      expect(refusal(await readyRaw(w.owner))).toEqual([403, 'feature_unavailable']);
      expect(refusal(await pickRaw(w, [pick('whitening_home')]))).toEqual([
        ...[403, 'feature_unavailable'],
      ]);
      const body = { name: own.name, currency: own.currency, price: '9000' };
      const url = `/billing/services/${own.id}`;
      const changed = { ...body, expectVersion: own.version, dental: { ...details, minutes: 30 } };
      expect(refusal(await put(w.world.app, url, changed, w.owner))).toEqual([
        ...[403, 'feature_unavailable'],
      ]);
      const same = await updateService(w.world.app, w.owner, own, { ...body, dental: details });
      expect(same).toMatchObject({ price: { minor: '9000' }, dental: own.dental });
      expect(rowsOf(await pricesRaw([row(same, '9500')]))).toHaveLength(1);
    } finally {
      await dentalPack(w, true);
    }
  });
});

describe('how long an offer stands by default (criterion 12)', () => {
  it('is 30 days until the owner says another number of days, within a year', async () => {
    const settings = async () =>
      okBody(await get(w.world.app, '/billing/settings', w.owner)) as { offerDays: number };
    expect((await settings()).offerDays).toBe(30);
    expect((await setBilling(w, { offerDays: 14 })).statusCode).toBe(200);
    expect((await settings()).offerDays).toBe(14);
    for (const offerDays of [0, 366, 1.5]) {
      expect((await setBilling(w, { offerDays })).statusCode).toBe(400);
    }
  });
});
