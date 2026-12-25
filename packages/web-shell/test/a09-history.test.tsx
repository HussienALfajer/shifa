// Slice A-09-06: «الرسائل» in the chart and in the appointment, as the owner approved `A09Messages` on
// 2026-12-24 (spec A-09 criteria 12, 15, 16, 28; gap 5): what became of each message, one that waits
// for a member never said to be sent, its text on asking, «أعد الإرسال» where it can help, the code
// for who never wrote, and a support session that sees states only.
import { createI18n } from '@shifa/i18n/runtime';
import { afterEach, describe, expect, it } from 'vitest';
import { resendOf, stateOf } from '../src/messaging/history/words.ts';
import type { MessagingText } from '../src/messaging/text.ts';
import { ID as CHART } from './a03-support.ts';
import {
  chartApi,
  closePage,
  DETAIL,
  detailApi,
  drawer,
  openDetail,
  openPage,
} from './a04-detail-support.tsx';
import { type A04Role, detail, slotCard } from './a04-support.ts';
import { bodiesOf, buttonNamed, hasButton, one } from './a05d-support.ts';
import {
  COLLEAGUE,
  type Head,
  head,
  type History,
  history,
  SENDS,
  TEXT,
  task,
} from './a09-reception-support.ts';
import { ago, ahead, ID, POSTER, whatsapp } from './a09-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

const i18n = createI18n();
export const words: MessagingText = (key, values) => i18n.t(key, { ns: 'messaging', ...values });

afterEach(closePage);

function grant(api: FakeApi, keys: string[]) {
  const { session } = api;
  if (session) {
    api.session = {
      ...session,
      permissions: [...session.permissions, ...keys] as typeof session.permissions,
    };
  }
  api.answers['/api/messaging/opt-in'] = () => json(200, POSTER);
  api.answers['/api/messaging/whatsapp'] = () => json(200, whatsapp());
}
const card = () => one('[data-testid="messages-card"]');
async function press(root: ParentNode, name: string) {
  await click(buttonNamed(root, name));
  await flush(100);
}

const CHART_HISTORY = `/api/patients/${CHART(43)}/messages`;
async function openChart(shown: History, keys: string[] = SENDS) {
  const api = chartApi('receptionist');
  grant(api, keys);
  api.answers[CHART_HISTORY] = () => json(200, shown);
  await openPage(api, `/patients/${CHART(43)}`);
  await flush(80);
  return api;
}

const NEXT = slotCard(1, '10:15', { start: ahead(26 * 60), end: ahead(26 * 60 + 30) });
async function openAppointment(items: Head[], role: A04Role = 'reception', extra = {}) {
  const bench = detailApi(role, detail(NEXT, extra));
  grant(bench.api, SENDS);
  bench.api.answers[`${DETAIL}/messages`] = (body) =>
    body === undefined ? json(200, history(items)) : json(200, {});
  await openDetail(bench);
  await flush(80);
  return bench.api;
}

describe('what a message says of itself', () => {
  it.each([
    ['waits for a member', 'manual', 'no_opt_in', 'waiting'],
    ['failed and waits for a member', 'manual', 'failed', 'failed'],
    ['was sent by a member', 'manual', null, 'manual'],
    ['was never sent', 'dropped', 'changed', 'dropped'],
  ] as const)('one that %s', (_, state, reason, shown) => {
    expect(stateOf({ state, reason })).toBe(shown);
  });

  it('is offered again only when it did not go and is still true', () => {
    const now = Date.now();
    const at = { status: 'booked', startsAt: ahead(600) };
    const failed = head(70, { state: 'failed', reason: 'failed' });
    expect(resendOf(failed, [failed], at, now)).toBe('reminder');
    expect(resendOf(head(), [head()], at, now)).toBeNull();
    // An older one, a cancelled appointment, one that passed.
    expect(resendOf(failed, [head(71), failed], at, now)).toBeNull();
    expect(resendOf(failed, [failed], { ...at, status: 'cancelled' }, now)).toBeNull();
    expect(resendOf(failed, [failed], { ...at, startsAt: ago(5) }, now)).toBeNull();
    const cancelled = head(72, { event: 'cancelled', state: 'maybe', reason: 'maybe_sent' });
    expect(resendOf(cancelled, [cancelled], { ...at, status: 'cancelled' }, now)).toBe('cancelled');
    const delay = head(73, { event: 'delay', state: 'failed', reason: 'failed' });
    expect(resendOf(delay, [delay], at, now)).toBeNull();
  });
});

