// Slice B-02-03, what its reviews found: a signature is of the offer that was signed, nothing is read
// under an open question, what the teeth no longer allow can leave a plan, and a lost answer strands
// nothing (spec B-02a criteria 3, 5, 7–9, 13–16).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { chooseOption } from './a04-book-support.tsx';
import { OTHER_BRANCH } from './a04-support.ts';
import { closePage, dialog, noDialog, one } from './a05d-support.ts';
import { callsTo } from './a07-visit-support.ts';
import {
  FakeMouth,
  nextId,
  pressIn,
  pressTooth,
  recordRow,
  TEETH_API,
} from './b01-teeth-support.ts';
import { type FakePlans } from './b02-plans-server.ts';
import {
  act,
  answersApi,
  BRIDGE,
  boxIn,
  CANAL,
  FILLING,
  goTo,
  has,
  IMPLANT,
  inDialog,
  lastBody,
  METAL,
  openChartPlans,
  openPlans,
  PLANS_API,
  planApi,
  plansApi,
  plansOn,
  press,
  priced,
  pulled,
  row,
  rows,
  sign,
  sums,
  TREATMENTS,
  WHITENING,
  withChoice,
  withPlan,
  ZIRCONIA,
} from './b02-plans-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

afterEach(async () => {
  vi.restoreAllMocks();
  await closePage();
});

const planned = { status: 'planned' } as const;
const stateOf = (name: string) => row(name).dataset['state'];
const offered = () => withPlan(plansOn()).offered();
const boxOf = (name: string) => boxIn(dialog(), name).getAttribute('aria-checked');

/** The page is left for longer than a minute and opened again: the teeth are read once more. */
async function awayAndBack(): Promise<void> {
  const state = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  const later = Date.now() + 120_000;
  const now = vi.spyOn(Date, 'now').mockReturnValue(later);
  state.mockReturnValue('visible');
  document.dispatchEvent(new Event('visibilitychange'));
  await flush(150);
  now.mockRestore();
  state.mockRestore();
}
/** The answer of `path` is lost once, after the server did what it was asked. */
function loseOnce(api: FakeApi, path: string, method: string, does = true): void {
  const real = api.fetch;
  let isLost = false;
  api.fetch = async (request) => {
    const isIt = !isLost && request.method === method && new URL(request.url).pathname === path;
    if (!isIt) return real(request);
    isLost = true;
    if (does) await real(request);
    throw new TypeError('no network');
  };
}

describe('a signature', () => {
  it('is of the offer it was drawn for, whatever another device offered since', async () => {
    const server = offered();
    const api = await openPlans(server);
    await press('سجّل رد المريض');
    await click(boxIn(dialog(), CANAL.name));
    await sign(dialog());
    // Another device: the canal costs more now, and one more tooth is planned.
    server.treatments = TREATMENTS.map((t) =>
      t === CANAL ? { ...t, price: { currency: 'USD', minor: '19000' } } : t,
    );
    const { id, draftOf, offer, items } = server.view(server.first);
    expect(draftOf).toBeNull();
    server.save(id, {
      ...{ commandId: nextId(), expectVersion: server.first.version, name: 'خطة العلاج' },
      phases: [{ name: null, was: 0 }],
      items: items.map((i) => ({
        ...{ id: i.id, serviceId: i.serviceId, recordIds: i.recordIds, phase: 0, choice: null },
        discount: i.name === CANAL.name ? { kind: 'percent' as const, value: '5' } : null,
      })),
      ...{ totalDiscounts: [], discountReasonCode: null },
    });
    server.offered();
    server.mouth.add('root_canal', 16, planned);
    const reads = callsTo(api, `GET ${PLANS_API}`);
    await awayAndBack();
    expect(callsTo(api, `GET ${PLANS_API}`)).toBe(reads);
    expect(dialog().textContent).toContain('90 دولار');
    await inDialog('سجّل القبول (1)');
    expect(lastBody(api, answersApi(id))['offerNumber']).toBe(offer?.number);
    expect(server.first.answers).toEqual([]);
    expect(document.body.textContent).toContain('عرض');
    expect(stateOf(CANAL.name)).toBe('offered');
  });

  it('of an earlier offer is not said of the one that follows it', async () => {
    const server = offered().answered({ [CANAL.name]: 'yes' });
    await openPlans(server);
    expect(sums()).not.toContain('على العرض السابق');
    await press('عدّل الخطة');
    await press('أضف علاجًا');
    await chooseOption(dialog(), 'العلاج', WHITENING.name);
    await inDialog('أضفه');
    expect(sums()).toContain('وفي العرض الجديد');
    expect(sums()).not.toContain('وينتظر رده');
    await press('قدّم العرض الجديد');
    await inDialog('قدّم العرض');
    expect(sums()).toContain('على العرض السابق 2026-000318');
  });

  it('what was accepted alone can go back to be thought about', async () => {
    const server = offered().answered({ [CANAL.name]: 'yes' });
    const api = await openPlans(server);
    await press('سجّل رد المريض');
    await click(boxIn(dialog(), CANAL.name));
    await inDialog('سجّل أنه يفكّر');
    expect(lastBody(api, answersApi(server.first.id))).toMatchObject({ signature: null });
    expect(stateOf(CANAL.name)).toBe('offered');
  });
});

