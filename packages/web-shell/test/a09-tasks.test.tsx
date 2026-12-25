// Slice A-09-06: «رسائل بانتظار الإرسال», as the owner approved `A09Tasks` on 2026-12-24 (spec A-09
// criteria 21, 36, 53; OD-158): opening WhatsApp marks nothing done and the row asks until it is
// answered, after a reload too; a colleague's row, putting aside, undo, one after another, a refusal
// and no network. The phone and the text leave only in the link WhatsApp opens.
import { onlineManager } from '@tanstack/react-query';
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
  COLLEAGUE,
  type Desk,
  DOCTOR_NAME,
  day,
  mine,
  OTHER,
  OTHER_PHONE,
  opened,
  TASKS,
  TEXT,
  task,
  tasksDesk,
  theirs,
  WHO,
  WHO_PHONE,
} from './a09-reception-support.ts';
import { ago, ID, onPhone, traces } from './a09-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const PAGE = '/messages';
const A = task(30);
const B = task(31, { patient: { id: ID(61), name: OTHER.display }, phone: OTHER_PHONE });

afterEach(async () => {
  await closePage();
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

const show = (desk: Desk) => openPage(desk.api, PAGE);
const row = (name = WHO.display) => {
  const found = [...document.querySelectorAll<HTMLElement>('[data-slot="message-task-row"]')].find(
    (r) => r.textContent.includes(name),
  );
  if (!found) throw new Error(`no row of ${name}`);
  return found;
};
const rows = () => document.querySelectorAll('[data-slot="message-task-row"]').length;
async function press(root: ParentNode, name: string) {
  await click(buttonNamed(root, name));
  await flush(80);
}

describe('a waiting message (A09Tasks)', () => {
  it('asks the branch for its list and shows who, what and why', async () => {
    const desk = tasksDesk([A, B]);
    const page = await show(desk);
    expect(desk.api.requested.some((r) => r.startsWith(`${TASKS}?`))).toBe(true);
    expect(row().textContent).toContain('تذكير بالموعد');
    expect(row().textContent).toContain(DOCTOR_NAME);
    expect(row().textContent).toContain('لم يراسل العيادة');
    expect(one('a[href^="tel:"]', row()).getAttribute('href')).toBe(`tel:${WHO_PHONE}`);
    expect(page.textContent).toContain('الكل');
  });

  it('opens WhatsApp with the text, marks nothing done, and asks', async () => {
    const urls = opened();
    const desk = tasksDesk([A]);
    await show(desk);
    await press(row(), 'افتح واتساب');
    expect(desk.api.calls).toContain(`PUT ${TASKS}/${A.id}/taken`);
    expect(urls).toEqual([`https://wa.me/${WHO_PHONE.slice(1)}?text=${encodeURIComponent(TEXT)}`]);
    expect(desk.api.calls.some((c) => c.endsWith('/done'))).toBe(false);
    expect(row().textContent).toContain('هل أُرسلت؟');
    // Neither the phone nor the text went anywhere else.
    expect(desk.api.requested.join('\n')).not.toContain(WHO_PHONE.slice(1));
    expect(traces()).not.toContain(WHO_PHONE.slice(1));
    expect(traces()).not.toContain(TEXT);
    await press(row(), 'نعم، تم');
    expect(bodiesOf(desk.api, `/messaging/tasks/${A.id}/done`)[0]).toMatchObject({
      way: 'whatsapp',
    });
    expect(rows()).toBe(0);
    expect(one('[data-testid="tasks-dealt"]').textContent).toContain(WHO.display);
  });

  it('still asks after a reload, and «لا» gives the row back', async () => {
    const desk = tasksDesk([mine(A)]);
    await show(desk);
    expect(row().textContent).toContain('هل أُرسلت؟');
    await press(row(), 'لا، أعدها إلى القائمة');
    expect(desk.api.calls).toContain(`DELETE ${TASKS}/${A.id}/taken`);
    expect(hasButton(row(), 'افتح واتساب')).toBe(true);
  });

  it('opens the application on a phone', async () => {
    onPhone();
    const urls = opened();
    await show(tasksDesk([A]));
    await press(row(), 'افتح واتساب');
    expect(urls[0]).toMatch(/^whatsapp:\/\/send\?phone=/);
  });

  it('shows whose row it is and takes it over', async () => {
    const desk = tasksDesk([theirs(A)]);
    await show(desk);
    expect(row().textContent).toContain(COLLEAGUE);
    expect(hasButton(row(), 'افتح واتساب')).toBe(false);
    await press(row(), 'أكملها أنا');
    expect(bodiesOf(desk.api, `/messaging/tasks/${A.id}/taken`)[0]).toEqual({
      expectVersion: 2,
      takeOver: true,
    });
    expect(row().textContent).toContain('هل أُرسلت؟');
  });

  it('opens nothing for a row a colleague took a moment before', async () => {
    const urls = opened();
    const desk = tasksDesk([A]);
    await show(desk);
    desk.api.answers[`${TASKS}/${A.id}/taken`] = () => {
      desk.rows = [theirs(A)];
      return errorAnswer(409, 'taken', {
        taken: { memberId: ID(91), name: COLLEAGUE, at: ago(0) },
      });
    };
    await press(row(), 'افتح واتساب');
    expect(urls).toEqual([]);
    expect(one('main').textContent).toContain(`سبقك إليها ${COLLEAGUE}`);
    expect(row().dataset['state']).toBe('taken');
  });
});

describe('a call, putting aside and undo', () => {
  it('records a call for a row without WhatsApp', async () => {
    const desk = tasksDesk([
      task(30, { callOnly: true, reason: 'opted_out', allowed: ['done', 'dismiss'] }),
    ]);
    await show(desk);
    expect(hasButton(row(), 'افتح واتساب')).toBe(false);
    expect(row().textContent).toContain('أوقف الرسائل');
    await press(row(), 'تم');
    expect(bodiesOf(desk.api, `/messaging/tasks/${A.id}/done`)[0]).toMatchObject({ way: 'call' });
  });

  it('says a call for a row nobody opened, and WhatsApp for one that was', async () => {
    opened();
    const desk = tasksDesk([A, B]);
    await show(desk);
    await press(row(), 'تم');
    expect(bodiesOf(desk.api, `/messaging/tasks/${A.id}/done`)[0]).toMatchObject({ way: 'call' });
    await press(row(OTHER.display), 'افتح واتساب');
    await press(row(OTHER.display), 'نعم، تم');
    expect(bodiesOf(desk.api, `/messaging/tasks/${B.id}/done`)[0]).toMatchObject({
      way: 'whatsapp',
    });
  });

  it('puts a reminder aside at once and brings it back', async () => {
    const desk = tasksDesk([A]);
    await show(desk);
    await press(row(), 'تجاهل');
    expect(noDialog()).toBe(true);
    expect(rows()).toBe(0);
    await press(one('[data-testid="tasks-dealt"]'), 'تراجع');
    expect(desk.api.calls).toContain(`POST ${TASKS}/${A.id}/reopen`);
    expect(rows()).toBe(1);
    expect(document.querySelector('[data-testid="tasks-dealt"]')).toBeNull();
  });

  it.each([
    ['moved', 'نُقل موعده'],
    ['cancelled', 'أُلغي موعده'],
  ] as const)('asks before putting aside a %s appointment nobody told of', async (event, says) => {
    const desk = tasksDesk([task(30, { event })]);
    await show(desk);
    await press(row(), 'تجاهل');
    expect(dialog().textContent).toContain(says);
    expect(desk.api.calls.some((c) => c.endsWith('/dismiss'))).toBe(false);
    await press(dialog(), 'تجاهلها');
    expect(desk.api.calls).toContain(`POST ${TASKS}/${A.id}/dismiss`);
  });

  it('says that a message closed meanwhile', async () => {
    const desk = tasksDesk([A]);
    await show(desk);
    desk.api.answers[`${TASKS}/${A.id}/done`] = () => {
      desk.rows = [];
      return errorAnswer(409, 'task_closed');
    };
    await press(row(), 'تم');
    expect(one('main').textContent).toContain('مضى موعدها أو زال سببها');
    expect(rows()).toBe(0);
  });
});

describe('one after another', () => {
  it('stays with the message that was opened when a sooner one arrives', async () => {
    opened();
    const desk = tasksDesk([A, task(32)]);
    await show(desk);
    await press(document, 'أرسلها بالتتالي');
    await press(dialog(), 'افتح واتساب');
    desk.rows = [B, ...desk.rows];
    window.dispatchEvent(new Event('focus'));
    await press(dialog(), 'نعم، والتالي');
    expect(desk.api.calls).toContain(`POST ${TASKS}/${A.id}/done`);
    expect(dialog().textContent).toContain(OTHER.display);
  });

  it('opens each by a press, asks, and leaves what was skipped', async () => {
    const urls = opened();
    const desk = tasksDesk([A, B, task(32)]);
    await show(desk);
    await press(document, 'أرسلها بالتتالي');
    expect(urls).toEqual([]);
    expect(dialog().textContent).toContain(TEXT);
    await press(dialog(), 'افتح واتساب');
    expect(urls).toHaveLength(1);
    await press(dialog(), 'نعم، والتالي');
    expect(dialog().textContent).toContain(OTHER.display);
    await press(dialog(), 'تخطَّ');
    await press(dialog(), 'افتح واتساب');
    await press(dialog(), 'لا، التالي');
    expect(dialog().textContent).toContain('انتهت الرسائل');
    await press(dialog(), 'حسنًا');
    expect(desk.api.calls.filter((c) => c.endsWith('/done'))).toHaveLength(1);
    expect(rows()).toBe(2);
    expect(desk.rows.every((t) => t.taken === null)).toBe(true);
  });
});

describe('the list as a whole', () => {
  it('asks the server for one kind and says when it has none', async () => {
    const desk = tasksDesk([A]);
    await show(desk);
    desk.api.answers[TASKS] = (_, url) =>
      json(200, {
        items: url.searchParams.get('filter') === 'call' ? [] : [A],
        counts: { all: 1, whatsapp: 1, call: 0, no_reply: 0 },
        whatsapp: 'linked',
        nextCursor: null,
      });
    const chip = [...document.querySelectorAll('button')].find((b) =>
      b.textContent.includes('اتصال فقط'),
    );
    if (!chip) throw new Error('no chip');
    await click(chip);
    await flush(80);
    expect(desk.api.requested.at(-1)).toContain('filter=call');
    expect(one('main').textContent).toContain('لا شيء بهذا الاختيار');
  });

  it('puts an installment under the day it is due, from accounting', async () => {
    const desk = tasksDesk([
      task(30, { event: 'installment', appointment: null, dueDate: day(1), reason: 'failed' }),
    ]);
    await show(desk);
    expect(row().textContent).toContain('قسط مستحق');
    expect(row().textContent).toContain('المحاسبة');
    expect(row().textContent).toContain('غدًا');
    expect(row().textContent).toContain('لم تُرسل');
  });

  it('says that WhatsApp stopped, and what is empty', async () => {
    const desk = tasksDesk([]);
    desk.list = { whatsapp: 'paused' };
    await show(desk);
    expect(one('main').textContent).toContain('لا رسائل بانتظارك');
    expect(one('main').textContent).toContain('واتساب العيادة متوقف');
  });

  it('offers to read again after an error', async () => {
    const desk = tasksDesk([A]);
    const answer = desk.api.answers[TASKS];
    desk.api.answers[TASKS] = () => errorAnswer(500, 'internal');
    await show(desk);
    expect(one('main').textContent).toContain('تعذّر تحميل الرسائل');
    if (answer) desk.api.answers[TASKS] = answer;
    await press(document, 'إعادة المحاولة');
    expect(rows()).toBe(1);
  });

  it('without a network opens and calls, and «تم» waits', async () => {
    const urls = opened();
    const desk = tasksDesk([A]);
    await show(desk);
    await act(async () => {
      onlineManager.setOnline(false);
      await Promise.resolve();
    });
    await flush(20);
    const before = desk.api.calls.length;
    await press(row(), 'افتح واتساب');
    expect(urls).toHaveLength(1);
    expect(desk.api.calls).toHaveLength(before);
    expect(row().textContent).toContain('هل أُرسلت؟');
    expect(buttonNamed(row(), 'نعم، تم').disabled).toBe(true);
    await act(async () => {
      onlineManager.setOnline(true);
      await Promise.resolve();
    });
    await flush(80);
    await press(row(), 'نعم، تم');
    expect(desk.api.calls).toContain(`POST ${TASKS}/${A.id}/done`);
  });
});

describe('who sees it', () => {
  it('is not for a member who does not send', async () => {
    const desk = tasksDesk([A], 'doctor', []);
    await show(desk);
    expect(rows()).toBe(0);
    expect(desk.api.calls.some((c) => c.includes('/messaging/tasks'))).toBe(false);
  });

  it('shows a support session no name, phone or text, and no action', async () => {
    const hidden = task(30, {
      patient: { id: ID(60), name: null },
      phone: null,
      text: null,
      appointment: { id: ID(45), startsAt: A.closesAt, doctorName: null },
      allowed: [],
    });
    await show(tasksDesk([hidden], 'support', ['messages.view', 'messages.send']));
    const only = one('[data-slot="message-task-row"]');
    expect(only.textContent).toContain('الاسم مخفي');
    expect(only.querySelectorAll('a, button:not([disabled])')).toHaveLength(0);
  });
});