describe('«الرسائل» in the chart (A09Messages)', () => {
  it('reads once, says what became of each, and shows a text only on asking', async () => {
    const api = await openChart(
      history([
        head(70),
        head(71, { state: 'manual', channel: 'manual', byName: COLLEAGUE }),
        head(72, { state: 'called', channel: 'call', byName: COLLEAGUE }),
        head(73, { state: 'dropped', channel: null, reason: 'told_at_booking', event: 'booked' }),
      ]),
    );
    expect(api.calls.filter((c) => c === `GET ${CHART_HISTORY}`)).toHaveLength(1);
    expect(card().textContent).toContain('واتساب: مفعّل');
    expect(card().textContent).toContain(COLLEAGUE);
    expect(card().textContent).toContain('أُبلغ عند الحجز');
    // Nothing to read of a call, nor of what never left.
    const shows = [...card().querySelectorAll('button')].filter((b) =>
      b.textContent.includes('عرض النص'),
    );
    expect(shows).toHaveLength(2);
    expect(api.calls.some((c) => c.endsWith('/text'))).toBe(false);
    api.answers[`/api/messaging/messages/${ID(70)}/text`] = () => json(200, { text: TEXT });
    if (shows[0]) await click(shows[0]);
    await flush(80);
    expect(card().textContent).toContain(TEXT);
    // Sending again is the appointment's.
    expect(hasButton(card(), 'أعد الإرسال')).toBe(false);
  });

  it('shows the code to who never wrote, and leads to proving the phone', async () => {
    await openChart(history([], { state: 'never', since: null, charts: 3 }), [
      ...SENDS,
      'patients.phone.verify',
    ]);
    expect(card().textContent).toContain('لم يراسل العيادة');
    expect(card().textContent).toContain('هذا الرقم على 3 ملفات');
    expect(card().textContent).toContain('لم تُرسل رسالة بعد');
    expect(card().querySelector('a')?.getAttribute('href')).toBe('/patients/verify-phone');
    await press(card(), 'أظهر الرمز للمريض');
    expect(
      document.querySelector('[role="dialog"] [data-slot="qr-code"], [role="dialog"] svg'),
    ).not.toBeNull();
  });

  it('says that a proven phone is proven, and that messages were stopped', async () => {
    await openChart(
      history([], { state: 'stopped', since: ago(3000), phoneVerifiedAt: ago(4000) }),
    );
    expect(card().textContent).toContain('أرسل «إيقاف»');
    expect(card().textContent).toContain('موثّق');
  });

  it('is not asked for without the right to see it', async () => {
    const api = await openChart(history(), []);
    expect(api.calls).not.toContain(`GET ${CHART_HISTORY}`);
    expect(document.querySelector('[data-testid="messages-card"]')).toBeNull();
  });

  it('offers to read again after an error', async () => {
    const api = chartApi('receptionist');
    grant(api, SENDS);
    api.answers[CHART_HISTORY] = () => errorAnswer(500, 'internal');
    await openPage(api, `/patients/${CHART(43)}`);
    await flush(80);
    expect(card().textContent).toContain('تعذّرت قراءة الرسائل');
    api.answers[CHART_HISTORY] = () => json(200, history());
    await press(card(), 'إعادة المحاولة');
    expect(card().textContent).toContain('واتساب: مفعّل');
  });
});

describe('«الرسائل» in the appointment', () => {
  const failed = head(70, { state: 'dropped', channel: null, reason: 'expired' });

  it.each([
    ['it waits', null, 'messagesSentAgain'],
    ['it became a member’s task', task(30), 'messagesSentTask'],
  ] as const)('sends again, and says that %s', async (_, made, says) => {
    const api = await openAppointment([failed]);
    api.answers[`${DETAIL}/messages`] = (body) =>
      body === undefined
        ? json(200, history([failed]))
        : json(200, { message: head(71, { state: 'waiting' }), task: made });
    await press(one('[data-testid="messages-card"]', drawer()), 'أعد الإرسال');
    expect(bodiesOf(api, `/appointments/${NEXT.id}/messages`)[0]).toMatchObject({
      event: 'reminder',
    });
    expect(card().textContent).toContain(words(says));
  });

  it.each([
    ['already_waiting', 'messagesAlreadyWaiting'],
    ['already_sent', 'messagesAlreadySent'],
    ['not_true_now', 'messagesNotTrue'],
  ] as const)('says why nothing was sent: %s', async (code, says) => {
    const api = await openAppointment([failed]);
    api.answers[`${DETAIL}/messages`] = (body) =>
      body === undefined ? json(200, history([failed])) : errorAnswer(409, code);
    await press(card(), 'أعد الإرسال');
    expect(card().textContent).toContain(words(says));
  });

  it('shows a support session states only', async () => {
    await openAppointment([failed, head(71)], 'support');
    expect(card().querySelectorAll('button')).toHaveLength(0);
    expect(card().textContent).not.toContain('إلى ');
  });
});
