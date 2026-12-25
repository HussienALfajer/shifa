// «واتساب العيادة» (slice A-09-05; drawing `A09WhatsApp`; spec A-09 criteria 13, 14, 19, 33, 34, 46, 48,
// 49): linking with the risk text and the QR, each state and what may be done in it, unlinking,
// resuming, the trial, and what a support session never sees.
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
} from './a05d-support.ts';
import {
  a09Api,
  ago,
  ahead,
  hurry,
  onPhone,
  QR_VALUE,
  qr,
  type State,
  traces,
  trial,
  WHATSAPP,
  whatsapp,
} from './a09-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

const PAGE = '/settings/whatsapp';
const LINK = `${WHATSAPP}/link`;

afterEach(async () => {
  await closePage();
  vi.unstubAllGlobals();
});

const words = () => document.body.textContent;
const box = (label: string) => {
  const found = [...document.querySelectorAll('label')].find((l) => l.textContent.includes(label));
  if (!found) throw new Error(`no checkbox ${label}`);
  return found;
};

/** A server that keeps one clinic's state, as linking moves it. */
function serving(first: State): { api: FakeApi; now: (next: State) => void } {
  let state = first;
  const api = a09Api();
  api.answers[WHATSAPP] = (body) =>
    body === undefined
      ? json(200, state)
      : json(200, { whatsapp: (state = whatsapp('not_linked')), movedToTasks: 6 });
  api.answers[LINK] = (body) => {
    state = whatsapp((body as { riskVersion?: number }).riskVersion ? 'scanning' : 'not_linked');
    return json(200, state);
  };
  return {
    api,
    now: (next) => {
      state = next;
    },
  };
}

async function toQr(api: FakeApi) {
  await openPage(api, PAGE);
  await click(buttonNamed(document, 'ابدأ الربط'));
  await flush(20);
  await click(box('قرأت هذا وأتحمّل مسؤولية الرقم'));
  await click(buttonNamed(document, 'أوافق، أظهر الرمز'));
  await flush(50);
}

