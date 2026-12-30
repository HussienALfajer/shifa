// Slice B-02-10, what «وقّع الآن» and «احفظه، ثم وقّع الموافقة» open, after the reviews: the consent that was
// begun already, a treatment the list does not have, the kind the server names, and never a silence; who may
// not start one; and without a connection a consent for the same at the same place.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closePage, dialog, hasButton, noDialog, openPage } from './a05d-support.ts';
import { VISIT_ID, VISIT_PAGE, visit } from './a07-visit-support.ts';
import { FakeMouth, line, pressIn, pressTooth, recordRow, TODAY } from './b01-teeth-support.ts';
import {
  consent,
  FakeConsents,
  type Kind,
  need,
  signed,
  withConsents,
} from './b02-consents-server.ts';
import { asks, inAsk, online, scrolling } from './b02-consents-support.ts';
import { boxIn, plansApi, plansOn } from './b02-plans-support.ts';
import { flush } from './render.tsx';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  online(true);
  scrolling();
});
afterEach(async () => {
  await closePage();
  online(true);
  vi.unstubAllGlobals();
});

const CANAL = 'معالجة لبّية';
const ITEMS = [{ name: CANAL, teeth: [46], area: null }];
type Word = 'none' | 'withdrawn';
/** A visit at tooth 46: its canal is planned, or `inMouth` already; the server says `word` of its consent. */
async function open({
  inMouth = false,
  listed = true,
  word = 'none',
  kind,
  consents = [],
  may = true,
  sex = 'male',
  beside = false,
  fails = 0,
  usedOn = null,
}: {
  inMouth?: boolean;
  /** Among what needs a consent. */
  listed?: boolean;
  word?: Word;
  kind?: Kind;
  consents?: FakeConsents['consents'];
  may?: boolean;
  sex?: 'male' | 'female';
  /** The same on tooth 36. */
  beside?: boolean;
  /** Readings of the consents that fail first. */
  fails?: number;
  /** The day the same was done at the same place before. */
  usedOn?: string | null;
} = {}) {
  const mouth = inMouth
    ? new FakeMouth().add('root_canal', 46, {}, { visitId: VISIT_ID, day: TODAY })
    : (usedOn === null
        ? new FakeMouth()
        : new FakeMouth().add('root_canal', 46, { status: 'done_here' }, { day: usedOn })
      ).add('root_canal', 46, { status: 'planned' });
  if (beside) mouth.add('root_canal', 36, {}, { visitId: VISIT_ID, day: TODAY });
  const planned = mouth.mouth.records.find((r) => r.values.status === 'planned');
  const recordId = planned?.id ?? mouth.idOf('root_canal', 46);
  const [first] = consents;
  const on = first?.on ?? null;
  const own = need({ recordIds: [recordId], name: CANAL, teeth: [46], kind: 'root_canal' });
  const server = new FakeConsents({
    needs: listed
      ? [{ ...own, word, on, consentId: word === 'none' ? null : (first?.id ?? null) }]
      : [],
    consents,
    kinds: ['root_canal', 'general', 'extraction'],
  });
  server.mayStart = may;
  server.fails = fails;
  mouth.charging = {
    charges: () => [],
    stands: (c) =>
      c.kind === 'mark_done' || c.kind === 'change' ? { word, on, ...(kind && { kind }) } : null,
  };
  const patient = { ...visit().patient, sex };
  const api = withConsents(plansApi(plansOn(mouth), { patient }), server);
  const net = { on: true };
  const { fetch } = api;
  api.fetch = (request) => (net.on ? fetch(request) : Promise.reject(new TypeError('offline')));
  await openPage(api, VISIT_PAGE);
  await flush(120);
  await pressTooth(46);
  return { mouth, server, net, recordId };
}
const press = async (name: 'تم اليوم' | 'اليوم') => {
  await pressIn(recordRow(CANAL), name);
  await flush(400);
};

describe('«وقّع الآن»', () => {
  it('goes on with the one that was begun, and begins no second beside it', async () => {
    const begun = consent({ kind: 'root_canal', items: ITEMS });
    const { server } = await open({ consents: [begun] });
    await press('تم اليوم');
    await inAsk('وقّع الآن');
    await flush(200);
    expect(asks()).toContain('موافقة لم تُوقّع');
    expect(server.consents.map((c) => c.id)).toEqual([begun.id]);
  });

  it('goes on with it too where the list does not have the treatment, and names it otherwise', async () => {
    // As the server names a canal that no treatment of the price list says.
    const items = [{ name: 'سحب العصب', teeth: [46], area: null }];
    const other = [{ name: 'سحب العصب', teeth: [36], area: null }];
    const begun = consent({ kind: 'root_canal', items });
    const { server } = await open({
      listed: false,
      consents: [consent({ kind: 'root_canal', items: other }), begun],
    });
    await press('تم اليوم');
    await inAsk('وقّع الآن');
    await flush(200);
    expect(asks()).toContain('موافقة لم تُوقّع');
    expect(asks()).toContain('سحب العصب، 46');
    expect(server.consents).toHaveLength(2);
  });

  it('is offered after a reading that failed, and reads again', async () => {
    const { server } = await open({ fails: 1 });
    await press('تم اليوم');
    expect(server.fails).toBe(0);
    await inAsk('وقّع الآن');
    await flush(200);
    expect(asks()).toContain('موافقة جديدة');
  });

  it('opens for a treatment the list does not have, of the kind the server names', async () => {
    const { server, recordId } = await open({ listed: false, kind: 'extraction' });
    await press('تم اليوم');
    await inAsk('وقّع الآن');
    await flush(200);
    expect(boxIn(dialog(), CANAL).getAttribute('aria-checked')).toBe('true');
    await inAsk('اطبعها للتوقيع على الورق');
    expect(server.bodies('/consents')).toMatchObject([
      { recordIds: [recordId], planItemIds: [], kind: 'extraction' },
    ]);
  });

  it('says that the consents could not be read, when they could not', async () => {
    const { net } = await open();
    await press('تم اليوم');
    net.on = false;
    await inAsk('وقّع الآن');
    await flush(3500);
    expect(noDialog()).toBe(true);
    expect(line()).toContain('تعذّر فتح الموافقات');
  });
});

