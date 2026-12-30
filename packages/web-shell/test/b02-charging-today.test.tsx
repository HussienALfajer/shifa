// Slice B-02-08, «تم اليوم» with its price (spec B-02b criteria 1, 3–8, 10, 11; design/screens/dental-plans/
// today*): what the dentist is asked, what they read after it, and «حساب الزيارة» beside the teeth.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import {
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
} from './a05d-support.ts';
import { a07Session, callsTo, VISIT_API, VISIT_PAGE, visit } from './a07-visit-support.ts';
import {
  FakeMouth,
  line,
  pressIn,
  pressTooth,
  recordRow,
  sentTeeth,
  teethApi,
} from './b01-teeth-support.ts';
import {
  ADDED,
  bridge,
  type Charge,
  charge,
  DRAFT_INVOICE,
  EXAM_INVOICE,
  EXAM_LINE,
  fits,
  invoiceApi,
  LINE,
  lira,
  type Option,
  option,
  service,
  usd,
  visitInvoice,
} from './b02-charging-support.ts';
import { CANAL, plansOn, seen, TREATMENTS, withPlan, withPlans } from './b02-plans-support.ts';
import { click, flush, type } from './render.tsx';
import { type FakeApi, json } from './support.ts';

const online = (on: boolean) => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: on });
  window.dispatchEvent(new Event(on ? 'online' : 'offline'));
};
beforeEach(() => {
  localStorage.clear();
  online(true);
});
afterEach(async () => {
  await closePage();
  online(true);
  vi.unstubAllGlobals();
});

const EXAM = service({
  ...{ invoiceLineId: EXAM_LINE, invoiceId: EXAM_INVOICE, name: 'كشف أسنان', price: lira(35000) },
});
const CROWN = service();
/** Of the visit’s type: of no tooth. */
const examInvoice = () => {
  const own = visitInvoice(EXAM, lira(35000));
  return { ...own, lines: own.lines.map((l) => ({ ...l, treatment: null, teeth: [] })) };
};
interface World {
  readonly asks?: readonly Option[];
  readonly charges?: (kind: string) => readonly Charge[];
  readonly sees?: boolean;
  readonly mouth?: FakeMouth;
}
/** A visit with an examination on its account, whose teeth are charged what `charges` says. */
async function open({ asks, charges = () => [ADDED], sees = true, mouth }: World = {}) {
  const server =
    mouth ?? new FakeMouth().add('crown', 46, { status: 'planned', detail: 'zirconia' });
  const now = { services: [EXAM], crown: visitInvoice(CROWN, usd(12000)) };
  server.charging = {
    asks: (c) => (c.charges === undefined && asks !== undefined ? asks : null),
    charges: (c) => {
      const all = charges(c.kind);
      now.services = all.some((one) => one.how === 'added') ? [EXAM, CROWN] : [EXAM];
      return all;
    },
  };
  const api = teethApi(server);
  const session = a07Session('doctor');
  const keys = session.permissions.filter((p) => p !== 'billing.view');
  api.session = { ...session, permissions: [...keys, ...(sees ? ['billing.view'] : [])] };
  api.answers[VISIT_API] = () =>
    json(200, visit({ teeth: 'record', alerts: [], services: now.services }));
  api.answers[invoiceApi(EXAM_INVOICE)] = () => json(200, examInvoice());
  api.answers[invoiceApi(DRAFT_INVOICE)] = () => json(200, now.crown);
  api.answers['/api/clinical/dental-services'] = () => json(200, { items: TREATMENTS });
  const net = { on: true };
  const real = api.fetch;
  api.fetch = (request) => (net.on ? real(request) : Promise.reject(new TypeError('offline')));
  await openPage(api, VISIT_PAGE);
  await flush(120);
  return { api, server, now, net };
}
const crown = () => recordRow('تاج');
const account = () => seen(one('[data-testid="visit-account"]').textContent);
const done = async (name = 'تاج') => {
  await pressIn(recordRow(name), 'تم اليوم');
  await flush(400);
};
const radios = () =>
  [...dialog().querySelectorAll<HTMLElement>('label:has([role="radio"])')].map((l) =>
    seen(l.textContent),
  );
const pickRadio = async (name: string) => {
  const label = [...dialog().querySelectorAll('label')].find((l) =>
    seen(l.textContent).startsWith(name),
  );
  await click(must(label?.querySelector<HTMLElement>('[role="radio"]'), `choice ${name}`));
};
const said = () => seen(dialog().textContent);
const lastCharges = (api: FakeApi) => sentTeeth(api).at(-1)?.charges;