describe('linking the clinic’s number', () => {
  it('asks to accept the risk text, and sends the version that was read (criterion 13)', async () => {
    const { api } = serving(whatsapp('not_linked'));
    await openPage(api, PAGE);
    expect(words()).toContain('لم يُربط رقم بعد');
    expect(words()).toContain('جهّز هذه قبل الربط');
    await click(buttonNamed(document, 'ابدأ الربط'));
    await flush(20);
    expect(words()).toContain('قد يحظر واتساب هذا الرقم.');
    expect(words()).toContain('نسخة النص 3');
    expect(buttonNamed(document, 'أوافق، أظهر الرمز').disabled).toBe(true);
    await click(box('قرأت هذا وأتحمّل مسؤولية الرقم'));
    await click(buttonNamed(document, 'أوافق، أظهر الرمز'));
    await flush(50);
    expect(bodiesOf(api, '/messaging/whatsapp/link')).toEqual([
      { commandId: expect.any(String) as string, riskVersion: 3, replace: false },
    ]);
    expect(document.querySelector('[role="img"][aria-label="رمز ربط واتساب"]')).not.toBeNull();
    expect(words()).toContain('ننتظر المسح');
  });

  it('a text changed meanwhile is read and accepted again', async () => {
    const { api } = serving(whatsapp('not_linked'));
    api.answers[LINK] = () => errorAnswer(409, 'risk_changed');
    await toQr(api);
    expect(words()).toContain('تغيّر هذا النص.');
    expect(buttonNamed(document, 'أوافق، أظهر الرمز').disabled).toBe(true);
  });

  it('keeps the QR nowhere but on the page, and drops it once scanned (criterion 34)', async () => {
    hurry();
    const { api, now } = serving(whatsapp('not_linked'));
    const reads: string[] = [];
    let scanned = false;
    api.answers[`${WHATSAPP}/qr`] = () => {
      reads.push('qr');
      return scanned
        ? json(200, qr({ value: null, renewsAt: null }))
        : json(200, qr({ renewsAt: ahead(0.05) }));
    };
    await toQr(api);
    const shape = () => one('[role="img"][aria-label="رمز ربط واتساب"]').innerHTML;
    const ofCode = shape();
    expect(traces()).not.toContain(QR_VALUE);
    expect(words()).not.toContain(QR_VALUE);
    await flush(150);
    expect(reads.length).toBeGreaterThan(1);
    scanned = true;
    now(whatsapp('linking'));
    await flush(300);
    expect(words()).toContain('مُسح الرمز. جارٍ الربط');
    expect(shape()).not.toBe(ofCode);
    const after = reads.length;
    now(whatsapp('linked'));
    await flush(300);
    expect(reads).toHaveLength(after);
    expect(words()).toContain('رُبط الرقم');
    expect(words()).toContain('لا يصل شيء لمريض قبل أن يراسل رقم العيادة');
  });

  it('a code nobody scanned stops, and only the owner asks for another', async () => {
    const { api } = serving(whatsapp('not_linked'));
    let expired = true;
    api.answers[`${WHATSAPP}/qr`] = () =>
      expired ? errorAnswer(409, 'scan_expired') : json(200, qr());
    await toQr(api);
    expect(words()).toContain('توقف التجديد لأن أحدًا لم يمسح الرمز خلال 5 دقائق.');
    const asked = api.calls.filter((c) => c.endsWith('/qr')).length;
    await flush(60);
    expect(api.calls.filter((c) => c.endsWith('/qr'))).toHaveLength(asked);
    expired = false;
    await click(buttonNamed(document, 'أظهر رمزًا جديدًا'));
    await flush(50);
    expect(words()).toContain('ننتظر المسح');
    expect(bodiesOf(api, '/messaging/whatsapp/link')).toHaveLength(2);
  });

  it('stops asking for a code once the page is left', async () => {
    hurry();
    const { api } = serving(whatsapp('scanning'));
    api.answers[`${WHATSAPP}/qr`] = () => json(200, qr({ renewsAt: ahead(0.01) }));
    await openPage(api, PAGE);
    await flush(50);
    await closePage();
    const asked = api.calls.filter((c) => c.endsWith('/qr')).length;
    expect(asked).toBeGreaterThan(0);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(api.calls.filter((c) => c.endsWith('/qr'))).toHaveLength(asked);
  });

  it('on a phone says to open the page elsewhere, and the link can be stopped', async () => {
    onPhone();
    const { api } = serving(whatsapp('scanning'));
    await openPage(api, PAGE);
    expect(words()).toContain('افتح هذه الصفحة على جهاز آخر');
    await click(buttonNamed(document, 'أوقف الربط'));
    await flush(30);
    expect(bodiesOf(api, '/messaging/whatsapp/link')).toEqual([{ expectVersion: 7 }]);
    expect(words()).toContain('لم يُربط رقم بعد');
  });
});

