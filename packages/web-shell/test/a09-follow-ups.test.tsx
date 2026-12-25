// Slice A-09-06: «متابعات لم تُحجز», as the owner approved `A09FollowUps` on 2026-12-24 (spec A-09
// criteria 9, 38): who may be reminded and who may not, what the reminders became, booking and
// calling from the row, the clinic's switch and no network.
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { bodiesOf, buttonNamed, closePage, hasButton, one, openPage } from './a05d-support.ts';
import {
  type FollowUp,
  type FollowUpList,
  followUp,
  followUps,
  OTHER,
  receptionApi,
  SENDS,
  WHO,
  WHO_PHONE,
} from './a09-reception-support.ts';
import { ago, ID } from './a09-support.ts';
import { click, flush } from './render.tsx';
import { json } from './support.ts';

const LIST = '/api/messaging/follow-ups';
const REMIND = `${LIST}/remind`;

afterEach(async () => {
  await closePage();
  onlineManager.setOnline(true);
});

async function show(items: FollowUp[], extra: Partial<FollowUpList> = {}, keys: string[] = []) {
  const api = receptionApi('reception', [...SENDS, 'appointments.manage', ...keys]);
  api.answers[LIST] = () => json(200, followUps(items, extra));
  await openPage(api, '/messages/follow-ups');
  return api;
}
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-slot="follow-up-row"]')];
const boxOf = (root: ParentNode) => one('[role="checkbox"]', root);
async function press(root: ParentNode, name: string) {
  await click(buttonNamed(root, name));
  await flush(80);
}

describe('the follow-ups nobody booked (A09FollowUps)', () => {
  it('reminds whom may be reminded, and says what became of it', async () => {
    const api = await show([
      followUp(40),
      followUp(41, { patient: { id: ID(71), name: OTHER.display }, optIn: 'never' }),
      followUp(42, { optIn: 'stopped' }),
      followUp(43, { remindable: false, lastReminder: { at: ago(3000), state: 'delivered' } }),
    ]);
    expect(rows()).toHaveLength(4);
    api.answers[REMIND] = () => json(200, { queued: 1, manual: 1, skipped: [] });
    await click(boxOf(one('main')));
    await press(document, 'أرسل تذكيرًا إلى 2');
    expect(bodiesOf(api, '/messaging/follow-ups/remind')[0]).toMatchObject({
      visitIds: [ID(40), ID(41)],
    });
    const said = one('main').textContent;
    expect(said).toContain('تذكير واحد يخرج تلقائيًا');
    expect(said).toContain('تذكير واحد ينتظر أن ترسله بيدك');
  });

  it('says why a row is not reminded', async () => {
    await show([
      followUp(42, { optIn: 'stopped' }),
      followUp(43, { remindable: false, lastReminder: { at: ago(3000), state: 'delivered' } }),
      followUp(44, { remindable: false, lastReminder: { at: ago(3), state: 'waiting' } }),
      followUp(45, {
        optIn: 'never',
        remindable: false,
        lastReminder: { at: ago(3), state: 'waiting' },
      }),
    ]);
    const [stopped, reminded, leaves, byHand] = rows();
    expect(stopped?.textContent).toContain('أوقف الرسائل: اتصال فقط');
    expect(reminded?.textContent).toContain('انتظر حتى');
    expect(leaves?.textContent).toContain('تذكيره ينتظر دوره للخروج');
    expect(byHand?.textContent).toContain('بانتظار إرسالك');
    expect(buttonNamed(document, 'أرسل تذكيرًا').disabled).toBe(true);
  });

  it('parts the days that passed from those to come, and calls', async () => {
    await show([followUp(40, { overdueDays: 3 }), followUp(41)]);
    const page = one('main').textContent;
    expect(page.indexOf('فات تاريخها')).toBeLessThan(page.indexOf('الأيام الثلاثة القادمة'));
    expect(hasButton(document, `اتصل بـ ${WHO.display}`)).toBe(true);
    expect(one('main').innerHTML).not.toContain(WHO_PHONE);
  });

  it('opens the booking of that patient', async () => {
    await show([followUp(40)]);
    await press(document, `احجز متابعة ${WHO.display}`);
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain(WHO.display);
  });

  it('with the clinic’s switch off reminds nobody', async () => {
    await show([followUp(40)], { eventOn: false });
    expect(one('main').textContent).toContain('تذكير المتابعات متوقف');
    expect(buttonNamed(document, 'أرسل تذكيرًا').disabled).toBe(true);
  });

  it('without a network keeps the list and reminds nobody', async () => {
    await show([followUp(40)]);
    await act(async () => {
      onlineManager.setOnline(false);
      await Promise.resolve();
    });
    await flush(40);
    expect(rows()).toHaveLength(1);
    expect(one('main').textContent).toContain('الحجز والإرسال يحتاجان اتصالًا');
    expect(buttonNamed(document, `احجز متابعة ${WHO.display}`).disabled).toBe(true);
  });

  it('says that all are booked', async () => {
    await show([]);
    expect(one('main').textContent).toContain('كل المتابعات محجوزة');
  });
});