describe('«حساب الزيارة»', () => {
  it('holds what the visit puts on the account, each currency by itself, and what was added now', async () => {
    const { api } = await open();
    expect(account()).toContain('كشف أسنان');
    expect(account()).toContain('350 ل.ت');
    expect(account()).toContain('لم يصدر بعد');
    await pressTooth(46);
    await done();
    expect(account()).toContain('تاج زيركون، 46');
    expect(account()).toContain('أضيف الآن');
    expect(account()).toContain('بالدولار120 دولار');
    expect(account()).toContain('بالليرة التركية350 ل.ت');
    expect(account()).toContain('لكل عملة فاتورتها.');
    expect(seen(crown().textContent)).toContain(
      'أُضيف 120 دولار إلى حساب الزيارة. يمكنك التراجع حتى توقّع الزيارة.',
    );
    // The visit is read once more for it, not once for each sign of it.
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(2);
    expect(line()).toBe('تم اليوم: السن 46، تاج.');
  });

  it('shows no price to who may not see them, and asks for none', async () => {
    const { api } = await open({ sees: false, charges: () => [charge('added', {})] });
    expect(account()).toBe('حساب الزيارةيُضاف ما تنجزه إلى الحساب وحده. الأسعار لا تظهر لك.');
    await pressTooth(46);
    await done();
    expect(crown().textContent).toContain('أُضيف إلى الحساب.');
    expect(api.requested.some((r) => r.includes('/api/billing/'))).toBe(false);
  });

  it('says that the invoice was issued, and what an undo after it leaves', async () => {
    const issued = { state: 'issued', number: '2026-000431' } as const;
    const left = charge('waits_for_review', { invoiceId: DRAFT_INVOICE, lineId: LINE });
    const { now } = await open({ charges: (kind) => (kind === 'undo' ? [left] : [ADDED]) });
    now.crown = visitInvoice(CROWN, usd(12000), issued);
    await pressTooth(46);
    await done();
    expect(account()).toContain('صدرت الفاتورة 2026-000431');
    expect(account()).toContain('صدرت في الفاتورة');
    expect(crown().textContent).toContain('ثم أصدر الاستقبال فاتورة الزيارة.');
    await pressIn(document, 'تراجع');
    await flush(400);
    expect(crown().textContent).toContain('تراجعت على المخطط وحده');
    expect(crown().textContent).toContain('ينتظر قرارًا في «حسابات تحتاج مراجعة».');
  });

  it('of two invoices says which line is on the one that was issued, and what waits', async () => {
    const left = charge('waits_for_review', { invoiceId: DRAFT_INVOICE, lineId: LINE });
    const { api, now } = await open({ charges: (kind) => (kind === 'undo' ? [left] : [ADDED]) });
    now.crown = visitInvoice(CROWN, usd(12000), { state: 'issued', number: '2026-000431' });
    await pressTooth(46);
    await done();
    expect(account()).toContain('صدرت في الفاتورة 2026-000431');
    expect(account()).toContain('لم تصدر بعد');
    expect(account()).not.toContain('تنتظر قرارًا');
    // Its line stays on the invoice until somebody decides.
    api.answers[VISIT_API] = () =>
      json(200, visit({ teeth: 'record', alerts: [], services: [EXAM, CROWN] }));
    await pressIn(document, 'تراجع');
    await flush(400);
    expect(account()).toContain('تنتظر قرارًا في «حسابات تحتاج مراجعة»');
  });

  it('strikes what a reduction took off, and adds up what is left to ask for', async () => {
    const { now } = await open();
    const cut = { lineId: LINE, units: 1, amount: usd(12000) };
    now.crown = visitInvoice(CROWN, usd(12000), {
      ...{ state: 'issued', number: '2026-000431', due: usd(0) },
      reductions: [
        {
          ...{ id: LINE, invoiceId: DRAFT_INVOICE, number: 1, reason: 'لم يُنجز' },
          ...{ at: '2026-12-03T08:00:00.000Z', byName: null, lines: [cut] },
          ...{ total: usd(12000), excess: null },
        },
      ],
    });
    await pressTooth(46);
    await done();
    expect(account()).toContain('أُخرج بالتخفيض 1');
    expect(account()).toContain('بالدولار0 دولار');
    const struck = one('[data-testid="visit-account"] b.line-through');
    expect(struck.textContent).toBe('تاج زيركون، 46');
  });

  it('adds up nothing while one of its invoices is not read', async () => {
    const { api } = await open();
    api.answers[invoiceApi(DRAFT_INVOICE)] = () => json(500, {});
    await pressTooth(46);
    await done();
    expect(account()).toContain('تاج زيركون');
    expect(account()).not.toContain('بالليرة التركية');
  });

  it('takes the line off again with «تراجع» before that', async () => {
    const off = charge('line_removed', { invoiceId: DRAFT_INVOICE });
    await open({ charges: (kind) => (kind === 'undo' ? [off] : [ADDED]) });
    await pressTooth(46);
    await done();
    await pressIn(document, 'تراجع');
    await flush(400);
    expect(crown().textContent).toContain('أُزيل من حساب الزيارة.');
    expect(account()).not.toContain('تاج زيركون');
  });
});

