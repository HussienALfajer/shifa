// One report (slice A-12-05; drawing `A12Report`; spec A-12 criteria 1–15, 23–26, 51, 56, 57): the page
// shows the server's figures and adds nothing, asks again with the filters chosen, and has a page for
// each answer the server can give. The fixtures' totals are not the sums of their lines.
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chooseOption } from './a04-book-support.tsx';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
  routerOf,
} from './a05d-support.ts';
import { asked, type Member, reportsApi } from './a12-reporting-api.ts';
import {
  APPROVER,
  DOC_A,
  DOC_B,
  DOCTOR_A,
  FOLLOW_UPS,
  INSTALLMENTS,
  m,
  NOW,
  PATIENT_1,
  PATIENT_2,
  PLAN_1,
  RECEIVABLES,
  REPORTS,
  REVENUE,
  type Report,
  SHAHBA,
} from './a12-reporting-support.ts';
import { click, flush } from './render.tsx';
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

type Key = Report['key'];
const page = () => document.body.textContent;
const summary = () => one('[data-testid="report-summary"]').textContent;
const open = async (key: Key, api: FakeApi = reportsApi()) => {
  await openPage(api, `/reports/${key}`);
  return api;
};
const answering = (key: Key, report: Report, member: Member = 'owner') => {
  const api = reportsApi(member);
  api.answers[`/api/reports/${key}`] = () => json(200, report);
  return api;
};
/** The page's words without the marks that keep an amount from turning around. */
const plain = () => page().replaceAll(/[\u2066-\u2069]/g, '');

describe('the figures', () => {
  it('the revenue’s: each with its change, what it was and its own currencies', async () => {
    await open('revenue');
    expect(page()).toContain('الإيراد12,345.67 دولار');
    expect(page()).toContain('أعلى بـ 23.5 بالمئة');
    expect(page()).toContain('كان 10,000.00 دولار');
    expect(page()).toContain('بعملاتها: 5,000.00 دولار · 65,000,000.00 ل.س');
    expect(page()).toContain('كما كان');
    // The doctors' paid shares stand beside, in no total.
    expect(page()).toContain('دُفع من حصص الأطباء في هذه المدة 777.00 دولار');
    expect(summary()).toBe(
      'من 01/11/2026 إلى 30/11/2026، مقارنةً بـالشهر الذي قبله (01/10 – 31/10).',
    );
  });

  it('no total is worked out: the table’s last line is the server’s figure', async () => {
    await open('revenue');
    const table = [...document.querySelectorAll('table')].find((t) =>
      t.textContent.includes('المجموع'),
    );
    const last = [...(table?.querySelectorAll('tr') ?? [])].at(-1)?.textContent;
    // 4,000.00 and 1,000.00 above it: a sum would say 5,000.00.
    expect(last).toContain('12,345.67');
    expect(last).toContain('9,988.77');
  });

  it('what was received stays in its currencies, and the check of where it went', async () => {
    await open('revenue');
    const check = one('[data-testid="reconciliation"]').textContent.replaceAll(
      /[\u2066-\u2069]/g,
      '',
    );
    expect(check).toContain('الحساب متطابق');
    expect(check).toContain('التحصيل على الفواتير9,988.77 دولار');
    expect(check).toContain('-0.74 دولار');
    expect(check).toContain('ما قُبض من المرضى10,020.03 دولار');
  });

  it('what does not add up is said first and shown', async () => {
    const { reconciliation: r } = REVENUE;
    const reconciliation = r && { ...r, ok: false, difference: m('1200') };
    await open('revenue', answering('revenue', { ...REVENUE, reconciliation }));
    expect(page()).toContain('المقبوض لا يساوي ما وُزّع منه');
    expect(one('[data-testid="reconciliation"]').textContent).toContain('فرق غير مفسَّر12.00');
  });

  it('what has no rate stays outside, named with its amount', async () => {
    await open(
      'revenue',
      answering('revenue', {
        ...REVENUE,
        unconverted: [{ figure: 'collected', amount: m('150000', 'TRY'), count: 3 }],
      }),
    );
    expect(page()).toContain('غير محوّل: التحصيل 1,500.00 ل.ت');
    expect(page()).toContain('3 حركات دون سعر صرف في يومها');
  });

  it('a long report says how much of it is here', async () => {
    await open('revenue', answering('revenue', { ...REVENUE, rowCount: 812 }));
    expect(page()).toContain('تظهر أول 2 من 812');
  });

  it('part of the clinic is said, unless the branch was chosen', async () => {
    await open(
      'revenue',
      answering('revenue', { ...REVENUE, coverage: { branches: 1, ofBranches: 2 } }),
    );
    expect(summary()).toContain('يشمل 1 من 2 من فروع العيادة.');
  });

  it('every report opens with its own', async () => {
    for (const key of Object.keys(REPORTS) as Key[]) {
      const api = await open(key);
      expect(document.querySelector('h1')?.textContent, key).not.toBe('');
      expect(asked(api, `/reports/${key}`), key).toHaveLength(1);
      expect(page(), key).not.toContain('تعذّر حساب التقرير');
      await closePage();
    }
  });
});

