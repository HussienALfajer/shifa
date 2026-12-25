// Slice A-09-06: the patients' replies, as the owner approved `A09Replies` on 2026-12-24 (spec A-09
// criteria 18, 19, 37): «ردود تحتاجك» over the day's queue; in the appointment a request to cancel is
// accepted or not, a reply nobody understood is read on the clinic's phone; what a colleague did first.
import { afterEach, describe, expect, it } from 'vitest';
import { calendarApi } from './a04-calendar-support.ts';
import { closePage, DETAIL, detailApi, drawer, openDetail, SHOWN } from './a04-detail-support.tsx';
import { detail, slotCard } from './a04-support.ts';
import { calendarDay, slotDoctor } from './a04-views.ts';
import * as board from './a05-board-bench.tsx';
import { today } from './a05-board-support.ts';
import { bodiesOf, buttonNamed, hasButton, one, openPage } from './a05d-support.ts';
import { COLLEAGUE, type Reply, reply, SENDS, WHO } from './a09-reception-support.ts';
import { ago, ahead, ID } from './a09-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

const REPLIES = '/api/messaging/replies';
const handledFirst = () =>
  errorAnswer(409, 'reply_handled', {
    replyHandled: { outcome: 'seen', byName: COLLEAGUE, at: ago(1) },
  });

afterEach(async () => {
  await board.closeBoard();
  await closePage();
});

function grant(api: FakeApi, keys: string[]) {
  const { session } = api;
  if (session) {
    api.session = {
      ...session,
      permissions: [...session.permissions, ...keys] as typeof session.permissions,
    };
  }
}
async function press(root: ParentNode, name: string) {
  await click(buttonNamed(root, name));
  await flush(100);
}

describe('the calendar’s list', () => {
  it('marks a reply that waits, and a confirmation the patient sent', async () => {
    const asks = slotCard(4, '10:00', { status: 'confirmed', reply: 'cancel_requested' });
    const came = slotCard(5, '10:15', { status: 'confirmed', confirmedVia: 'patient' });
    const day = calendarDay({ doctors: [slotDoctor({ appointments: [asks, came] })] });
    await openPage(calendarApi('reception', day).api, '/appointments');
    expect(one(`[data-slot="record-row"][data-id="${asks.id}"]`).textContent).toContain(
      'طلب إلغاء',
    );
    expect(one(`[data-slot="record-row"][data-id="${came.id}"]`).textContent).toContain(
      'مؤكد · واتساب',
    );
  });
});

describe('«ردود تحتاجك» over the queue', () => {
  async function openQueue(items: Reply[]) {
    const bench = board.boardApi('reception', today());
    grant(bench.api, SENDS);
    bench.api.answers[REPLIES] = () => json(200, { items });
    await board.openBoard(bench);
    await flush(150);
    return bench.api;
  }
  const card = () => document.querySelector<HTMLElement>('[data-testid="replies-card"]');

  it('is not there while nobody waits', async () => {
    await openQueue([]);
    expect(card()).toBeNull();
  });

  it('opens the appointment, and closes a late reply', async () => {
    const late = reply(51, { kind: 'late' });
    const items = [reply(50), late];
    const api = await openQueue(items);
    expect(card()?.textContent).toContain(`${WHO.display}: طلب إلغاء الموعد`);
    expect(card()?.textContent).toContain('ردّ «إلغاء» بعد الموعد');
    api.answers[`${REPLIES}/${late.id}/seen`] = () => {
      items.pop();
      return json(200, { ...late, handled: null });
    };
    await press(document, `اطّلعت على رد ${WHO.display}`);
    expect(api.calls).toContain(`POST ${REPLIES}/${late.id}/seen`);
    expect(card()?.textContent).not.toContain('بعد الموعد');
    await press(document, `افتح موعد ${WHO.display}`);
    expect(api.calls).toContain(`GET /api/appointments/${ID(60)}`);
  });

  it('is quiet when a colleague saw it first', async () => {
    const late = reply(51, { kind: 'late' });
    const items = [late];
    const api = await openQueue(items);
    api.answers[`${REPLIES}/${late.id}/seen`] = () => {
      items.pop();
      return handledFirst();
    };
    await press(document, `اطّلعت على رد ${WHO.display}`);
    expect(card()).toBeNull();
  });
});