describe('done without a plan', () => {
  it('proposes the one treatment that fits, and adds it at its price', async () => {
    const { api } = await open({ asks: [fits[0]] });
    await pressTooth(46);
    await done();
    expect(said()).toContain('ما يُحسب على السن 46');
    expect(said()).toContain('أُنجز دون خطة. هذا العلاج يناسبه، بسعر اليوم.');
    expect(radios()[0]).toContain('تاج زيركون، 120 دولار');
    await pressIn(dialog(), 'أضف 120 دولار إلى الحساب');
    await flush(100);
    expect(noDialog()).toBe(true);
    expect(lastCharges(api)).toEqual([{ serviceId: fits[0].serviceId, count: 1 }]);
    expect(seen(crown().textContent)).toContain('أُضيف 120 دولار');
  });

  it('chooses none of several, and puts the one chosen last first the next time', async () => {
    const { api } = await open({ asks: fits });
    await pressTooth(46);
    await done();
    expect(said()).toContain('آخر ما اخترته أولًا.');
    expect(buttonNamed(dialog(), 'اختر علاجًا').disabled).toBe(true);
    await pickRadio('تاج خزف على معدن');
    await pressIn(dialog(), 'أضف 70 دولار إلى الحساب');
    await flush(100);
    expect(lastCharges(api)).toEqual([{ serviceId: fits[1].serviceId, count: 1 }]);
    await pressIn(document, 'تراجع');
    await flush(100);
    await done();
    expect(radios()[0]).toContain('تاج خزف على معدن');
  });

  it('records it free of charge, and says so', async () => {
    const { api } = await open({ asks: fits, charges: () => [charge('free')] });
    await pressTooth(46);
    await done();
    await pickRadio('دون حساب');
    await pressIn(dialog(), 'أُنجز دون حساب');
    await flush(100);
    expect(lastCharges(api)).toEqual([{ free: true }]);
    expect(crown().textContent).toContain('أُنجز دون حساب.');
  });

  it('takes another of the whole list, read only when it is asked for', async () => {
    const { api } = await open({ asks: [fits[0]] });
    await pressTooth(46);
    await done();
    expect(callsTo(api, 'GET /api/clinical/dental-services')).toBe(0);
    await pressIn(dialog(), 'علاج آخر من القائمة');
    await flush(60);
    const field = must(dialog().querySelector<HTMLInputElement>('input[role="combobox"]'), 'list');
    await type(field, CANAL.name.slice(0, 5));
    await flush(60);
    const found = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
      o.textContent.includes(CANAL.name),
    );
    await click(must(found, CANAL.name));
    await flush(30);
    await pressIn(dialog(), 'أضف 90 دولار إلى الحساب');
    await flush(100);
    expect(lastCharges(api)).toEqual([{ serviceId: CANAL.serviceId, count: 1 }]);
  });

  it('is not recorded when the question is closed', async () => {
    const { server } = await open({ asks: fits });
    await pressTooth(46);
    await done();
    await pressIn(dialog(), 'إلغاء');
    await flush(100);
    expect(line()).toBe('لم يُسجَّل شيء.');
    expect(hasButton(crown(), 'تم اليوم')).toBe(true);
    expect(server.standing()).toEqual(['46 crown planned']);
  });

  it('waits for a price when nothing priced fits it', async () => {
    await open({ charges: () => [charge('waits_for_price')] });
    await pressTooth(46);
    await done();
    expect(crown().textContent).toContain('لا علاج مسعّر لهذا في قائمة العيادة.');
  });
});