describe('how the number stands', () => {
  const CASES: [State['state'], Partial<State>, string, string[], string[]][] = [
    ['linked', {}, 'واتساب يعمل', ['جرّب على رقمي', 'اربط رقمًا آخر', 'فكّ الربط'], []],
    [
      'linked',
      { unseenDays: 12, lastSeenAt: ago(17_300) },
      'لم يظهر هاتف العيادة منذ 12 يومًا',
      ['فكّ الربط'],
      ['استأنف الإرسال'],
    ],
    [
      'unlinked_by_phone',
      {},
      'انفكّ الربط من الهاتف',
      ['اربط الرقم من جديد', 'فكّ الربط'],
      ['جرّب على رقمي'],
    ],
    ['paused', {}, 'أوقفنا الإرسال 24 ساعة', ['استأنف الإرسال'], ['جرّب على رقمي']],
    ['awaiting_resume', {}, 'انتهت 24 ساعة، والإرسال ما زال موقوفًا', ['استأنف الإرسال'], []],
    ['gateway_down', {}, 'خدمة الإرسال متوقفة عندنا', ['فكّ الربط'], ['استأنف الإرسال']],
    [
      'stopped_by_platform',
      { cause: { at: ago(60), kind: 'platform', note: 'رسائل إعلانية' } },
      'السبب: رسائل إعلانية',
      [],
      ['استأنف الإرسال', 'اربط رقمًا آخر', 'فكّ الربط'],
    ],
    ['not_included', {}, 'واتساب غير مشمول في اشتراك العيادة', [], ['ابدأ الربط', 'فكّ الربط']],
  ];

  it.each(CASES)('%s %j', async (state, extra, says, has, hasNot) => {
    const { api } = serving(whatsapp(state, extra));
    await openPage(api, PAGE);
    expect(words()).toContain(says);
    for (const name of has) expect(hasButton(document, name)).toBe(true);
    for (const name of hasNot) expect(hasButton(document, name)).toBe(false);
  });

  it('counts who turned reminders on, of the active patients (criterion 49)', async () => {
    const { api } = serving(whatsapp());
    await openPage(api, PAGE);
    expect(one('[data-testid="opt-ins"]').textContent).toContain('214');
    expect(one('[data-testid="opt-ins"]').textContent).toContain('1310');
  });

  it('while paused nothing resumes; after it the owner confirms two things', async () => {
    const { api, now } = serving(whatsapp('paused'));
    await openPage(api, PAGE);
    expect(buttonNamed(document, 'استأنف الإرسال').disabled).toBe(true);
    await closePage();
    now(whatsapp('awaiting_resume'));
    let refuse = true;
    api.answers[`${WHATSAPP}/resume`] = () =>
      refuse
        ? errorAnswer(409, 'still_paused', { until: ahead(30) })
        : json(200, whatsapp('linked'));
    await openPage(api, PAGE);
    await click(buttonNamed(document, 'استأنف الإرسال'));
    const go = () => buttonNamed(dialog(), 'استأنف الإرسال');
    expect(go().disabled).toBe(true);
    await click(box('لا تظهر فيه رسالة تحذير أو حظر'));
    expect(go().disabled).toBe(true);
    await click(box('أستطيع إرسال رسالة منه إلى هاتفي'));
    await click(go());
    await flush(30);
    expect(dialog().textContent).toContain('لم تنتهِ 24 ساعة بعد');
    refuse = false;
    await click(go());
    await flush(30);
    expect(noDialog()).toBe(true);
    expect(words()).toContain('عاد الإرسال.');
  });

  it('says what unlinking does, then does it with the version read (criterion 14)', async () => {
    const { api } = serving(whatsapp());
    await openPage(api, PAGE);
    await click(buttonNamed(document, 'فكّ الربط'));
    expect(dialog().textContent).toContain('214');
    await click(buttonNamed(dialog(), 'فكّ الربط'));
    await flush(30);
    expect(bodiesOf(api, '/messaging/whatsapp')).toEqual([{ expectVersion: 7 }]);
    expect(words()).toContain('فُكّ الربط.');
    expect(words()).toContain('لم يُربط رقم بعد');
  });

  it('a state changed elsewhere stays in the dialog and is read again', async () => {
    const { api } = serving(whatsapp());
    let reads = 0;
    api.answers[WHATSAPP] = (body) => {
      if (body !== undefined) return errorAnswer(409, 'stale');
      reads += 1;
      return json(200, whatsapp());
    };
    await openPage(api, PAGE);
    await click(buttonNamed(document, 'فكّ الربط'));
    const before = reads;
    await click(buttonNamed(dialog(), 'فكّ الربط'));
    await flush(30);
    expect(dialog().textContent).toContain('تغيّرت الحالة في مكان آخر');
    expect(reads).toBeGreaterThan(before);
  });

  it('another number is asked for with `replace`', async () => {
    const { api } = serving(whatsapp());
    await openPage(api, PAGE);
    await click(buttonNamed(document, 'اربط رقمًا آخر'));
    expect(dialog().textContent).toContain('214');
    await click(buttonNamed(dialog(), 'تابع إلى رقم آخر'));
    await flush(30);
    await click(box('قرأت هذا وأتحمّل مسؤولية الرقم'));
    await click(buttonNamed(document, 'أوافق، أظهر الرمز'));
    await flush(30);
    expect(bodiesOf(api, '/messaging/whatsapp/link')).toMatchObject([{ replace: true }]);
  });
});