describe('the right to see', () => {
  it('goes with the plans that were read, when a later read is refused', async () => {
    const server = withPlan(plansOn());
    const api = await openPlans(server);
    server.mouth.add('root_canal', 16, planned);
    api.answers[PLANS_API] = () => errorAnswer(403, 'forbidden');
    await awayAndBack();
    expect(document.body.textContent).toContain('لا يحق لك رؤية خطط العلاج');
    expect(document.body.textContent).not.toContain('دولار');
  });

  it('no paper with prices is offered to who sees none', async () => {
    const server = offered();
    server.prices = false;
    server.writes = false;
    await openPlans(server);
    expect(has('اطبع العرض')).toBe(false);
  });
});

describe('an implant and a bridge', () => {
  /** 35 and 36 are gone; the bridge rests on an implant in the place of 35. */
  const resting = () =>
    new FakeMouth()
      .add('missing', 35)
      .add('missing', 36)
      .add('implant', 35, planned)
      .put({
        ...{ kind: 'add', item: 'bridge', ...planned, detail: 'zirconia', groupId: nextId() },
        parts: [
          { recordId: nextId(), tooth: 35, role: 'abutment' },
          { recordId: nextId(), tooth: 36, role: 'pontic' },
          { recordId: nextId(), tooth: 37, role: 'abutment' },
        ],
      } as Parameters<FakeMouth['put']>[0]);

  it('are no two ways when the bridge rests on the implant: the patient needs both', async () => {
    const server = plansOn(resting());
    await openPlans(server);
    await press('خطة جديدة');
    expect(dialog().textContent).not.toContain('حلّان بديلان');
    await inDialog('أنشئ الخطة (2)');
    expect(sums()).toContain('810 دولار');
    await closePage();
    await openChartPlans(plansOn(resting()));
    await press('خطة جديدة');
    expect(dialog().textContent).not.toContain('حلّان بديلان');
  });

  it('outside a visit the dentist says that they are two ways', async () => {
    await openChartPlans(plansOn());
    await press('خطة جديدة');
    expect(boxOf('حلّان بديلان')).toBe('false');
  });

  it('the recommended one stands first', async () => {
    await openPlans(withChoice(plansOn()).offered());
    const names = rows().map((r) => r.querySelector('b')?.textContent);
    expect(names.indexOf(IMPLANT.name)).toBeLessThan(names.indexOf(BRIDGE.name));
    expect(row(IMPLANT.name).textContent).toContain('الخيار المقترح');
  });
});

