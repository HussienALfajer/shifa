// Approving, paying and reversing (slice A-12-06; drawing `A12Statements`; spec A-12 criteria 17, 20,
// 21, 46, 48, 58; gaps 7, 10): what is sent is what was read, another total or rate is shown before
// anything is written, and a double press or a lost answer moves the money once.
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chooseOption, radioNamed } from './a04-book-support.tsx';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
  queriesOf,
} from './a05d-support.ts';
import type { Member } from './a12-reporting-api.ts';
import { ID, m, NOW } from './a12-reporting-support.ts';
import {
  approved,
  ONE_API,
  ONE_PAGE,
  partlyPaid,
  payout,
  preview,
  type Statement,
  statement,
  statementsApi,
} from './a12-statements-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(NOW) });
});
afterEach(async () => {
  await closePage();
  localStorage.clear();
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

const page = () => document.body.textContent;
const APPROVE = `${ONE_API}/approve`;
const PAY = `${ONE_API}/payouts`;
const PREVIEW = `${PAY}/preview`;
const sent = (api: FakeApi, path: string) =>
  bodiesOf(api, path.slice('/api'.length)) as Record<string, unknown>[];

const openWith = async (s: Statement, button: string, member: Member = 'owner', api?: FakeApi) => {
  const used = api ?? statementsApi(member, s);
  await openPage(used, ONE_PAGE);
  await click(buttonNamed(document, button));
  await flush(100);
  return used;
};
/** A press now, then another before the answer. */
const pressTwice = async (name: string) => {
  const press = buttonNamed(dialog(), name);
  press.click();
  press.click();
  await flush(100);
};
const settle = () => flush(500);

describe('approving', () => {
  const open = (s = statement(), api?: FakeApi) => openWith(s, 'وافق على الكشف', 'owner', api);

  it('sends the total read, once, and shows the statement approved', async () => {
    const api = statementsApi();
    api.answers[APPROVE] = async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return json(200, approved());
    };
    await open(statement(), api);
    expect(dialog().textContent).toContain('1,027.44 دولار');
    await pressTwice('وافق وأقفل الكشف');
    expect(sent(api, APPROVE)).toHaveLength(1);
    expect(sent(api, APPROVE)[0]).toEqual({
      commandId: expect.any(String) as string,
      expectTotal: m('102744'),
    });
    expect(noDialog()).toBe(true);
    expect(hasButton(document, 'سجّل دفعة')).toBe(true);
  });

  it('another total is shown beside the old one before anything is frozen', async () => {
    const api = statementsApi();
    const moved = statement({ ladder: { ...statement().ladder, total: m('90000') } });
    api.answers[APPROVE] = (body) =>
      (body as { expectTotal: { minor: string } }).expectTotal.minor === '90000'
        ? json(200, approved())
        : errorAnswer(409, 'total_changed', { statement: moved });
    await open(statement(), api);
    await click(buttonNamed(dialog(), 'وافق وأقفل الكشف'));
    await flush(100);
    expect(dialog().textContent).toContain('كان المجموع 1,027.44 دولار، وصار 900.00 دولار');
    await click(buttonNamed(dialog(), 'وافق وأقفل الكشف'));
    await flush(100);
    const [first, second] = sent(api, APPROVE);
    expect(second).toMatchObject({ expectTotal: m('90000') });
    expect(second?.['commandId']).not.toBe(first?.['commandId']);
    expect(noDialog()).toBe(true);
  });

  it('work without a rule needs its tick', async () => {
    const api = await open(statement({ rule: null, rules: [] }));
    api.answers[APPROVE] = () => json(200, approved());
    expect(buttonNamed(dialog(), 'وافق وأقفل الكشف').disabled).toBe(true);
    await click(one('[role="checkbox"], input[type="checkbox"]', dialog()));
    await click(buttonNamed(dialog(), 'وافق وأقفل الكشف'));
    await flush(100);
    expect(sent(api, APPROVE)[0]).toMatchObject({ acceptNoRule: true });
  });

  it('a lost answer keeps the command; an earlier month and another owner are named', async () => {
    const api = statementsApi();
    const answers = [
      () => errorAnswer(503, 'unavailable'),
      () => errorAnswer(409, 'earlier_month_open', { month: '2026-10' }),
      () => errorAnswer(409, 'already_approved', { statement: approved() }),
    ];
    api.answers[APPROVE] = () => (answers.shift() as () => Response)();
    await open(statement(), api);
    await click(buttonNamed(dialog(), 'وافق وأقفل الكشف'));
    await flush(100);
    expect(dialog().textContent).toContain('ولن يُسجَّل مرتين');
    await click(buttonNamed(dialog(), 'وافق وأقفل الكشف'));
    await flush(100);
    expect(dialog().textContent).toContain('وافق على كشف تشرين الأول 2026 أولًا');
    const ids = sent(api, APPROVE).map((b) => b['commandId']);
    expect(new Set(ids).size).toBe(1);
    await click(buttonNamed(dialog(), 'وافق وأقفل الكشف'));
    await flush(100);
    expect(noDialog()).toBe(true);
    expect(page()).toContain('وافق مالك آخر على هذا الكشف قبلك');
  });
});

describe('paying', () => {
  const open = (s = approved(), api?: FakeApi, member: Member = 'owner') =>
    openWith(s, 'سجّل دفعة', member, api);
  const go = () => buttonNamed(dialog(), 'سجّل الدفعة');

  it('all that is left, from the drawer, as the server worked it out; twice pressed, paid once', async () => {
    const api = statementsApi('owner', approved());
    api.answers[PAY] = async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return json(201, partlyPaid());
    };
    await open(approved(), api);
    await settle();
    expect(sent(api, PREVIEW)).toEqual([{ source: 'drawer', currency: 'USD', all: true }]);
    expect(dialog().textContent).toContain('الكسر 0.44 دولار يبقى للعيادة');
    await pressTwice('سجّل الدفعة');
    expect(sent(api, PAY)).toEqual([
      {
        commandId: expect.any(String) as string,
        expectVersion: 4,
        source: 'drawer',
        currency: 'USD',
        amount: '102700',
        rateId: null,
      },
    ]);
    expect(noDialog()).toBe(true);
    expect(page()).toContain('الباقي527.44 دولار');
  });

  it('nothing is paid before the answer to what is typed now', async () => {
    const api = await open();
    await settle();
    await type(field(dialog(), 'المبلغ'), '500');
    expect(go().disabled).toBe(true);
    api.answers[PREVIEW] = () =>
      json(200, preview({ rounded: m('50000'), closes: false, fraction: m('0') }));
    await settle();
    expect(sent(api, PREVIEW).at(-1)).toEqual({
      source: 'drawer',
      currency: 'USD',
      amount: '50000',
    });
    expect(go().disabled).toBe(false);
  });

  it('an amount no note pays is offered as the nearest one, never paid', async () => {
    const api = await open();
    await settle();
    api.answers[PREVIEW] = (body) =>
      json(
        200,
        preview({
          rounded: m('10000'),
          closes: false,
          fraction: m('0'),
          version: (body as { amount?: string }).amount === undefined ? 0 : 4,
        }),
      );
    await type(field(dialog(), 'المبلغ'), '100.4');
    await settle();
    expect(go().disabled).toBe(true);
    await click(buttonNamed(dialog(), 'اجعله 100.00 دولار'));
    await settle();
    expect(sent(api, PREVIEW).at(-1)).toMatchObject({ amount: '10000' });
    expect(go().disabled).toBe(false);
  });

  it('from outside the drawer says how it was paid', async () => {
    const api = await open();
    api.answers[PAY] = () => json(201, partlyPaid());
    await settle();
    await click(radioNamed(dialog(), 'من خارج الصندوق'));
    await settle();
    expect(go().disabled).toBe(true);
    await type(field(dialog(), 'ملاحظة'), 'حوالة 1182');
    expect(go().disabled).toBe(false);
    await click(go());
    await flush(100);
    expect(sent(api, PAY)[0]).toMatchObject({ source: 'outside', note: 'حوالة 1182' });
  });

  it('a note typed for outside the drawer does not follow a payment from it', async () => {
    const api = await open();
    api.answers[PAY] = () => json(201, partlyPaid());
    await settle();
    await click(radioNamed(dialog(), 'من خارج الصندوق'));
    await type(field(dialog(), 'ملاحظة'), 'حوالة 1182');
    await click(radioNamed(dialog(), 'من صندوقي المفتوح'));
    await settle();
    await click(go());
    await flush(100);
    expect(sent(api, PAY)).toHaveLength(1);
    expect(sent(api, PAY)[0]).not.toHaveProperty('note');
  });

  it('answered after the person left, it shows and keeps nothing of the statement', async () => {
    const api = statementsApi('owner', approved());
    let answer: (r: Response) => void = () => undefined;
    api.answers[PAY] = () =>
      new Promise<Response>((resolve) => {
        answer = resolve;
      });
    await open(approved(), api);
    await settle();
    await click(go());
    api.session = null;
    await act(async () => {
      queriesOf().clear();
      await Promise.resolve();
    });
    answer(json(201, partlyPaid()));
    await flush(100);
    expect(page()).not.toContain('سُجّلت الدفعة');
    const kept = queriesOf().getQueriesData({ queryKey: ['clinic'] });
    expect(JSON.stringify(kept)).not.toContain('ladder');
  });

  it('a short drawer, no rate today and no open drawer say what to do', async () => {
    const api = statementsApi('owner', approved());
    let answer = () => errorAnswer(409, 'drawer_short', { holds: m('60050') });
    api.answers[PREVIEW] = () => answer();
    await open(approved(), api);
    await settle();
    // Dollars to the cent, though no note is so small: the server pays them so.
    expect(dialog().textContent).toContain('في صندوقك 600.50 دولار فقط');
    expect(go().disabled).toBe(true);
    answer = () => json(200, preview({ rounded: m('60050'), closes: false, fraction: m('0') }));
    await click(buttonNamed(dialog(), 'ادفع 600.50 دولار الآن'));
    await settle();
    expect(sent(api, PREVIEW).at(-1)).toMatchObject({ amount: '60050' });
    expect(go().disabled).toBe(false);
    answer = () => errorAnswer(409, 'no_open_session');
    await click(radioNamed(dialog(), 'من خارج الصندوق'));
    await settle();
    expect(dialog().textContent).toContain('لا صندوق مفتوح باسمك الآن');
    answer = () => errorAnswer(409, 'no_rate_today');
    await chooseOption(document.body, 'العملة', 'ليرة تركية');
    await settle();
    expect(dialog().textContent).toContain('لا سعر إعطاء اليوم لعملة');
    expect(go().disabled).toBe(true);
  });

  it('another rate or another payment meanwhile is shown before any money moves', async () => {
    const api = statementsApi('owner', approved());
    const answers = [
      () => errorAnswer(409, 'rate_changed', { payoutPreview: preview({ rounded: m('102600') }) }),
      () => errorAnswer(409, 'stale', { statement: partlyPaid() }),
      () => json(201, partlyPaid({ version: 6 })),
    ];
    api.answers[PAY] = () => (answers.shift() as () => Response)();
    await open(approved(), api);
    await settle();
    await click(go());
    await settle();
    expect(dialog().textContent).toContain('تغيّر سعر الإعطاء');
    await click(go());
    await flush(50);
    expect(dialog().textContent).toContain('سُجّل شيء آخر على هذا الكشف');
    expect(dialog().textContent).toContain('527.44 دولار');
    // The preview of the version before is of no use.
    await settle();
    expect(go().disabled).toBe(true);
    expect(sent(api, PAY)).toHaveLength(2);
  });
});