describe('the receivables, the expenses and the rounding', () => {
  it('a debt stays in its invoice’s currency, with no line that adds them', async () => {
    await open('receivables');
    expect(page()).toContain('على المرضى الآن999.00 دولار');
    expect(page()).toContain('لا يُطرح من الذمم');
    const table = one('table');
    expect(table.textContent).toContain('9,000,000.00 ل.س');
    expect(table.textContent).not.toContain('999.00');
    expect(summary()).toBe('حتى الآن، 02/12/2026 الساعة 10:40. لا مدة لهذا التقرير.');
    expect(document.querySelector('[aria-label="المدة"]')).toBeNull();
  });

  it('reception sees the lines without the clinic’s total', async () => {
    await open(
      'receivables',
      answering('receivables', { ...RECEIVABLES, figures: [], allowed: ['call'] }, 'receptionist'),
    );
    expect(page()).toContain(PATIENT_1);
    expect(page()).not.toContain('999.00');
    expect(hasButton(document, 'تصدير')).toBe(false);
  });

  it('the paid shares are beside the expenses, and a loss keeps its sign', async () => {
    await open('expenses');
    expect(page()).toContain('لا تدخل في المصاريف');
    await closePage();
    await open('rounding');
    expect(plain()).toContain('-3.20 دولار');
    expect(page()).toContain('فرق الصرف14.50 دولار');
  });
});

describe('the filters', () => {
  it('ask again, are kept as ids, and follow to the next report', async () => {
    const api = await open('revenue');
    await chooseOption(document.body, 'الفرع', 'فرع الشهباء');
    await chooseOption(document.body, 'الطبيب', DOCTOR_A);
    expect(asked(api, '/reports/revenue').at(-1)).toEqual({
      period: 'last_month',
      branchIds: SHAHBA,
      memberIds: DOC_A,
      groupBy: 'doctor',
    });
    const kept = Object.entries(localStorage).filter(([k]) => k.startsWith('shifa:reports:'));
    expect(kept).toHaveLength(1);
    expect(JSON.stringify(kept)).toContain(SHAHBA);
    // Ids, dates and codes: nothing a person reads.
    expect(JSON.stringify(kept)).not.toMatch(/\p{Script=Arabic}/u);
    await act(async () => {
      await routerOf().navigate({ to: '/reports/$key', params: { key: 'expenses' } });
    });
    await flush(100);
    // An expense has no doctor.
    expect(asked(api, '/reports/expenses')).toEqual([
      { period: 'last_month', branchIds: SHAHBA, groupBy: 'category' },
    ]);
    await click(buttonNamed(document, 'أعد التصفية الأصلية'));
    await flush(60);
    expect(asked(api, '/reports/expenses').at(-1)).toEqual({
      period: 'last_month',
      groupBy: 'category',
    });
  });

  it('a chosen period begins as the one on the page', async () => {
    const api = await open('revenue');
    await chooseOption(document.body, 'المدة', 'مدة مختارة');
    expect(asked(api, '/reports/revenue').at(-1)).toMatchObject({
      period: 'custom',
      from: '2026-11-01',
      to: '2026-11-30',
    });
  });

  it('«حسب» asks for another grouping', async () => {
    const api = await open('revenue');
    await click(buttonNamed(document, 'الخدمة'));
    await flush(60);
    expect(asked(api, '/reports/revenue').at(-1)).toMatchObject({ groupBy: 'service' });
  });

  it('a doctor held to their own patients has no doctor or branch to choose', async () => {
    const own = { ...FOLLOW_UPS, filters: { ...FOLLOW_UPS.filters, memberIds: [DOC_B] } };
    await open('follow_ups', answering('follow_ups', own, 'doctor'));
    const names = [...document.querySelectorAll('label')].map((l) => l.textContent);
    expect(names).toContain('المدة');
    expect(names).not.toContain('الطبيب');
    expect(names).not.toContain('الفرع');
  });

  it('a support session keeps nothing on the device', async () => {
    await open('revenue', reportsApi('support'));
    await click(buttonNamed(document, 'الخدمة'));
    await flush(60);
    expect(Object.keys(localStorage).filter((k) => k.startsWith('shifa:reports:'))).toEqual([]);
    expect(hasButton(document, 'تصدير')).toBe(false);
  });
});