describe('what the teeth no longer allow', () => {
  it('is taken out of a draft, which can be offered then', async () => {
    const server = withPlan(plansOn());
    pulled(server, 26);
    await openPlans(server);
    expect(stateOf(FILLING.name)).toBe('impossible');
    await press('قدّم العرض للمريض');
    await inDialog('قدّم العرض');
    expect(server.first.offer).toBeNull();
    await pressIn(dialog(), 'ليس الآن');
    await flush(60);
    await act(FILLING.name, 'أخرجه من الخطة');
    expect(rows()).toHaveLength(2);
    await press('قدّم العرض للمريض');
    await inDialog('قدّم العرض');
    expect(server.first.offer).not.toBeNull();
  });

  it('leaves no empty phase behind it', async () => {
    const server = withPlan(plansOn());
    const { id, items, version } = server.view(server.first);
    server.save(id, {
      ...{ commandId: nextId(), expectVersion: version, name: 'خطة العلاج' },
      phases: [
        { name: null, was: null },
        { name: null, was: null },
      ],
      items: items.map((i) => ({
        ...{ id: i.id, serviceId: i.serviceId, recordIds: i.recordIds, choice: null },
        ...{ discount: null, phase: i.name === FILLING.name ? 0 : 1 },
      })),
      ...{ totalDiscounts: [], discountReasonCode: null },
    });
    pulled(server, 26);
    await openPlans(server);
    await act(FILLING.name, 'أخرجه من الخطة');
    expect(server.first.draft?.phases).toHaveLength(1);
    expect(server.first.draft?.items.map((i) => i.phase)).toEqual([0, 0]);
  });

  it('leaves the other way of its place by itself', async () => {
    const server = withChoice(plansOn());
    server.mouth.put({ kind: 'set_aside', recordId: server.mouth.idOf('implant', 36) });
    await openPlans(server);
    expect(stateOf(IMPLANT.name)).toBe('impossible');
    await act(IMPLANT.name, 'أخرجه من الخطة');
    expect(rows()).toHaveLength(2);
    expect(sums()).toContain('450 دولار');
  });
});

describe('adding a treatment', () => {
  const add16 = async () => {
    await press('أضف علاجًا');
    await chooseOption(dialog(), 'العلاج', CANAL.name);
    await type(field(dialog(), 'رقم السن'), '16');
  };

  it('on a new tooth reads the plans no more than it did', async () => {
    const api = await openPlans(withPlan(plansOn()));
    await add16();
    await inDialog('أضفه');
    await flush(120);
    expect(rows()).toHaveLength(4);
    expect(callsTo(api, `GET ${PLANS_API}`)).toBe(1);
  });

  it('goes on after a lost answer, and plans the tooth once', async () => {
    const server = withPlan(plansOn());
    const api = plansApi(server);
    loseOnce(api, planApi(server.first.id), 'PUT', false);
    await openPlans(server, api);
    await add16();
    await inDialog('أضفه');
    await flush(120);
    expect(noDialog()).toBe(false);
    expect(dialog().textContent).not.toContain('مسجّل من قبل');
    await inDialog('أضفه');
    await flush(120);
    expect(noDialog()).toBe(true);
    expect(rows()).toHaveLength(4);
    expect(server.mouth.standing().filter((s) => s.startsWith('16 '))).toHaveLength(1);
    expect(callsTo(api, `POST ${TEETH_API}`)).toBe(1);
  });

  it('closed after a lost answer, it takes the tooth that was planned the next time', async () => {
    const server = withPlan(plansOn());
    const api = plansApi(server);
    loseOnce(api, planApi(server.first.id), 'PUT', false);
    await openPlans(server, api);
    await add16();
    await inDialog('أضفه');
    await flush(120);
    await pressIn(dialog(), 'إلغاء');
    await flush(150);
    await add16();
    await inDialog('أضفه');
    await flush(120);
    expect(rows()).toHaveLength(4);
    expect(server.mouth.standing().filter((s) => s.startsWith('16 '))).toHaveLength(1);
  });

  it('another material is said of the tooth again when the plan did not take it', async () => {
    const mouth = new FakeMouth().add('crown', 46, { ...planned, detail: 'zirconia' });
    const server = withPlan(plansOn(mouth), { only: [ZIRCONIA] });
    const crown = () =>
      must(
        mouth.mouth.records.find((r) => r.values.item === 'crown'),
        'a crown',
      );
    await openPlans(server);
    await act(ZIRCONIA.name, 'أضف بديلًا عنه');
    await chooseOption(dialog(), 'العلاج', METAL.name);
    expect(dialog().textContent).toContain('تُرفع عنه المادة المسجّلة');
    server.first.version += 1;
    await inDialog('أضف البديل');
    await flush(200);
    expect(noDialog()).toBe(true);
    expect(crown().values.detail).toBe('zirconia');
  });

  it.each([
    ['the teeth', TEETH_API, 'POST'],
    ['the plan', '', 'PUT'],
  ])('nor is it lost when %s got no answer and the dentist gave up', async (_, path, method) => {
    const mouth = new FakeMouth().add('crown', 46, { ...planned, detail: 'zirconia' });
    const server = withPlan(plansOn(mouth), { only: [ZIRCONIA] });
    const api = plansApi(server);
    const answer = api.answers[path];
    if (path === '') loseOnce(api, planApi(server.first.id), method, false);
    else api.answers[path] = () => Promise.reject(new TypeError('no network'));
    await openPlans(server, api);
    await act(ZIRCONIA.name, 'أضف بديلًا عنه');
    await chooseOption(dialog(), 'العلاج', METAL.name);
    await inDialog('أضف البديل');
    await flush(150);
    expect(noDialog()).toBe(false);
    expect(dialog().textContent).toContain('تُرفع عنه المادة المسجّلة');
    await pressIn(dialog(), 'إلغاء');
    if (answer) api.answers[path] = answer;
    await vi.waitFor(async () => {
      await flush(100);
      expect(mouth.mouth.records.find((r) => r.values.item === 'crown')?.values.detail).toBe(
        'zirconia',
      );
      expect(callsTo(api, `POST ${TEETH_API}`)).toBeGreaterThan(1);
    }, 6000);
    expect(rows()).toHaveLength(1);
  });

  it('has the prices of the plan’s own branch', async () => {
    const server = withPlan(plansOn());
    Object.assign(server.first, { branchId: OTHER_BRANCH });
    const api = plansApi(server);
    const asked: (string | null)[] = [];
    api.answers['/api/clinical/dental-services'] = (_, url) => {
      asked.push(url.searchParams.get('branchId'));
      return json(200, {
        items: TREATMENTS.map((t) =>
          t === WHITENING ? { ...t, price: { currency: 'USD', minor: '7700' } } : t,
        ),
      });
    };
    await openPlans(server, api);
    await press('أضف علاجًا');
    await click(one('input[role="combobox"]', dialog()));
    await flush(60);
    expect(asked).toEqual([OTHER_BRANCH]);
    expect(document.body.textContent).toContain('77 دولار');
    expect(document.body.textContent).not.toContain('1,600');
  });
});

