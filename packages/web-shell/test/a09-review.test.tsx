// What the reviews of slice A-09-05 found, each kept from coming back: the owner's page without a socket
// and after a pause, a clinic switched in another window, a number changed while its code was asked
// for, a trial that fails late, and wordings that someone else saved first.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  one,
  openPage,
  routerOf,
} from './a05d-support.ts';
import {
  a09Api,
  ahead,
  events,
  hurry,
  ID,
  MY_PHONE,
  ORIGINAL,
  proof,
  qr,
  type State,
  trial,
  WHATSAPP,
  whatsapp,
  wordings,
} from './a09-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, fakeApi, json } from './support.ts';

const PAGE = '/settings/whatsapp';

afterEach(async () => {
  await closePage();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const words = () => document.body.textContent;
const figure = (key: string) => one(`[data-figure="${key}"] dd`).textContent;

function owner(first: State): { api: FakeApi; now: (next: State) => void } {
  let state = first;
  const api = a09Api();
  api.answers[WHATSAPP] = () => json(200, state);
  return {
    api,
    now: (next) => {
      state = next;
    },
  };
}

describe('the owner’s page keeps up', () => {
  it('without a socket it asks from time to time', async () => {
    hurry();
    const { api, now } = owner(whatsapp());
    await openPage(api, PAGE);
    expect(words()).toContain('واتساب يعمل');
    now(whatsapp('unlinked_by_phone'));
    await flush(500);
    expect(words()).toContain('انفكّ');
    expect(document.querySelector('[data-state="unlinked_by_phone"]')).not.toBeNull();
  });

  it('a pause that ends lets the owner resume without a reload', async () => {
    hurry();
    const { api, now } = owner(whatsapp('paused', { pausedUntil: ahead(0.05) }));
    await openPage(api, PAGE);
    expect(buttonNamed(document, 'استأنف الإرسال').disabled).toBe(true);
    now(whatsapp('awaiting_resume'));
    await flush(300);
    expect(buttonNamed(document, 'استأنف الإرسال').disabled).toBe(false);
  });

  it('shows no room to send, and no phone here now, once the phone let go', async () => {
    const { api } = owner(whatsapp('unlinked_by_phone', { lastSeenAt: new Date().toISOString() }));
    await openPage(api, PAGE);
    expect(figure('room')).toBe('0');
    expect(figure('seen')).not.toContain('الآن');
  });
});

describe('a clinic switched in another window', () => {
  /** One session for every window: from `switched()` on, each answer is the other clinic's. */
  function twoClinics(other: { state: State; qr: () => Response }) {
    const { api, now } = owner(whatsapp('scanning'));
    api.answers[`${WHATSAPP}/qr`] = () =>
      json(200, qr({ value: 'code-of-this-clinic', renewsAt: ahead(0.05) }));
    return {
      api,
      switched: () => {
        now(other.state);
        api.answers[`${WHATSAPP}/qr`] = other.qr;
        if (api.session) api.session = { ...api.session, tenantId: ID(77) };
      },
    };
  }

  it('its linked number is never shown as this clinic’s', async () => {
    hurry();
    const { api, switched } = twoClinics({
      state: whatsapp('linked', { phoneMasked: '+963 ••• ••• 777' }),
      qr: () => json(200, qr({ value: null, renewsAt: null })),
    });
    await openPage(api, PAGE);
    expect(words()).toContain('ننتظر المسح');
    switched();
    const shown: string[] = [];
    for (let i = 0; i < 20; i += 1) {
      await flush(20);
      if (routerOf().state.location.pathname === PAGE) shown.push(words());
    }
    expect(shown.some((w) => w.includes('رُبط الرقم') || w.includes('777'))).toBe(false);
  });

  it('its linking code never takes this one’s place', async () => {
    hurry();
    const { api, switched } = twoClinics({
      state: whatsapp('scanning'),
      qr: () => json(200, qr({ value: 'code-of-the-other-clinic', renewsAt: ahead(0.05) })),
    });
    await openPage(api, PAGE);
    const code = () =>
      document.querySelector('[role="img"][aria-label="رمز ربط واتساب"]')?.innerHTML ?? null;
    const mine = code();
    expect(mine).not.toBeNull();
    switched();
    const seen = new Set<string | null>();
    for (let i = 0; i < 20; i += 1) {
      await flush(20);
      seen.add(code());
    }
    seen.delete(mine);
    seen.delete(null);
    expect([...seen]).toEqual([]);
  });
});

describe('the trial, once it left', () => {
  it('says so when WhatsApp did not bring it after all', async () => {
    hurry();
    const { api } = owner(whatsapp());
    let state: 'sent' | 'failed' = 'sent';
    api.answers[`${WHATSAPP}/test`] = () => json(201, trial('sending'));
    api.answers[`${WHATSAPP}/test/${trial().id}`] = () => json(200, trial(state));
    await openPage(api, PAGE);
    await click(buttonNamed(document, 'جرّب على رقمي'));
    await flush(100);
    expect(words()).toContain('أُرسلت رسالة التجربة إلى');
    state = 'failed';
    await flush(150);
    expect(words()).toContain('لم تصل رسالة التجربة.');
    expect(words()).not.toContain('أُرسلت رسالة التجربة إلى');
  });
});

describe('a number changed while its code was asked for', () => {
  const LABEL = 'رقم الهاتف المسجّل في العيادة';

  it('never shows the first number’s code beside the second, and asks for the second', async () => {
    const api = fakeApi();
    const answers: (() => void)[] = [];
    api.answers['/api/auth/password-reset'] = () =>
      new Promise<Response>((resolve) => {
        const id = ID(30 + answers.length);
        answers.push(() => {
          resolve(json(201, proof({ id })));
        });
      });
    await openPage(api, '/forgot-password');
    await type(field(document.body, LABEL), `0${MY_PHONE.slice(4)}`);
    await click(buttonNamed(document, 'متابعة'));
    await click(buttonNamed(document, 'غيّر الرقم'));
    await type(field(document.body, LABEL), '0930000999');
    answers[0]?.();
    await flush(50);
    expect(document.querySelector('[data-testid="proof-code"]')).toBeNull();
    await click(buttonNamed(document, 'متابعة'));
    answers[1]?.();
    await flush(50);
    expect(document.querySelector('[data-testid="proof-code"]')).not.toBeNull();
    expect(words()).toContain('0930\u00a0000\u00a0999');
    expect(bodiesOf(api, '/auth/password-reset')).toHaveLength(2);
  });
});

describe('the clinic’s messages', () => {
  const SETUP = ['messages.setup.manage'];
  const WORDINGS = '/messaging/events/reminder/wordings';

  it('wordings saved elsewhere first: what is written stays, and is saved over them', async () => {
    const api = a09Api('owner', SETUP);
    let version = 0;
    await openPage(api, '/settings/messages');
    await click(buttonNamed(document, 'نصوص «تذكير قبل الموعد بيوم»'));
    await flush(30);
    const area = () => one('textarea', dialog()) as HTMLTextAreaElement;
    const mine = `${ORIGINAL[0] ?? ''} شكرًا.`;
    await type(area() as unknown as HTMLInputElement, mine);
    version = 1;
    let saved = false;
    api.answers[`/api${WORDINGS}`] = (body) => {
      if (body === undefined || body === null) return json(200, wordings({ version }));
      const { expectVersion, items } = body as { expectVersion: number; items: string[] };
      if (expectVersion !== version) return errorAnswer(409, 'stale');
      saved = true;
      return json(200, wordings({ version: version + 1, items }));
    };
    await click(buttonNamed(dialog(), 'احفظ'));
    await flush(50);
    expect(saved).toBe(false);
    expect(dialog().textContent).toContain('حُفظت نصوص أخرى أثناء كتابتك.');
    expect(area().value).toBe(mine);
    await click(buttonNamed(dialog(), 'احفظ'));
    await flush(50);
    expect(saved).toBe(true);
    expect(dialog().textContent).toContain('حُفظت الصيغ.');
  });

  it('a plan without WhatsApp is not told to link a number', async () => {
    const api = a09Api('owner', SETUP);
    api.answers['/api/messaging/events'] = () => json(200, events({ whatsapp: 'not_included' }));
    await openPage(api, '/settings/messages');
    expect(words()).toContain('رسائل واتساب ليست في اشتراك العيادة.');
    expect(words()).not.toContain('حتى تربط الرقم');
  });

  it('a booking made at night is told in the morning, by the clinic’s own clock', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-24T19:30:00.000Z') });
    await openPage(a09Api('owner', SETUP), '/settings/messages');
    expect(one('[data-step="booked"]').textContent).toContain('غدًا 08:00');
  });
});
