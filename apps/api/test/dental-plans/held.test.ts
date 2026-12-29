// Spec B-02a criteria 5, 10 (slice B-02-02): one planned record in one plan at a time, through what is
// refused, taken by another plan, taken back, and offered again.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { DAY, jumpTo, NEXT_DAY } from '../queue/support.ts';
import {
  answerRaw,
  figures,
  item,
  made,
  makeRaw,
  mouthWith,
  offered,
  offerRaw,
  type PlanWorld,
  planNow,
  planned,
  planOf,
  plansOf,
  planWorld,
  refusal,
  said,
  saved,
  saveRaw,
  savingItems,
  states,
  stopRaw,
} from './support.ts';

let w: PlanWorld;
let me: string;
beforeAll(async () => {
  w = await planWorld(2030_01_08);
  me = w.dentist.cookie;
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const WEEK = addDays(DAY, 7);
/** One accepted, one refused, and one nobody answered where `third` says so. */
async function refusedOne({ third = false, day = WEEK } = {}) {
  const [root, pull, crown] = [
    planned('root_canal', 36),
    planned('extracted', 48),
    planned('crown', 16),
  ];
  const patientId = await mouthWith(w, [root, pull, ...(third ? [crown] : [])]);
  const draft = await made(w, me, patientId, [
    [root.recordId, 'root_molar'],
    [pull.recordId, 'extraction'],
    ...(third ? [[crown.recordId, 'crown_zirconia'] as const] : []),
  ]);
  const first = await offered(w, me, draft, day);
  const plan = await said(w, me, first, [
    [item(first).id, 'yes'],
    [item(first, 1).id, 'no'],
  ]);
  return { plan, patientId, freed: pull.recordId, a: item(plan).id, b: item(plan, 1).id };
}
const takes = (patientId: string, recordId: string) =>
  made(w, me, patientId, [[recordId, 'extraction']], { name: 'خطة أخرى' });
const scaling = () => ({
  ...{ id: randomUUID(), serviceId: w.service.scaling, recordIds: [], phase: 0 },
  ...{ discount: null, choice: null },
});

describe('a refused treatment beside an accepted one', () => {
  it('leaves its record to other plans, also while it stands in the draft', async () => {
    const { plan, patientId, freed } = await refusedOne();
    const change = await saved(w, me, plan, { items: [...savingItems(plan), scaling()] });
    expect(change.draftOf?.items.map((i) => i.state)).toEqual(['declined', 'draft']);
    expect((await plansOf(w, me, patientId)).free.map((f) => f.recordIds)).toEqual([[freed]]);
    const next = await takes(patientId, freed);
    // The plan goes on with the refused one in it; asking it again is another matter.
    const again = savingItems(change).map((i) => ({ ...i, again: true }));
    const asked = await saveRaw(w, me, change, { items: again });
    expect(refusal(asked)).toEqual([409, 'record_held']);
    expect(figures(asked)['held']).toMatchObject([{ recordId: freed, planId: next.id }]);
    const second = await offered(w, me, await saved(w, me, change), WEEK);
    expect(states(second)).toEqual(['accepted', 'declined', 'offered']);
  });

  it('gives way to the plan that took it when the accepted one is taken back or off', async () => {
    const { plan, patientId, freed, a, b } = await refusedOne({ third: true });
    const next = await takes(patientId, freed);
    const heldBy = async () =>
      (await plansOf(w, me, patientId)).held.find((h) => h.recordId === freed)?.planId;
    const open = await said(w, me, plan, [[a, 'open']]);
    expect([open.state, ...states(open)]).toEqual(['offered', 'offered', 'declined', 'offered']);
    expect(await heldBy()).toBe(next.id);
    expect(refusal(await answerRaw(w, me, open, [[b, 'yes']]))).toEqual([409, 'record_held']);
    const yes = await said(w, me, open, [[a, 'yes']]);
    const off = planOf(await stopRaw(w, me, yes, { items: [a], reason: 'عدل عنه' }));
    expect(off.state).toBe('offered');
    expect(await heldBy()).toBe(next.id);
    expect((await offerRaw(w, me, next, WEEK)).statusCode).toBe(200);
    // Nobody took it: it is still the plan's while the plan waits.
    const other = await refusedOne({ third: true });
    await said(w, me, other.plan, [[other.a, 'open']]);
    const taking = await makeRaw(w, me, other.patientId, [[other.freed, 'extraction']]);
    expect(refusal(taking)).toEqual([409, 'record_held']);
  });

  it('tells reception that it is taken, not by which plan (criterion 22)', async () => {
    const { plan, patientId, freed, b } = await refusedOne();
    const next = await takes(patientId, freed);
    const res = await answerRaw(w, w.desk.cookie, plan, [[b, 'yes']]);
    expect(refusal(res)).toEqual([409, 'record_held']);
    for (const secret of [next.id, next.name, freed, '"held"'])
      expect(res.body).not.toContain(secret);
  });
});

describe('the phases and choices of a plan that changes', () => {
  it('what is accepted moves with its phase, not with its number', async () => {
    const { plan, a } = await refusedOne({ third: true });
    const named = [
      { name: 'العاجل', was: 0 },
      { name: 'بعد شهر', was: null },
    ];
    const items = savingItems(plan);
    const two = await offered(w, me, await saved(w, me, plan, { phases: named, items }), WEEK);
    expect(two.phases.map((p) => p.name)).toEqual(['العاجل', 'بعد شهر']);
    const phases = [
      { name: 'فحص', was: null },
      { name: 'بعد شهر', was: 1 },
      { name: 'العاجل', was: 0 },
    ];
    const moved = savingItems(two).map((i) => ({ ...i, phase: 1 }));
    const change = await saved(w, me, two, { phases, items: [...moved, scaling()] });
    expect(change.draftOf?.phases).toEqual(phases);
    const three = await offered(w, me, change, WEEK);
    expect(three.items.find((i) => i.id === a)?.phase).toBe(2);
    expect(three.items.filter((i) => i.id !== a).map((i) => i.phase)).toEqual([0, 1, 1]);
    const far = await saveRaw(w, me, three, { phases: [{ name: null, was: 3 }] });
    expect(refusal(far).slice(0, 2)).toEqual([400, 'validation_failed']);
  });

  it('a choice added beside what is accepted meanwhile leaves the draft with it', async () => {
    const crown = planned('crown', 45);
    const patientId = await mouthWith(w, [crown]);
    const draft = await made(w, me, patientId, [[crown.recordId, 'crown_zirconia']]);
    const first = await offered(w, me, draft, WEEK);
    const groupId = randomUUID();
    const [one] = savingItems(first);
    const choice = (recommended: boolean) => ({ groupId, recommended });
    const metal = {
      ...scaling(),
      ...{ serviceId: w.service.crown_metal, recordIds: [crown.recordId], choice: choice(false) },
    };
    const items = [{ ...one, choice: choice(true) }, metal, scaling()];
    const change = await saved(w, me, first, { items });
    const yes = await said(w, me, change, [[item(first).id, 'yes']]);
    expect(yes.draftOf?.items.map((i) => i.serviceId)).toEqual([w.service.scaling]);
    expect(states(await offered(w, me, yes, WEEK))).toEqual(['accepted', 'offered']);
  });
});

describe('a plan whose last day passed', () => {
  it('is offered again as it stands, whatever became of what was refused', async () => {
    const { plan, patientId, freed } = await refusedOne({ third: true, day: DAY });
    await takes(patientId, freed);
    await jumpTo(w, '09:00', NEXT_DAY);
    const now = await planNow(w, me, patientId, plan.id);
    expect(now.renewal?.items.map((i) => i.state)).toEqual(['declined', 'draft']);
    const second = await offered(w, me, now, addDays(NEXT_DAY, 5));
    expect(states(second)).toEqual(['accepted', 'declined', 'offered']);
  });
});