describe('the attendance', () => {
  it('by the weekday and by how far ahead it was booked, from the same answer', async () => {
    const api = await open('appointments');
    expect(page()).toContain('خارج نسبة عدم الحضور');
    await click(buttonNamed(document, 'يوم الأسبوع'));
    expect(one('table').textContent).toContain(
      'السبتمحجوز21حضر15أُلغي3لم يحضر3نسبة عدم الحضور16.7 بالمئة',
    );
    await click(buttonNamed(document, 'كم سبق الحجز'));
    expect(one('table').textContent).toContain('قبل 4 إلى 7 أيام');
    expect(asked(api, '/reports/appointments')).toHaveLength(1);
  });
});

describe('the unbooked follow-ups', () => {
  it('are listed with their patient’s file, and nothing of the visit', async () => {
    const api = await open('follow_ups');
    await flush(60);
    expect(asked(api, '/reports/follow_ups/rows')).toEqual([
      { period: 'last_month', groupBy: 'doctor', rowsKey: 'unbooked' },
    ]);
    const list = one('[data-testid="unbooked"]');
    expect(list.textContent).toContain(PATIENT_2);
    expect(list.textContent).toContain('مضت 3 أيام');
    expect(list.querySelector('a')?.getAttribute('href')).toMatch(/^\/patients\/[0-9a-f-]{36}$/);
  });
});

describe('the drawers', () => {
  it('stand with their currencies side by side, those to look at first', async () => {
    await open('sessions');
    const table = () => one('table').textContent;
    expect(table()).toContain('ناقص 5.00 دولار');
    expect(table()).toContain('المتوقع 500.00 · المعدود 495.00');
    expect(table()).toContain(APPROVER);
    expect(table()).toContain('زائد 1.00 دولار');
    // Never a warning: a small difference needs no approval.
    expect(table()).toContain('دون موافقة');
    expect(table()).toContain('فيه حركة وصلت متأخرة');
    expect(one('table').querySelectorAll('tbody tr')).toHaveLength(2);
    await click(buttonNamed(document, 'كل الإغلاقات (3)'));
    expect(one('table').querySelectorAll('tbody tr')).toHaveLength(3);
    expect(table()).toContain('لا يلزم');
  });

  it('a support session prints no Z', async () => {
    await open('sessions', reportsApi('support'));
    expect(page()).not.toContain('تقرير Z');
  });
});