describe('more or fewer units than the plan has', () => {
  const units = async (value: string) => {
    await type(must(dialog().querySelector<HTMLInputElement>('input'), 'units'), value);
    await flush(30);
  };

  it('are shown before they are charged, at the price that was accepted', async () => {
    const { api } = await open({ asks: [bridge()] });
    await pressTooth(46);
    await done();
    expect(said()).toContain('كم وحدة أنجزت؟');
    expect(said()).toContain('سجّلت على المخطط 4 وحدات، وقبلت المريضة 3 وحدات.');
    expect(said()).toContain(
      'سعر الوحدة كما قبلته المريضة: 120 دولار. أكثر من الخطة بمبلغ 120 دولار.',
    );
    await units('3');
    expect(said()).toContain('كما قبلتها المريضة: 360 دولار.');
    await units('4');
    await pressIn(dialog(), 'أضف 480 دولار إلى الحساب');
    await flush(100);
    expect(lastCharges(api)).toEqual([{ planItemId: bridge().planItemId, count: 4 }]);
  });

  it('under an agreement charge only those above it', async () => {
    const { api } = await open({
      asks: [bridge({ inAgreement: true })],
      charges: () => [charge('in_agreement')],
    });
    await pressTooth(46);
    await done();
    expect(said()).toContain('3 وحدات محسوبة في الاتفاق. الزائدة وحدها سطر جديد بسعر الوحدة نفسه.');
    expect(hasButton(dialog(), 'أضف 120 دولار إلى الحساب')).toBe(true);
    await units('2');
    expect(said()).toContain('تنتظر الوحدة الناقصة تخفيضًا');
    await pressIn(dialog(), 'احفظ دون إضافة');
    await flush(100);
    expect(lastCharges(api)).toEqual([{ planItemId: bridge().planItemId, count: 2 }]);
    expect(crown().textContent).toContain('لا يُضاف شيء: حُسب في اتفاق التقسيط.');
  });

  it('are asked one after another, and nothing is recorded before the last answer', async () => {
    const { api } = await open({ asks: [bridge(), option({ teeth: [46] })] });
    await pressTooth(46);
    await done();
    const before = sentTeeth(api).length;
    await pressIn(dialog(), 'التالي');
    expect(said()).toContain('ما يُحسب على السن 46');
    expect(sentTeeth(api)).toHaveLength(before);
    await pressIn(dialog(), 'أضف 120 دولار إلى الحساب');
    await flush(100);
    expect(lastCharges(api)).toEqual([
      { planItemId: bridge().planItemId, count: 4 },
      { serviceId: fits[0].serviceId, count: 1 },
    ]);
  });
});

it('without a connection is kept on the device, charged later once, and never asked about', async () => {
  const { api, net } = await open({ asks: fits });
  await pressTooth(46);
  online(false);
  net.on = false;
  await flush(30);
  await pressIn(crown(), 'تم اليوم');
  await flush(60);
  expect(crown().textContent).toContain(
    'حُفظ على هذا الجهاز. يُضاف إلى الحساب حين يعود الاتصال، مرة واحدة.',
  );
  net.on = true;
  online(true);
  await flush(400);
  expect(noDialog()).toBe(true);
  expect(sentTeeth(api).at(-1)).not.toHaveProperty('ask');
  expect(seen(crown().textContent)).toContain('أُضيف 120 دولار');
});

describe('beside a treatment of a plan', () => {
  const openPlanned = async (offered: boolean) => {
    const plans = withPlan(plansOn());
    const api = teethApi(plans.mouth);
    if (offered) plans.offered();
    withPlans(api, plans);
    plans.mouth.charging = { charges: () => [charge('added')] };
    await openPage(api, VISIT_PAGE);
    await flush(150);
    await pressTooth(46);
    return plans;
  };
  it('stands its price and the answer it has, and what is done without one says so', async () => {
    await openPlanned(true);
    const row = () => seen(recordRow('معالجة لبّية').textContent);
    expect(row()).toContain('معروض في «خطة العلاج» بسعر 90 دولار، لم تردّ المريضة بعد');
    await done('معالجة لبّية');
    expect(row()).toContain('أُنجز دون قبول مسجّل');
  });
});
