// Slice A-09-06: «تأخير الطبيب» with who is told of it, as the owner approved `A09Delay` on 2026-12-24
// (spec A-09 criteria 7, 54): who would hear and how before anything is written, telling or not,
// whom to call now, what a second delay and the end of one say, and a member who may not send.
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  boardApi,
  bodiesOf,
  buttonNamed,
  cardOf,
  closeBoard,
  dialog,
  hasButton,
  noDialog,
  openBoard,
  routerOf,
} from './a05-board-bench.tsx';
import { Q_SAMER, SAMER, samerCard, today } from './a05-board-support.ts';
import {
  type Audience,
  audience,
  COLLEAGUE,
  OTHER,
  OTHER_PHONE,
  SENDS,
  told,
  WHO,
} from './a09-reception-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const DELAY = `/api/queue/${Q_SAMER}/delay`;
const AUDIENCE = `${DELAY}/audience`;

afterEach(async () => {
  await closeBoard();
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

const cardTold = () => {
  const card = samerCard();
  return card.delay
    ? { ...card, delay: { ...card.delay, told: { sent: 2, total: 3, manual: 1, call: 0 } } }
    : card;
};

async function open(shown: Audience = audience(), card = samerCard(), keys = SENDS) {
  const bench = boardApi('reception', today({ cards: [card] }));
  const { session } = bench.api;
  if (session) {
    bench.api.session = {
      ...session,
      permissions: [...session.permissions, ...keys] as typeof session.permissions,
    };
  }
  bench.api.answers[AUDIENCE] = () => json(200, shown);
  bench.api.answers['/api/messaging/replies'] = () => json(200, { items: [] });
  await openBoard(bench);
  await click(buttonNamed(cardOf(SAMER.name), 'تعديل التأخير'));
  await flush(400);
  return bench.api;
}
async function press(name: string) {
  await click(buttonNamed(dialog(), name));
  await flush(100);
}
/** Other minutes, and the answer of who hears of them. */
async function choose(minutes: string) {
  await press(minutes);
  await flush(400);
  const busy = () => document.querySelector('[data-testid="delay-audience"][aria-busy="true"]');
  for (let i = 0; i < 20 && busy(); i += 1) await flush(50);
}

describe('who is told of a delay (A09Delay)', () => {
  it('says who hears and how, then tells them and lists whom to call', async () => {
    const api = await open();
    expect(bodiesOf(api, `/queue/${Q_SAMER}/delay/audience`)).toEqual([{ minutes: 15 }]);
    expect(dialog().textContent).toContain('من يُبلَّغ: 3');
    expect(dialog().textContent).toContain(COLLEAGUE);
    expect(dialog().textContent).not.toContain(OTHER.display);
    await press('أظهر الأسماء');
    expect(dialog().textContent).toContain(WHO.display);
    expect(dialog().textContent).toContain(OTHER.display);
    await press('اعرض الرسالة');
    expect(dialog().textContent).toContain('يتأخر الطبيب نحو 20 دقيقة');
    api.answers[DELAY] = () => json(200, { card: samerCard(), affectedCount: 5, told: told() });
    await press('سجّل وأبلغ 3');
    expect(bodiesOf(api, `/queue/${Q_SAMER}/delay`)[0]).toMatchObject({
      minutes: 15,
      reason: 'late_start',
      notify: true,
    });
    const said = dialog().textContent;
    expect(said).toContain('رسالة واحدة تخرج تلقائيًا الآن');
    expect(said).toContain('رسالة واحدة ترسلها بيدك');
    expect(said).toContain(COLLEAGUE);
    expect(said).toContain(OTHER_PHONE.slice(-3));
    expect(hasButton(dialog(), `اتصل بـ ${COLLEAGUE}`)).toBe(true);
    await press('افتح القائمة');
    expect(routerOf().state.location.pathname).toBe('/messages');
  });

  it('asks again for other minutes, and records without telling', async () => {
    const api = await open();
    await choose('30 د');
    expect(bodiesOf(api, `/queue/${Q_SAMER}/delay/audience`).at(-1)).toEqual({ minutes: 30 });
    api.answers[DELAY] = () => json(200, { card: samerCard(), affectedCount: 5, told: null });
    await press('سجّل دون إبلاغ');
    const [body] = bodiesOf(api, `/queue/${Q_SAMER}/delay`);
    expect(body).toMatchObject({ minutes: 30 });
    expect(body).not.toHaveProperty('notify');
    expect(noDialog()).toBe(true);
  });

  it('says that an earlier delay was told, and asks before the end of one is told', async () => {
    const api = await open(audience({ alreadyTold: 2 }), cardTold());
    expect(dialog().textContent).toContain('أُبلغ به المرضى');
    await press('بدأ الطبيب: إلغاء التأخير');
    expect(api.calls).not.toContain(`DELETE ${DELAY}`);
    api.answers[DELAY] = () =>
      json(200, {
        card: samerCard({ delay: null }),
        affectedCount: 5,
        told: told({ manual: 0, call: 0, callList: [] }),
      });
    await press('ألغِ التأخير وأبلغهم');
    expect(api.calls).toContain(`DELETE ${DELAY}`);
    expect(bodiesOf(api, `/queue/${Q_SAMER}/delay`)[0]).toMatchObject({ notify: true });
    expect(dialog().textContent).toContain('أُلغي التأخير');
  });

  it('asks when only an earlier delay was told of, and starts from the delay that stands', async () => {
    const card = samerCard();
    const delay = card.delay ? { ...card.delay, minutes: 40, reason: 'other' as const } : null;
    const api = await open(audience({ alreadyTold: 2 }), { ...card, delay });
    expect(bodiesOf(api, `/queue/${Q_SAMER}/delay/audience`)).toEqual([{ minutes: 40 }]);
    await press('بدأ الطبيب: إلغاء التأخير');
    expect(api.calls).not.toContain(`DELETE ${DELAY}`);
    expect(hasButton(dialog(), 'ألغِ التأخير وأبلغهم')).toBe(true);
  });

  it.each([
    ['nobody is left', audience({ total: 0, people: [] }), 'لا أحد يُبلَّغ'],
    ['the clinic switched it off', audience({ eventOn: false }), 'رسالة التأخير متوقفة'],
  ])('offers no telling when %s', async (_, shown, says) => {
    await open(shown);
    expect(dialog().textContent).toContain(says);
    expect(hasButton(dialog(), 'سجّل التأخير')).toBe(true);
    expect(dialog().textContent).not.toContain('سجّل وأبلغ');
  });

  it('says that WhatsApp stopped', async () => {
    await open(audience({ whatsapp: 'paused', automatic: 0, manual: 2 }));
    expect(dialog().textContent).toContain('واتساب العيادة متوقف');
  });

  it('still records when who is told could not be read', async () => {
    const api = await open();
    api.answers[AUDIENCE] = () => errorAnswer(500, 'internal');
    await choose('45 د');
    expect(dialog().textContent).toContain('تعذّرت قراءة من يُبلَّغ');
    expect(buttonNamed(dialog(), 'سجّل التأخير').disabled).toBe(false);
  });

  it('asks nothing for a member who may not send', async () => {
    const api = await open(audience(), samerCard(), []);
    expect(api.calls.some((c) => c.endsWith('/audience'))).toBe(false);
    expect(hasButton(dialog(), 'سجّل التأخير')).toBe(true);
  });

  it('without a network says that nobody is told', async () => {
    const api = await open();
    const asked = api.calls.length;
    await act(async () => {
      onlineManager.setOnline(false);
      await Promise.resolve();
    });
    await choose('60 د');
    expect(dialog().textContent).toContain('حين تعود الشبكة');
    expect(hasButton(dialog(), 'سجّل التأخير')).toBe(true);
    expect(api.calls.slice(asked).some((c) => c.endsWith('/audience'))).toBe(false);
  });
});