describe('the trial on the owner’s own phone (criterion 48)', () => {
  it('waits for the owner’s message, then shows the one that came back', async () => {
    hurry();
    const { api } = serving(whatsapp());
    let state: 'waiting_opt_in' | 'sending' | 'delivered' = 'waiting_opt_in';
    api.answers[`${WHATSAPP}/test`] = () => json(201, trial());
    api.answers[`${WHATSAPP}/test/${trial().id}`] = () => json(200, trial(state));
    await openPage(api, PAGE);
    await click(buttonNamed(document, 'جرّب على رقمي'));
    await flush(30);
    expect(dialog().querySelector('[aria-label="رمز مراسلة العيادة"]')).not.toBeNull();
    expect(dialog().textContent).toContain('ننتظر رسالتك.');
    state = 'delivered';
    await flush(150);
    expect(noDialog()).toBe(true);
    expect(words()).toContain('وصلت رسالة التجربة إلى');
    expect(words()).toContain(trial().text);
    expect(api.bodies[`${WHATSAPP}/test`]).toHaveLength(1);
  });

  it('on a phone opens WhatsApp itself with the word already written', async () => {
    onPhone();
    const opened = vi.fn();
    vi.stubGlobal('open', opened);
    const { api } = serving(whatsapp());
    api.answers[`${WHATSAPP}/test`] = () => json(201, trial());
    api.answers[`${WHATSAPP}/test/${trial().id}`] = () => json(200, trial());
    await openPage(api, PAGE);
    await click(buttonNamed(document, 'جرّب على رقمي'));
    await flush(30);
    await click(buttonNamed(dialog(), 'راسل العيادة بواتساب'));
    expect(decodeURIComponent(String(opened.mock.calls[0]?.[0]))).toContain('اشتراك');
  });

  it('too many trials in an hour are refused in words', async () => {
    const { api } = serving(whatsapp());
    api.answers[`${WHATSAPP}/test`] = () => errorAnswer(429, 'rate_limited');
    await openPage(api, PAGE);
    await click(buttonNamed(document, 'جرّب على رقمي'));
    await flush(30);
    expect(dialog().textContent).toContain('جرّبت كثيرًا.');
  });
});

describe('who sees it', () => {
  it('a support session sees the state, and never asks for the QR (criterion 46)', async () => {
    const api = a09Api('support');
    api.answers[WHATSAPP] = () =>
      json(200, whatsapp('scanning', { allowed: [], phoneMasked: null }));
    await openPage(api, PAGE);
    expect(words()).toContain('المالك يربط الرقم الآن. الرمز يظهر له وحده.');
    expect(api.calls.some((c) => c.endsWith('/qr'))).toBe(false);
    expect(hasButton(document, 'أوقف الربط')).toBe(false);
  });

  it('a member who is no owner is told whose page it is, and nothing is read', async () => {
    const api = a09Api('reception');
    await openPage(api, PAGE);
    expect(words()).toContain('واتساب العيادة لمالكها وحده');
    expect(api.calls).not.toContain('GET /api/messaging/whatsapp');
  });

  it('offline keeps what was read and lets nothing be asked', async () => {
    const { api } = serving(whatsapp());
    await openPage(api, PAGE);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await act(async () => {
      globalThis.dispatchEvent(new Event('offline'));
      await Promise.resolve();
    });
    expect(words()).toContain('ترى آخر حالة وصلت');
    expect(buttonNamed(document, 'فكّ الربط').disabled).toBe(true);
    vi.restoreAllMocks();
  });

  it('a failed read says so and reads again', async () => {
    const { api } = serving(whatsapp());
    const good = api.answers[WHATSAPP];
    api.answers[WHATSAPP] = () => errorAnswer(500, 'internal');
    await openPage(api, PAGE);
    expect(words()).toContain('تعذّرت قراءة حالة واتساب');
    if (good) api.answers[WHATSAPP] = good;
    await click(buttonNamed(document, 'إعادة المحاولة'));
    await flush(30);
    expect(words()).toContain('واتساب يعمل');
  });
});
