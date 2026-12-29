// Spec B-02a criteria 3–8 (slice B-02-02): a plan made from the planned records of the chart, its
// draft saved whole, one record in one plan, the choices of one place, and a discount above the
// clinic's limit.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dentalAudit } from '../clinical/teeth-support.ts';
import {
  figures,
  item,
  made,
  makeRaw,
  mouthWith,
  newChart,
  type PlanWorld,
  planned,
  planOf,
  planRow,
  plansOf,
  planWorld,
  refusal,
  saved,
  saveRaw,
  savingItems,
  setBilling,
  setPrice,
  states,
  stopRaw,
  takeOverRaw,
} from './support.ts';

let w: PlanWorld;
beforeAll(async () => {
  w = await planWorld(2030_01_01);
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const fresh = (key: keyof PlanWorld['service'], extra: object = {}) => ({
  ...{ id: randomUUID(), serviceId: w.service[key], recordIds: [] as string[], phase: 0 },
  ...{ discount: null, choice: null },
  ...extra,
});

describe('a plan from the chart (criteria 3–5)', () => {
  it('offers the treatments that fit each planned record, and makes a draft of them', async () => {
    const root = planned('root_canal', 36);
    const pull = planned('extracted', 48);
    const patientId = await mouthWith(w, [root, pull]);
    const before = await plansOf(w, w.dentist.cookie, patientId);
    expect(before).toMatchObject({ plans: [], held: [], mayWrite: true });
    expect(before.free.map((f) => [f.item, f.teeth, f.serviceIds])).toEqual([
      ['root_canal', [36], [w.service.root_molar]],
      ['extracted', [48], [w.service.extraction]],
    ]);
    const plan = await made(w, w.dentist.cookie, patientId, [
      [root.recordId, 'root_molar'],
      [pull.recordId, 'extraction'],
    ]);
    expect(plan).toMatchObject({
      ...{ version: 1, state: 'draft', offer: null, draftOf: null, answers: [] },
      dentist: { id: w.dentist.membershipId, active: true },
      totals: [{ currency: 'SYP', net: { currency: 'SYP', minor: '380000' } }],
      allowed: ['write', 'offer', 'stop'],
    });
    expect(plan.items.map((i) => [i.teeth, i.state, i.net?.minor])).toEqual([
      [[36], 'draft', '300000'],
      [[48], 'draft', '80000'],
    ]);
    const after = await plansOf(w, w.dentist.cookie, patientId);
    expect(after.free).toEqual([]);
    expect(after.held.map((h) => [h.recordId, h.planId])).toEqual([
      [root.recordId, plan.id],
      [pull.recordId, plan.id],
    ]);
    const [row] = (await dentalAudit(w.clinic.clinicId, 'dental.plan_created')).filter(
      (r) => r.targetId === plan.id,
    );
    expect(row?.data).toEqual({ patientId, branchId: w.clinic.branchId, treatments: 2 });
  });

  it('a record that is not planned, of another chart or that the treatment does not fit', async () => {
    const root = planned('root_canal', 36);
    const patientId = await mouthWith(w, [root]);
    const cases = [
      [randomUUID(), 'root_molar'],
      [root.recordId, 'extraction'],
    ] as const;
    for (const [id, key] of cases) {
      const res = await makeRaw(w, w.dentist.cookie, patientId, [[id, key]]);
      expect(refusal(res)).toEqual([409, 'record_changed']);
      expect(figures(res)['recordIds']).toEqual([id]);
    }
    const twice = [
      [root.recordId, 'root_molar'],
      [root.recordId, 'root_molar'],
    ] as const;
    expect((await makeRaw(w, w.dentist.cookie, patientId, twice)).statusCode).toBe(400);
    const elsewhere = await newChart(w);
    const res = await makeRaw(w, w.dentist.cookie, elsewhere, [[root.recordId, 'root_molar']]);
    expect(refusal(res)).toEqual([409, 'record_changed']);
    expect((await plansOf(w, w.dentist.cookie, patientId)).plans).toEqual([]);
  });

  it('two dentists at the same moment: one plan has the record, the other is told whose', async () => {
    const root = planned('root_canal', 46);
    const patientId = await mouthWith(w, [root]);
    const [a, b] = await Promise.all(
      [w.dentist, w.other].map((d) =>
        makeRaw(w, d.cookie, patientId, [[root.recordId, 'root_molar']]),
      ),
    );
    if (!a || !b) throw new Error('two answers');
    expect([a.statusCode, b.statusCode].toSorted()).toEqual([201, 409]);
    const { plans } = await plansOf(w, w.dentist.cookie, patientId);
    expect(plans).toHaveLength(1);
    const lost = a.statusCode === 409 ? a : b;
    expect(figures(lost)).toMatchObject({
      code: 'record_held',
      held: [{ recordId: root.recordId, planId: plans[0]?.id, planName: 'خطة العلاج' }],
    });
  });

  it('the same command answers the plan it made; another body under it is refused', async () => {
    const patientId = await newChart(w);
    const commandId = randomUUID();
    const plan = await made(w, w.dentist.cookie, patientId, [], { commandId });
    expect((await made(w, w.dentist.cookie, patientId, [], { commandId })).id).toBe(plan.id);
    const other = await makeRaw(w, w.dentist.cookie, patientId, [], { commandId, name: 'أخرى' });
    expect(refusal(other)).toEqual([409, 'command_id_taken']);
    expect((await plansOf(w, w.dentist.cookie, patientId)).plans).toHaveLength(1);
  });
});

describe('the draft saved whole (criteria 6–8)', () => {
  it('phases, a treatment with nothing on the chart, and a total for each currency', async () => {
    const crown = planned('crown', 16, 0, { detail: 'zirconia' });
    const patientId = await mouthWith(w, [crown]);
    const plan = await made(w, w.dentist.cookie, patientId, [[crown.recordId, 'crown_zirconia']]);
    const clean = fresh('scaling', { discount: { kind: 'amount', value: '5000' } });
    const next = await saved(w, w.dentist.cookie, plan, {
      name: 'تاج وتنظيف',
      phases: [
        { name: null, was: null },
        { name: 'بعد شهر', was: null },
      ],
      items: [clean, { ...savingItems(plan)[0], phase: 1 }],
      totalDiscounts: [{ currency: 'USD', kind: 'percent', value: '10' }],
    });
    expect(next).toMatchObject({ name: 'تاج وتنظيف', version: 2, discountReasonCode: null });
    expect(next.items.map((i) => [i.id, i.phase, i.part?.minor, i.net?.minor])).toEqual([
      [clean.id, 0, '0', '45000'],
      [item(plan).id, 1, '1500', '13500'],
    ]);
    expect(next.totals?.map((t) => [t.currency, t.before.minor, t.net.minor])).toEqual([
      ['SYP', '50000', '45000'],
      ['USD', '15000', '13500'],
    ]);
    // Drafts are at today's prices.
    expect((await setPrice(w, 'scaling', '60000')).statusCode).toBe(200);
    const now = (await plansOf(w, w.dentist.cookie, patientId)).plans[0];
    expect(now?.items[0]?.net?.minor).toBe('55000');
    expect((await setPrice(w, 'scaling', '50000')).statusCode).toBe(200);
  });

  it('refuses what an earlier version was read with, another dentist, and a treatment off the list', async () => {
    const patientId = await newChart(w);
    const plan = await made(w, w.dentist.cookie, patientId, []);
    const items = [fresh('scaling')];
    const next = await saved(w, w.dentist.cookie, plan, { items });
    expect(refusal(await saveRaw(w, w.dentist.cookie, plan, { items: [] }))).toEqual([
      ...[409, 'stale'],
    ]);
    expect(refusal(await saveRaw(w, w.other.cookie, next))).toEqual([403, 'forbidden']);
    const cases = [
      [{ items: [fresh('scaling', { serviceId: randomUUID() })] }, 'no_price'],
      [{ items: [fresh('root_molar')] }, 'record_needed'],
      [
        { items: [fresh('scaling', { discount: { kind: 'amount', value: '50001' } })] },
        'discount_value',
      ],
      [{ totalDiscounts: [{ currency: 'USD', kind: 'amount', value: '1' }] }, 'discount_value'],
    ] as const;
    for (const [body, reason] of cases) {
      const res = await saveRaw(w, w.dentist.cookie, next, body);
      expect(refusal(res)).toEqual([400, 'validation_failed', reason]);
    }
    const far = await saveRaw(w, w.dentist.cookie, next, {
      items: [fresh('scaling', { phase: 1 })],
    });
    expect(far.statusCode).toBe(400);
    expect((await planRow(plan.id)).version).toBe(2);
  });

  it('several choices of one place: one is recommended, and one counts', async () => {
    const crownOn = planned('crown', 45);
    const patientId = await mouthWith(w, [crownOn]);
    const plan = await made(w, w.dentist.cookie, patientId, []);
    const groupId = randomUUID();
    const choice = (recommended: boolean) => ({ choice: { groupId, recommended } });
    // For one record of the chart: held once, whichever is taken.
    const recordIds = [crownOn.recordId];
    const zirconia = fresh('crown_zirconia', { recordIds, ...choice(true) });
    const metal = fresh('crown_metal', { recordIds, ...choice(false) });
    const both = await saved(w, w.dentist.cookie, plan, { items: [zirconia, metal] });
    expect(both.totals).toMatchObject([{ currency: 'USD', net: { minor: '15000' } }]);
    const apart = { items: [zirconia, metal].map((i) => ({ ...i, choice: null })) };
    expect(refusal(await saveRaw(w, w.dentist.cookie, both, apart))).toEqual([409, 'record_held']);
    for (const items of [
      [zirconia],
      [zirconia, { ...metal, ...choice(true) }],
      [zirconia, { ...metal, phase: 1 }],
    ]) {
      const phases = [
        { name: null, was: null },
        { name: null, was: null },
      ];
      const res = await saveRaw(w, w.dentist.cookie, both, { items, phases });
      expect(refusal(res)).toEqual([400, 'validation_failed', 'choice_size']);
    }
  });

  it('a discount above the limit is of a dentist who may give it, with a reason', async () => {
    const patientId = await newChart(w);
    const plan = await made(w, w.dentist.cookie, patientId, []);
    const large = { items: [fresh('scaling', { discount: { kind: 'percent', value: '30' } })] };
    const refused = await saveRaw(w, w.dentist.cookie, plan, {
      ...large,
      discountReasonCode: 'humanitarian',
    });
    expect(refusal(refused)).toEqual([403, 'discount_limit']);
    expect(figures(refused)['limitPct']).toBe('10');
    expect((await setBilling(w, { discountLimitPct: '40' })).statusCode).toBe(200);
    try {
      expect((await saved(w, w.dentist.cookie, plan, large)).discountReasonCode).toBeNull();
    } finally {
      await setBilling(w, { discountLimitPct: '10' });
    }
  });
});

describe('stopping and taking over (criteria 4, 10)', () => {
  it('a stopped draft lets its records go and takes nothing more', async () => {
    const root = planned('root_canal', 37);
    const patientId = await mouthWith(w, [root]);
    const plan = await made(w, w.dentist.cookie, patientId, [[root.recordId, 'root_molar']]);
    const stopped = planOf(await stopRaw(w, w.dentist.cookie, plan, { reason: 'سافر المريض' }));
    expect(stopped).toMatchObject({
      state: 'stopped',
      allowed: [],
      stopped: { reason: 'سافر المريض' },
    });
    expect(states(stopped)).toEqual(['draft']);
    expect(refusal(await saveRaw(w, w.dentist.cookie, stopped))).toEqual([409, 'plan_stopped']);
    await made(w, w.other.cookie, patientId, [[root.recordId, 'root_molar']]);
    const { plans } = await plansOf(w, w.dentist.cookie, patientId);
    expect(plans.map((p) => p.state)).toEqual(['draft', 'stopped']);
  });

  it('another dentist takes it over, then the first writes it no more', async () => {
    const plan = await made(w, w.dentist.cookie, await newChart(w), []);
    const taken = planOf(await takeOverRaw(w, w.other.cookie, plan));
    expect(taken).toMatchObject({ dentist: { id: w.other.membershipId }, version: 2 });
    expect(refusal(await saveRaw(w, w.dentist.cookie, taken))).toEqual([403, 'forbidden']);
    const [row] = (await dentalAudit(w.clinic.clinicId, 'dental.plan_taken_over')).filter(
      (r) => r.targetId === plan.id,
    );
    expect(row?.data).toMatchObject({ from: w.dentist.membershipId, to: w.other.membershipId });
  });
});
