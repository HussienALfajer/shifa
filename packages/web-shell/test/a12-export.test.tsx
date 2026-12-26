// «تصدير بيانات العيادة» (slice A-12-06; drawing `A12Export`; spec A-12 criteria 31–42, 59, 60): who
// has the page, each state of an export, and the start with its password and code.
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { radioNamed } from './a04-book-support.tsx';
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
import {
  EXPORT_API,
  EXPORT_PAGE,
  type ExportPage,
  exportApi,
  exportPage,
  JOB_ID,
  job,
  OTHER_OWNER,
} from './a12-export-support.ts';
import { memberAs } from './a12-reporting-api.ts';
import { at, ID, NOW } from './a12-reporting-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

/** The server's list holds more than the page's own rule knows. */
const EASY_REFUSED = () =>
  errorAnswer(400, 'validation_failed', {
    details: [{ path: 'body.archivePassword', code: 'custom', reason: 'archive_password_easy' }],
  });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(NOW) });
});
afterEach(async () => {
  await closePage();
  localStorage.clear();
  sessionStorage.clear();
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

const text = () => document.body.textContent;
const path = () => routerOf().state.location.pathname;
const open = async (page: Partial<ExportPage> = {}, api = exportApi(exportPage(page))) => {
  await openPage(api, EXPORT_PAGE);
  return api;
};
const card = () => one('[data-testid="export-job"]').textContent;
const asks = (api: FakeApi) => api.calls.filter((c) => c === `GET ${EXPORT_API}`).length;

describe('who has the page', () => {
  it('an owner, from the clinic’s settings', async () => {
    const api = exportApi();
    await openPage(api, '/settings');
    await click(one('a[href="/settings/export"]'));
    await flush(100);
    expect(document.querySelector('h1')?.textContent).toBe('تصدير بيانات العيادة');
    expect(asks(api)).toBe(1);
  });

  it('no other member and no support session, and neither asks for anything', async () => {
    for (const [member, words] of [
      ['accountant', 'التصدير الكامل للمالك وحده'],
      ['support', 'التصدير الكامل مغلق على الدعم'],
    ] as const) {
      const api = exportApi(exportPage(), memberAs(member));
      if (member === 'support')
        api.session = {
          ...memberAs('support'),
          permissions: [...memberAs('support').permissions, 'clinic.export'],
        };
      await open({}, api);
      expect(text()).toContain(words);
      expect(api.calls.filter((c) => c.includes(EXPORT_API))).toEqual([]);
      await closePage();
    }
  });

  it('refused, lost, and without a connection', async () => {
    for (const [answer, words] of [
      [errorAnswer(403, 'forbidden'), 'التصدير الكامل للمالك وحده'],
      [errorAnswer(500, 'internal'), 'تعذّر فتح الصفحة'],
    ] as const) {
      const api = exportApi();
      api.answers[EXPORT_API] = () => answer.clone();
      await open({}, api);
      expect(text()).toContain(words);
      await closePage();
    }
    await open();
    await act(async () => {
      onlineManager.setOnline(false);
      await Promise.resolve();
    });
    expect(text()).toContain('البدء والتنزيل يحتاجان اتصالًا');
    expect(buttonNamed(document, 'ابدأ التصدير').disabled).toBe(true);
  });
});

describe('before it starts', () => {
  it('says what it holds and how large it will be, with the files and without', async () => {
    await open();
    expect(text()).toContain('الزيارات والوصفات والتقارير الطبية');
    expect(text()).toContain('الحجم المتوقع: نحو 548 ميغابايت في 3 أجزاء');
    await click(radioNamed(document, 'دون الملفات'));
    expect(text()).toContain('الحجم المتوقع: نحو 9 ميغابايت في جزء واحد');
    expect(text()).toContain('لم تُصدَّر بيانات العيادة من قبل');
  });

  it('says when clinical content is outside it, and a clinic without files chooses nothing', async () => {
    await open({ contents: { clinical: false, hasFiles: false } });
    expect(text()).toContain('السجل الطبي خارج هذا التصدير');
    expect(text()).toContain('ناقص: الزيارات والوصفات والتقارير الطبية');
    expect(document.querySelector('[role="radio"]')).toBeNull();
  });

  it('one a day: says when the next may start', async () => {
    await open({
      nextAllowedAt: '2026-12-02T21:00:00.000Z',
      log: [job('deleted', { endedAt: at('09:40', '2026-12-02') })],
    });
    expect(text()).toContain('صُدّرت البيانات اليوم');
    expect(buttonNamed(document, 'ابدأ التصدير').disabled).toBe(true);
    // Its parts went today: the page says so too.
    expect(card()).toContain('حُذفت الأجزاء. السجل باقٍ');
  });

  it('the list says who, what and what became of it', async () => {
    await open({
      log: [
        job('expired', {
          id: ID(610),
          startedBy: OTHER_OWNER,
          startedAt: '2026-09-02T15:20:00.000Z',
          endedAt: '2026-09-05T15:30:00.000Z',
          withFiles: false,
        }),
      ],
    });
    const line = one('[data-testid="export-log"]').textContent;
    expect(line).toContain(OTHER_OWNER.name);
    expect(line).toContain('دون الملفات · جزء واحد');
    expect(line).toContain('لم يُنزَّل · انتهت مدته');
    // Long ago: no card of its own.
    expect(document.querySelector('[data-testid="export-job"]')).toBeNull();
  });
});

describe('the start', () => {
  const passwords = () => field(dialog(), 'كلمة المرور');
  const repeat = () => field(dialog(), 'أعد كتابتها');
  const next = () => buttonNamed(dialog(), 'التالي');
  const toCode = async (api: FakeApi, password: string | null = null) => {
    await open({}, api);
    await click(buttonNamed(document, 'ابدأ التصدير'));
    if (password === null) await click(buttonNamed(dialog(), 'اقترح كلمة قوية'));
    else await type(passwords(), password);
    const chosen = passwords().value;
    await type(repeat(), chosen);
    await click(next());
    await type(field(dialog(), 'كلمة مرور حسابك'), 'synthetic-only');
    return chosen;
  };
  const code = () => one('input[autocomplete="one-time-code"]', dialog()) as HTMLInputElement;
  const go = () => buttonNamed(dialog(), 'ابدأ التصدير');

  it('refuses a short password, Arabic letters and two that differ', async () => {
    await open();
    await click(buttonNamed(document, 'ابدأ التصدير'));
    await type(passwords(), 'كلمة مرور طويلة');
    expect(dialog().textContent).toContain('استعمل حروف لوحة المفاتيح الإنكليزية');
    await type(passwords(), 'jasmine');
    await type(repeat(), 'jasmine');
    expect(next().disabled).toBe(true);
    // Long enough and still the first a guesser tries (A-12-04).
    await type(passwords(), '111111111111');
    await type(repeat(), '111111111111');
    await act(async () => {
      passwords().dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      await Promise.resolve();
    });
    expect(dialog().textContent).toContain('سهلة التخمين');
    expect(next().disabled).toBe(true);
    await type(passwords(), 'jasmine-2026-aleppo');
    await type(repeat(), 'jasmine-2026-alepo!');
    expect(dialog().textContent).toContain('لا تطابق الكلمة الأولى');
    expect(next().disabled).toBe(true);
    await type(repeat(), 'jasmine-2026-aleppo');
    expect(next().disabled).toBe(false);
  });

  it('the suggested password comes from the secure source and goes nowhere before the start', async () => {
    const random = vi.spyOn(crypto, 'getRandomValues');
    const said = [vi.spyOn(console, 'log'), vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')];
    const unsafe = vi.spyOn(Math, 'random');
    const api = exportApi();
    await open({}, api);
    await click(buttonNamed(document, 'ابدأ التصدير'));
    const [drawn, rolled] = [random.mock.calls.length, unsafe.mock.calls.length];
    await click(buttonNamed(dialog(), 'اقترح كلمة قوية'));
    expect(random.mock.calls.length).toBeGreaterThanOrEqual(drawn + 8);
    expect(unsafe.mock.calls.length).toBe(rolled);
    const chosen = passwords().value;
    expect(chosen).toMatch(/^[a-z]+-\d{4}(-[a-z]+){5}-\d{4}$/);
    await type(repeat(), chosen);
    await click(next());
    await type(field(dialog(), 'كلمة مرور حسابك'), 'synthetic-only');
    await type(code(), '123456');
    const everywhere = () =>
      [
        JSON.stringify(api.bodies),
        JSON.stringify(api.requested),
        ...[localStorage, sessionStorage].map((s) => JSON.stringify(Object.entries(s))),
        location.href,
        JSON.stringify(routerOf().state.location),
        ...said.flatMap((s) => s.mock.calls.map((c) => c.map(String).join())),
      ].join();
    expect(everywhere()).not.toContain(chosen);
    await click(go());
    await flush(100);
    expect(bodiesOf(api, '/clinic/exports')).toEqual([
      {
        commandId: expect.any(String) as string,
        withFiles: true,
        archivePassword: chosen,
        password: 'synthetic-only',
        code: '123456',
      },
    ]);
    // Sent once, and kept nowhere after it.
    api.bodies = {};
    expect(everywhere()).not.toContain(chosen);
    expect(noDialog()).toBe(true);
    vi.restoreAllMocks();
  });

  it('two suggestions differ, and one follows no other', async () => {
    await open();
    await click(buttonNamed(document, 'ابدأ التصدير'));
    await click(buttonNamed(dialog(), 'اقترح كلمة قوية'));
    const first = passwords().value;
    await click(buttonNamed(dialog(), 'اقترح غيرها'));
    expect(passwords().value).not.toBe(first);
    expect(repeat().value).toBe('');
  });

  it('a wrong code and a wrong password are said at their field, with what is left', async () => {
    const api = exportApi();
    const answers = [
      () => errorAnswer(401, 'invalid_code', { attemptsLeft: 4 }),
      () => errorAnswer(401, 'invalid_credentials', { attemptsLeft: 3 }),
    ];
    const page = api.answers[EXPORT_API] as (b: unknown, u: URL) => Response;
    api.answers[EXPORT_API] = (body, url) =>
      body === undefined ? page(body, url) : (answers.shift() as () => Response)();
    await toCode(api);
    await type(code(), '111111');
    await click(go());
    await flush(100);
    expect(dialog().textContent).toContain('الرمز غير صحيح أو انتهت مدته. بقيت 4 محاولات.');
    expect(code().value).toBe('');
    // Still signed in: the 401 answered the request, not the session.
    expect(path()).toBe(EXPORT_PAGE);
    await type(code(), '222222');
    await click(go());
    await flush(100);
    expect(dialog().textContent).toContain('كلمة المرور غير صحيحة. بقيت 3 محاولات.');
  });

  it('a lock counts down and a lost answer keeps the command', async () => {
    const api = exportApi();
    const answers = [
      () => errorAnswer(503, 'unavailable'),
      () => errorAnswer(429, 'mfa_locked', { until: at('11:30') }),
    ];
    const page = api.answers[EXPORT_API] as (b: unknown, u: URL) => Response;
    api.answers[EXPORT_API] = (body, url) =>
      body === undefined ? page(body, url) : (answers.shift() as () => Response)();
    await toCode(api);
    await type(code(), '111111');
    await click(go());
    await flush(100);
    expect(dialog().textContent).toContain('ولن يبدأ مرتين');
    await type(code(), '222222');
    await click(go());
    await flush(100);
    expect(one('[data-testid="lock"]', dialog()).textContent).toContain('رموز خاطئة كثيرة');
    const ids = (bodiesOf(api, '/clinic/exports') as { commandId: string }[]).map(
      (b) => b.commandId,
    );
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(1);
  });

  it('a password the server knows from its list is said, and another may be chosen', async () => {
    const api = exportApi();
    const page = api.answers[EXPORT_API] as (b: unknown, u: URL) => Response;
    api.answers[EXPORT_API] = (body, url) =>
      body === undefined ? page(body, url) : EASY_REFUSED();
    await toCode(api);
    await type(code(), '111111');
    await click(go());
    await flush(100);
    // Back where it can be put right, said of the field itself.
    const refused = passwords();
    expect(refused.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(refused);
    expect(dialog().textContent).toContain('سهلة التخمين');
    expect(buttonNamed(dialog(), 'التالي').disabled).toBe(true);
    await type(refused, 'olive press, spring 27');
    expect(dialog().textContent).not.toContain('سهلة التخمين');
  });

  it('a double press starts one', async () => {
    const api = exportApi();
    await toCode(api);
    await type(code(), '123456');
    const press = go();
    press.click();
    press.click();
    await flush(100);
    expect(bodiesOf(api, '/clinic/exports')).toHaveLength(1);
  });
});

describe('an export', () => {
  it('waits its turn and says how many come first', async () => {
    await open({ current: job('waiting') });
    expect(card()).toContain('أمامه تصدير واحد');
    expect(hasButton(document, 'ابدأ التصدير')).toBe(false);
  });

  it('runs step by step, and is stopped after a question', async () => {
    const api = await open({ current: job('running') });
    expect(one('[role="progressbar"]').getAttribute('aria-valuenow')).toBe('46');
    expect(card()).toContain('الملفات: 812 من 1,904');
    api.answers[`${EXPORT_API}/${JOB_ID}`] = () => json(200, job('deleted'));
    await click(buttonNamed(document, 'أوقف التصدير'));
    expect(api.calls).not.toContain(`DELETE ${EXPORT_API}/${JOB_ID}`);
    api.answers[EXPORT_API] = () => json(200, exportPage());
    await click(buttonNamed(document, 'أوقفه'));
    await flush(150);
    expect(api.calls).toContain(`DELETE ${EXPORT_API}/${JOB_ID}`);
    expect(hasButton(document, 'ابدأ التصدير')).toBe(true);
  });

  it('ready since an earlier day leaves room for the next one; of today it does not', async () => {
    await open({ current: job('ready'), contents: { clinical: false, hasFiles: true } });
    expect(buttonNamed(document, 'ابدأ التصدير').disabled).toBe(false);
    expect(text()).toContain('السجل الطبي خارج هذا التصدير');
    await closePage();
    await open({ current: job('ready'), nextAllowedAt: '2026-12-02T21:00:00.000Z' });
    expect(hasButton(document, 'ابدأ التصدير')).toBe(false);
  });

  it('that is not in the clinic of now is never said to be deleted', async () => {
    const api = await open({ current: job('ready') });
    api.answers[`${EXPORT_API}/${JOB_ID}`] = () => errorAnswer(404, 'not_found');
    await click(buttonNamed(document, 'حذف الآن'));
    await click(buttonNamed(document, 'احذف الأجزاء'));
    await flush(100);
    expect(text()).toContain('لم نجد هذا التصدير في العيادة المفتوحة الآن');
  });

  it('a new beginning that is refused says why', async () => {
    const api = await open({ current: job('stopped') });
    const answers = [
      () => errorAnswer(403, 'forbidden'),
      () => errorAnswer(409, 'export_running'),
      () => errorAnswer(500, 'internal'),
      EASY_REFUSED,
    ];
    api.answers[`${EXPORT_API}/${JOB_ID}/restart`] = () => (answers.shift() as () => Response)();
    await type(field(document.body, 'كلمة مرور الأرشيف'), 'jasmine-2026-aleppo');
    const said = ['بعد تغيّر صلاحياته', 'تصدير آخر يعمل الآن', 'لم يصل الرد', 'سهلة التخمين'];
    for (const words of said) {
      await click(buttonNamed(document, 'ابدأ من جديد'));
      await flush(100);
      expect(card()).toContain(words);
    }
  });

  it('stopped begins again with the password, by its starter alone', async () => {
    const api = await open({ current: job('stopped') });
    const again = `${EXPORT_API}/${JOB_ID}/restart`;
    api.answers[again] = () => json(202, job('running'));
    expect(buttonNamed(document, 'ابدأ من جديد').disabled).toBe(true);
    await type(field(document.body, 'كلمة مرور الأرشيف'), 'jasmine-2026-aleppo');
    api.answers[EXPORT_API] = () => json(200, exportPage({ current: job('running') }));
    await click(buttonNamed(document, 'ابدأ من جديد'));
    await flush(100);
    expect(bodiesOf(api, `/clinic/exports/${JOB_ID}/restart`)).toEqual([
      { archivePassword: 'jasmine-2026-aleppo' },
    ]);
    expect(card()).toContain('يُجهَّز التصدير');
    await closePage();
    await open({
      current: job('stopped', { mine: false, startedBy: OTHER_OWNER, allowed: ['cancel'] }),
    });
    expect(card()).toContain('يبدأه من جديد من بدأه');
    expect(hasButton(document, 'ألغِ هذا التصدير')).toBe(true);
    await closePage();
    await open({ current: job('stopped', { allowed: ['cancel'] }) });
    expect(card()).toContain('مضى يوم على بدئه');
  });

  it('of another owner is read and deleted, never downloaded', async () => {
    const api = await open({
      current: job('ready', { mine: false, startedBy: OTHER_OWNER, allowed: ['delete'] }),
    });
    expect(text()).toContain(`بدأ هذا التصدير من حساب ${OTHER_OWNER.name}`);
    expect(document.querySelectorAll('[data-testid="export-part"]')).toHaveLength(3);
    expect([...document.querySelectorAll('[data-testid="export-part"] button')]).toEqual([]);
    api.answers[`${EXPORT_API}/${JOB_ID}`] = () => errorAnswer(500, 'internal');
    await click(buttonNamed(document, 'حذف الآن'));
    await click(buttonNamed(document, 'احذف الأجزاء'));
    await flush(100);
    expect(text()).toContain('لم يُنفَّذ. أعد المحاولة.');
  });

  it('that failed says nothing was counted, and another may start', async () => {
    await open({ log: [job('failed')] });
    expect(card()).toContain('ولا يُحسب من حدّ اليوم');
    expect(buttonNamed(document, 'ابدأ التصدير').disabled).toBe(false);
  });
});