it('a new plan counts a treatment as its price does: by quadrant, four for the mouth', async () => {
  const deep = priced(9, 'scaling_deep', 2000);
  const mouth = new FakeMouth();
  mouth.put({
    ...{ kind: 'add', item: must(deep.dental.fits[0], 'a sign').item, ...planned },
    parts: [{ recordId: nextId(), tooth: null, area: 'mouth' }],
  } as never);
  const server: FakePlans = plansOn(mouth);
  server.treatments = [deep];
  await openPlans(server);
  await press('خطة جديدة');
  expect(dialog().textContent).toContain('80 دولار');
  await inDialog('أنشئ الخطة (1)');
  expect(sums()).toContain('80 دولار');
});

it('what is done elsewhere is no reason to read the plans again', async () => {
  const server = withPlan(plansOn());
  server.mouth.add('root_canal', 16, { ...planned, referred: true });
  const api = await openPlans(server);
  await press('أضف علاجًا');
  expect(callsTo(api, `GET ${PLANS_API}`)).toBe(1);
});

it('a tooth whose treatment was refused is in no plan', async () => {
  const server = offered().answered({ [CANAL.name]: 'no', [FILLING.name]: 'yes' });
  await openPlans(server);
  await press('عدّل الخطة');
  await press('أضف علاجًا');
  await chooseOption(dialog(), 'العلاج', WHITENING.name);
  await inDialog('أضفه');
  await goTo('الأسنان');
  await pressTooth(46);
  expect(recordRow('معالجة لبّية').textContent).not.toContain('خطة العلاج');
  expect(recordRow('تاج').textContent).toContain('في «خطة العلاج»');
});

it('what the patient refused is not among what is stopped', async () => {
  await openPlans(offered().answered({ [CANAL.name]: 'no', [FILLING.name]: 'yes' }));
  await press('أوقف الخطة');
  expect(dialog().textContent).not.toContain(CANAL.name);
  expect(dialog().textContent).toContain(FILLING.name);
});