describe('reversing', () => {
  it('asks why, names where the money goes, and is written once', async () => {
    const api = statementsApi('owner', partlyPaid());
    const path = `/api/commissions/payouts/${payout(1).id}/reverse`;
    api.answers[path] = async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return json(201, approved({ version: 6 }));
    };
    await openWith(partlyPaid(), 'اعكس دفعة 500.00 دولار يوم 02/12/2026', 'owner', api);
    expect(dialog().textContent).toContain('ويعود مبلغها اليوم إلى صندوقك المفتوح');
    expect(buttonNamed(dialog(), 'اعكس الدفعة').disabled).toBe(true);
    await type(field(dialog(), 'السبب'), 'سُجّلت مرتين');
    await pressTwice('اعكس الدفعة');
    expect(sent(api, path)).toEqual([
      { commandId: expect.any(String) as string, reason: 'سُجّلت مرتين' },
    ]);
    expect(noDialog()).toBe(true);
    expect(page()).toContain('لم يُدفع شيء بعد');
  });

  it('one reversed already, or without an open drawer, says so', async () => {
    const api = statementsApi('owner', partlyPaid({ payouts: [payout(1, { id: ID(401) })] }));
    const answers = [
      () => errorAnswer(409, 'no_open_session'),
      () => errorAnswer(409, 'already_reversed'),
    ];
    api.answers[`/api/commissions/payouts/${ID(401)}/reverse`] = () =>
      (answers.shift() as () => Response)();
    await openWith(partlyPaid(), 'اعكس دفعة 500.00 دولار يوم 02/12/2026', 'owner', api);
    const reads = () => api.calls.filter((c) => c === `GET ${ONE_API}`).length;
    const before = reads();
    await type(field(dialog(), 'السبب'), 'خطأ');
    await click(buttonNamed(dialog(), 'اعكس الدفعة'));
    await flush(100);
    expect(dialog().textContent).toContain('لا صندوق مفتوح باسمك يعود إليه المبلغ');
    await click(buttonNamed(dialog(), 'اعكس الدفعة'));
    await flush(100);
    expect(dialog().textContent).toContain('عُكست هذه الدفعة من قبل');
    // The page behind showed it as if it stood.
    expect(reads()).toBe(before + 1);
  });
});