describe('«للاتصال»', () => {
  const calls = () => one('[data-testid="calls"]');
  const CALLS = `/reports/installments/${PLAN_1}/calls`;
  const log = async () => {
    await click(buttonNamed(document, `سجّل اتصالًا مع ${PATIENT_1}`));
    await flush(60);
  };
  const save = async () => {
    await click(buttonNamed(dialog(), 'حفظ'));
    await flush(80);
  };

  it('the oldest first with the phone and the last call', async () => {
    await open('installments');
    expect(calls().textContent).toContain('متأخر 40 يومًا');
    expect(calls().textContent).toContain('وعد أن يدفع 04/12 · 01/12');
    expect(calls().querySelector('a')?.getAttribute('href')).toBe('tel:+963930000123');
    expect(calls().textContent).toContain('دُفع 75.00 دولار من 200.00 دولار');
  });

  it('a call is written once and stays on its line, without asking for the report again', async () => {
    const api = reportsApi('receptionist');
    let down = true;
    api.answers[`/api${CALLS}`] = () =>
      down
        ? errorAnswer(503, 'service_unavailable')
        : json(201, {
            installmentId: PLAN_1,
            lastCall: { result: 'no_answer', promisedOn: null, at: NOW, byName: null },
          });
    await open('installments', api);
    await log();
    await save();
    expect(dialog().textContent).toContain('لم يصل التسجيل إلى الخادم');
    down = false;
    await save();
    expect(noDialog()).toBe(true);
    const sent = bodiesOf(api, CALLS) as { commandId: string; result: string }[];
    expect(sent).toHaveLength(2);
    expect(sent[0]).toEqual(sent[1]);
    expect(sent[0]?.result).toBe('no_answer');
    expect(calls().textContent).toContain('لم يرد · 02/12');
    expect(asked(api, '/reports/installments')).toHaveLength(1);
  });

  it('one paid meanwhile says so', async () => {
    const api = reportsApi();
    api.answers[`/api${CALLS}`] = () => errorAnswer(409, 'installment_paid');
    await open('installments', api);
    await log();
    await save();
    expect(dialog().textContent).toContain('دُفع هذا القسط');
    expect(buttonNamed(dialog(), 'حفظ').disabled).toBe(true);
  });

  it('a promise needs its day', async () => {
    await open('installments');
    await log();
    const promised = [...dialog().querySelectorAll<HTMLElement>('[role="radio"]')][0];
    await click(promised as Element);
    expect(buttonNamed(dialog(), 'حفظ').disabled).toBe(true);
  });

  it('is not for whoever only reads', async () => {
    const reads = answering('installments', { ...INSTALLMENTS, allowed: [] }, 'doctor');
    await open('installments', reads);
    expect(calls().textContent).not.toContain('سجّل اتصالًا');
    await closePage();
    await open('installments', reportsApi('support'));
    expect(calls().textContent).not.toContain('سجّل اتصالًا');
  });
});

describe('what the server refuses', () => {
  const refused = async (status: number, code: string, member: Member = 'owner') => {
    const api = reportsApi(member);
    api.answers['/api/reports/revenue'] = () => errorAnswer(status, code);
    await open('revenue', api);
    return api;
  };

  it('a report that is not the reader’s has no filters and no retry', async () => {
    await refused(403, 'forbidden', 'receptionist');
    expect(page()).toContain('هذا التقرير غير مفتوح لك');
    expect(document.querySelector('[data-testid="report-summary"]')).toBeNull();
    expect(hasButton(document, 'أعد المحاولة')).toBe(false);
  });

  it.each([
    [503, 'report_timeout', 'التقرير أطول من أن يُحسب الآن'],
    [429, 'rate_limited', 'طلبات كثيرة في وقت قصير'],
    [500, 'internal', 'تعذّر حساب التقرير'],
  ])('%i %s', async (status, code, title) => {
    const api = await refused(status, code);
    expect(page()).toContain(title);
    // Asked once: a heavy report is never repeated by itself.
    expect(asked(api, '/reports/revenue')).toHaveLength(1);
    api.answers['/api/reports/revenue'] = () => json(200, REVENUE);
    await click(buttonNamed(document, 'أعد المحاولة'));
    await flush(80);
    expect(page()).toContain('12,345.67');
  });

  it('an empty report keeps its filters', async () => {
    const zero = { money: m('0') };
    await open(
      'revenue',
      answering('revenue', {
        ...REVENUE,
        figures: REVENUE.figures.map((f) => ({ ...f, value: zero, own: [] })),
        groups: [],
        rowCount: 0,
        doctorPayouts: null,
      }),
    );
    expect(page()).toContain('لا بيانات في هذه المدة');
    expect(buttonNamed(document, 'تصدير').disabled).toBe(true);
    expect(summary()).toContain('01/11/2026');
  });

  it('no connection: the report stays, and what needs the server is off', async () => {
    await open('installments');
    await act(async () => {
      onlineManager.setOnline(false);
      await Promise.resolve();
    });
    await flush(30);
    expect(page()).toContain('التقرير كما وصل 10:40');
    expect(buttonNamed(document, 'تصدير').disabled).toBe(true);
    expect(hasButton(document, `سجّل اتصالًا مع ${PATIENT_1}`)).toBe(false);
    expect(page()).toContain('888.00');
  });

  it('an unknown report goes to the home', async () => {
    await openPage(reportsApi(), '/reports/nothing');
    expect(routerOf().state.location.pathname).toBe('/reports');
  });
});