describe('of work that is in the mouth already', () => {
  it('who may not start a consent is not offered one, though nothing was read before', async () => {
    await open({ inMouth: true, listed: false, may: false });
    await press('اليوم');
    expect(asks()).toContain('لا موافقة موقّعة');
    expect(hasButton(dialog(), 'احفظه، ثم وقّع الموافقة')).toBe(false);
    expect(hasButton(dialog(), 'متابعة دون موافقة')).toBe(true);
  });

  it('another work that is still asked about does not keep its consent from opening', async () => {
    await open({ inMouth: true, listed: false, beside: true });
    await pressIn(recordRow(CANAL), 'اليوم');
    await pressTooth(36);
    await press('اليوم');
    expect(asks()).toContain('السن 46');
    await inAsk('احفظه، ثم وقّع الموافقة');
    await flush(500);
    // The other question comes first, and nothing opens over it.
    expect(asks()).toContain('لا موافقة موقّعة على معالجة لبّية، السن 36');
    await inAsk('متابعة دون موافقة');
    await flush(500);
    expect(asks()).toContain('موافقة جديدة');
    expect(boxIn(dialog(), CANAL).getAttribute('aria-checked')).toBe('true');
  });
});

describe('two works that are asked about together', () => {
  const both = async () => {
    await open({ inMouth: true, listed: false, beside: true });
    await pressIn(recordRow(CANAL), 'اليوم');
    await pressTooth(36);
    await press('اليوم');
    await inAsk('احفظه، ثم وقّع الموافقة');
    await flush(500);
    expect(asks()).toContain('السن 36');
  };
  const chosen = () =>
    [...dialog().querySelectorAll('[role="checkbox"]')].map((b) => b.getAttribute('aria-checked'));

  it('are signed for together, when both are to be signed', async () => {
    await both();
    await inAsk('احفظه، ثم وقّع الموافقة');
    await flush(500);
    expect(asks()).toContain('موافقة جديدة');
    expect(chosen()).toEqual(['true', 'true']);
  });

  it('the second one left undone takes nothing from the first', async () => {
    await both();
    await pressIn(dialog(), 'إغلاق');
    await flush(500);
    expect(asks()).toContain('موافقة جديدة');
    expect(chosen()).toEqual(['true']);
    expect(asks()).toContain('46');
  });
});

it('a consent that a mother signed is told as hers', async () => {
  const hers = signed({
    ...{ state: 'withdrawn', kind: 'root_canal', items: ITEMS, allowed: [] },
    ...{ signedOn: '2026-11-20', on: '2026-11-30' },
    signedBy: { name: 'أم تجربة', relation: 'mother', whyNotPatient: null },
  });
  await open({ word: 'withdrawn', consents: [hers], sex: 'female' });
  await press('تم اليوم');
  expect(asks()).toContain('سُحبت الموافقة على');
  expect(asks()).toContain('وُقّعت في 20/11/2026، وسُحبت في 30/11/2026. راجع أم تجربة (الأم)');
  expect(asks()).not.toContain('سحبتها');
});

describe('without a connection, of a record that was not among those read', () => {
  const offline = async (consents: FakeConsents['consents'], usedOn: string | null = null) => {
    const { net } = await open({ listed: false, consents, usedOn });
    // Read once: the question of a moment ago wanted it.
    await press('تم اليوم');
    await pressIn(dialog(), 'إغلاق');
    await flush(80);
    net.on = false;
    online(false);
    await flush(60);
    await press('تم اليوم');
  };
  const given = { kind: 'root_canal', items: ITEMS } as const;

  it('one signed for the same at the same place is enough', async () => {
    await offline([signed(given)]);
    expect(noDialog()).toBe(true);
  });
  it('one signed by who may not sign, which the server gives no last day, is not', async () => {
    await offline([signed({ ...given, validUntil: null })]);
    expect(asks()).toContain('لا موافقة على معالجة لبّية');
  });
  it('one that was used up by the same work before is not', async () => {
    const day = { signedOn: '2026-11-01', on: '2026-11-01' };
    await offline([signed({ ...given, ...day })], '2026-11-20');
    expect(asks()).toContain('لا موافقة على معالجة لبّية');
  });
  it('a refusal there is told with its day', async () => {
    await offline([consent({ ...given, state: 'refused', on: '2026-11-27', allowed: [] })]);
    expect(asks()).toContain('27/11/2026');
    expect(asks()).toContain('رفض المريض الموافقة');
  });
  it('one that is over is told as old', async () => {
    await offline([
      signed({ ...given, on: '2026-01-10', signedOn: '2026-01-10', validUntil: '2026-07-10' }),
    ]);
    expect(asks()).toContain('قديمة');
  });
});