describe('the reply in its appointment', () => {
  /** Tomorrow, as the server says it. */
  const NEXT = slotCard(1, '10:15', { start: ahead(26 * 60), end: ahead(26 * 60 + 30) });

  async function openReply(kind: 'cancel_request' | 'unclear', keys = SENDS) {
    const mark = kind === 'unclear' ? 'unclear' : 'cancel_requested';
    const shown = detail({ ...NEXT, reply: mark });
    const bench = detailApi('reception', shown);
    grant(bench.api, keys);
    const items = [reply(50, { kind, appointment: { ...reply().appointment, id: SHOWN.id } })];
    bench.api.answers[REPLIES] = () => json(200, { items });
    await openDetail(bench);
    return { ...bench, items, shown };
  }
  const box = () => one('[data-testid="reply-box"]', drawer());

  it('accepts the request: the patient’s reason, the reply with it, the freed place', async () => {
    const { api, shown } = await openReply('cancel_request');
    expect(drawer().textContent).toContain('طلب إلغاء');
    const after = detail({ ...NEXT, status: 'cancelled', reply: null });
    api.answers[`${DETAIL}/cancel`] = () => json(200, after);
    await press(box(), 'اقبل الطلب وألغِ الموعد');
    expect(bodiesOf(api, `/appointments/${SHOWN.id}/cancel`)).toEqual([
      { reason: 'patient_request', expectedUpdatedAt: shown.updatedAt, replyId: ID(50) },
    ]);
    expect(drawer().textContent).toContain('أُلغي الموعد.');
    expect(hasButton(drawer(), 'احجز المكان لمريض آخر')).toBe(true);
    await press(drawer(), 'احجز المكان لمريض آخر');
    expect(document.querySelectorAll('[role="dialog"]').length).toBeGreaterThan(0);
  });

  it('keeps the appointment and says that the patient does not know', async () => {
    const { api, items } = await openReply('cancel_request');
    api.answers[`${REPLIES}/${ID(50)}/keep`] = () => json(200, items.pop());
    await press(box(), 'أبقِ الموعد');
    expect(api.calls).toContain(`POST ${REPLIES}/${ID(50)}/keep`);
    expect(drawer().textContent).toContain('بقي الموعد، والمريض لا يعلم');
    expect(api.calls.some((c) => c.endsWith('/cancel'))).toBe(false);
  });

  it('says who dealt with it first and reads the appointment again', async () => {
    const { api, items } = await openReply('cancel_request');
    api.answers[`${DETAIL}/cancel`] = () => {
      items.pop();
      return handledFirst();
    };
    const reads = api.calls.filter((c) => c === `GET ${DETAIL}`).length;
    await press(box(), 'اقبل الطلب وألغِ الموعد');
    expect(drawer().textContent).toContain(`سبقك ${COLLEAGUE} إلى هذا الرد`);
    expect(api.calls.filter((c) => c === `GET ${DETAIL}`).length).toBeGreaterThan(reads);
  });

  it('confirms after a reply that was not understood, never showing its words', async () => {
    const { api, shown } = await openReply('unclear');
    expect(box().textContent).toContain('اقرأه من واتساب على هاتف العيادة');
    api.answers[`${DETAIL}/confirm`] = () =>
      json(200, detail({ ...NEXT, status: 'confirmed', confirmedVia: 'whatsapp' }));
    await press(box(), 'أكّد الموعد');
    expect(bodiesOf(api, `/appointments/${SHOWN.id}/confirm`)).toEqual([
      { channel: 'whatsapp', expectedUpdatedAt: shown.updatedAt, replyId: ID(50) },
    ]);
    expect(document.querySelector('[data-testid="reply-box"]')).toBeNull();
  });

  it('is not for a member who does not send', async () => {
    const { api } = await openReply('cancel_request', []);
    expect(api.calls).not.toContain(`GET ${REPLIES}`);
    expect(document.querySelector('[data-testid="reply-box"]')).toBeNull();
  });
});
