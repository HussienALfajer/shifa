// Slice A-11a-05: «طلبات الحجز», as the owner approved `A11Requests` (spec A-11a criteria 11, 24, 35,
// 37 to 39): what a request says, accepting, refusing with one of four reasons, a colleague who was
// first, a time that ended, two charts compared and joined, and who may answer.
import { afterEach, describe, expect, it } from 'vitest';
import { REEM } from './a03-support.ts';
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
import { ago, ahead, ID } from './a09-support.ts';
import {
  alike,
  charts,
  PAGE,
  REQUESTS,
  request,
  requestsDesk,
  similarPath,
} from './a11r-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closePage);

const main = () => one('main');
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-testid="online-request"]')];
const rowOf = (n: number) => {
  const row = rows()[n];
  if (!row) throw new Error(`no request ${String(n)}`);
  return row;
};
const refused = () => one('[data-testid="request-refused"]');

describe('the waiting requests', () => {
  it('says who, when, with whom, how often they stayed away and how long is left', async () => {
    const desk = requestsDesk([
      request(),
      alike(),
      request(12, {
        noShows: 3,
        source: 'app',
        kind: 'move',
        from: ahead(60 * 24 * 2),
        person: { ...request().person, sex: 'male' },
      }),
      request(13, { noShows: null, number: 7 }),
    ]);
    await openPage(desk.api, PAGE);
    const first = rowOf(0).textContent;
    expect(first).toContain(REEM.display);
    expect(first).toContain('28 سنة · أنثى');
    expect(first).toContain('حُجز منذ 20 دقيقة · ويب');
    expect(first).toContain('لم تغب من قبل');
    expect(first).toMatch(/بقيت 3[45] دقيقة/);
    expect(rowOf(0).querySelector('[data-soon="true"]')).not.toBeNull();
    expect(rowOf(1).textContent).toContain('ملف مشابه');
    expect(rowOf(1).textContent).toContain('لا سجل في ملفها الجديد');
    expect(rowOf(2).textContent).toContain('نقل موعد');
    expect(rowOf(2).textContent).toContain('بدل ');
    expect(rowOf(2).textContent).toContain('غاب 3 مرات دون إلغاء');
    expect(rowOf(3).textContent).toContain('ملف جديد');
    expect(rowOf(3).textContent).toContain('الدور رقم 7');
    // The menu names the page with how many wait.
    expect(one('nav').textContent).toContain('طلبات الحجز');
    expect(one('nav a[href="/appointments/requests"]').getAttribute('aria-current')).toBe('page');
    // Ids and the branch only.
    expect(desk.api.requested.filter((u) => u.includes(encodeURIComponent(REEM.given)))).toEqual(
      [],
    );
  });

  it('accepts in one press, and says what the patient sees', async () => {
    const desk = requestsDesk([request()]);
    await openPage(desk.api, PAGE);
    await click(buttonNamed(rowOf(0), 'اقبل'));
    await flush(80);
    expect(main().textContent).toContain(`قُبل موعد ${REEM.display}.`);
    expect(main().textContent).toContain('لا طلبات تنتظر');
    const [sent] = bodiesOf(desk.api, `/booking/requests/${ID(10)}/accept`) as {
      commandId: string;
      expectedUpdatedAt: string;
    }[];
    expect(sent?.expectedUpdatedAt).toBe(request().updatedAt);
    expect(sent?.commandId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('declines with one of four reasons, and never a free one', async () => {
    const desk = requestsDesk([request()]);
    await openPage(desk.api, PAGE);
    await click(buttonNamed(rowOf(0), 'ارفض'));
    await flush(40);
    expect(dialog().querySelectorAll('[role="radio"]')).toHaveLength(4);
    expect(dialog().querySelectorAll('textarea, input[type="text"]')).toHaveLength(0);
    const last = [...dialog().querySelectorAll('[role="radio"]')].at(-1);
    if (!last) throw new Error('no reason');
    await click(last);
    await click(buttonNamed(dialog(), 'ارفض الطلب'));
    await flush(80);
    expect(noDialog()).toBe(true);
    expect(main().textContent).toContain(`رُفض طلب ${REEM.display}.`);
    expect(bodiesOf(desk.api, `/booking/requests/${ID(10)}/decline`)).toEqual([
      expect.objectContaining({ reason: 'day_full' }),
    ]);
  });

  it.each([
    [
      'accepted by a colleague',
      { outcome: 'accepted', byName: 'هالة', at: ago(1) },
      'سبقك هالة إلى هذا الطلب.',
      'قُبل منذ دقيقة.',
    ],
    [
      'cancelled by the patient',
      { outcome: 'cancelled', byName: null, at: ago(3) },
      'ألغى المريض هذا الطلب.',
      'أُلغي منذ 3 دقائق.',
    ],
    [
      'declined by someone unnamed',
      { outcome: 'declined', byName: null, at: ago(3) },
      'أُجيب عن هذا الطلب قبلك.',
      'رُفض منذ 3 دقائق.',
    ],
  ])('says who was first: %s', async (_, requestHandled, title, words) => {
    const desk = requestsDesk([request()]);
    desk.api.answers[`${REQUESTS}/${ID(10)}/accept`] = () => {
      desk.rows = [];
      return errorAnswer(409, 'request_handled', { requestHandled });
    };
    await openPage(desk.api, PAGE);
    await click(buttonNamed(rowOf(0), 'اقبل'));
    await flush(80);
    expect(refused().textContent).toContain(title);
    expect(refused().textContent).toContain(words);
    expect(rows()).toHaveLength(0);
  });

  it.each([
    ['request_expired', 'انتهت مهلة طلب'],
    ['original_closed', 'القديم قائمًا'],
    ['stale', 'تغيّر هذا الطلب قبل ردك.'],
    ['branch_not_held', 'لم يُحفظ ردك.'],
  ])('explains %s and reads the list again', async (code, words) => {
    const desk = requestsDesk([request()]);
    desk.api.answers[`${REQUESTS}/${ID(10)}/accept`] = () => errorAnswer(409, code);
    await openPage(desk.api, PAGE);
    const before = desk.api.calls.filter((c) => c === `GET ${REQUESTS}`).length;
    await click(buttonNamed(rowOf(0), 'اقبل'));
    await flush(80);
    expect(refused().textContent).toContain(words);
    expect(desk.api.calls.filter((c) => c === `GET ${REQUESTS}`).length).toBeGreaterThan(before);
  });

  it('keeps the command of a lost answer', async () => {
    const desk = requestsDesk([request()]);
    const accept = desk.api.answers[`${REQUESTS}/${ID(10)}/accept`];
    desk.api.answers[`${REQUESTS}/${ID(10)}/accept`] = () => {
      throw new TypeError('no network');
    };
    await openPage(desk.api, PAGE);
    await click(buttonNamed(rowOf(0), 'اقبل'));
    await flush(80);
    expect(refused().textContent).toContain('لم يصل رد الخادم.');
    if (accept) desk.api.answers[`${REQUESTS}/${ID(10)}/accept`] = accept;
    await click(buttonNamed(rowOf(0), 'اقبل'));
    await flush(80);
    const ids = (
      bodiesOf(desk.api, `/booking/requests/${ID(10)}/accept`) as { commandId: string }[]
    ).map((b) => b.commandId);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(1);
  });
});

describe('two charts alike', () => {
  const open = async () => {
    const desk = requestsDesk([alike()]);
    await openPage(desk.api, PAGE);
    // Opening it is logged as both charts read: never before the press.
    expect(desk.api.calls).not.toContain(`GET ${similarPath(ID(41))}`);
    await click(buttonNamed(rowOf(0), 'قارن الملفين'));
    await flush(80);
    return desk;
  };

  it('shows them side by side, marks what matches, and joins', async () => {
    const desk = await open();
    expect(dialog().textContent).toContain('هل هما الشخص نفسه؟');
    const [online, existing] = [...dialog().querySelectorAll<HTMLElement>('section')];
    expect(online?.getAttribute('aria-label')).toBe('من الإنترنت');
    expect(existing?.getAttribute('aria-label')).toBe('ملف 10187 في العيادة');
    // The name, the phone and the sex; the ages differ.
    expect(online?.textContent.match(/متطابق/g)).toHaveLength(3);
    expect(existing?.textContent).toContain('12/09/2026');
    expect(existing?.textContent).toContain('مرتان دون إلغاء');
    await click(buttonNamed(dialog(), 'ضُمّ إلى ملف 10187'));
    await flush(80);
    expect(noDialog()).toBe(true);
    expect(main().textContent).toContain('ضُمّ الموعد إلى ملف 10187.');
    expect(main().textContent).toContain('ما زال الطلب ينتظر قبولك.');
    expect(rowOf(0).textContent).toContain('غابت مرتين دون إلغاء');
    expect(bodiesOf(desk.api, `/booking/online-patients/${ID(41)}/join`)).toEqual([
      expect.objectContaining({ intoPatientId: charts().existing.patientId, expectVersion: 4 }),
    ]);
  });

  it('keeps two people apart', async () => {
    const desk = await open();
    await click(buttonNamed(dialog(), 'شخصان مختلفان'));
    await flush(80);
    expect(main().textContent).toContain('بقي الملفان منفصلين.');
    expect(bodiesOf(desk.api, `/booking/online-patients/${ID(41)}/keep`)).toHaveLength(1);
  });

  it.each([
    ['has_visit', 'فلم يعد يُضمّ من هنا'],
    ['limit_reached', 'موعدان عند الطبيب نفسه'],
    ['branch_not_held', 'في فرع آخر'],
    ['stale', 'تغيّر شيء في الملفين'],
  ])('explains %s and stays open', async (code, words) => {
    const desk = await open();
    desk.api.answers[`/api/booking/online-patients/${ID(41)}/join`] = () => errorAnswer(409, code);
    await click(buttonNamed(dialog(), 'ضُمّ إلى ملف 10187'));
    await flush(80);
    expect(one('[data-testid="compare-refused"]').textContent).toContain(words);
  });

  it('says that a colleague already decided', async () => {
    const desk = requestsDesk([alike()]);
    desk.api.answers[similarPath(ID(41))] = () => errorAnswer(404, 'not_found');
    await openPage(desk.api, PAGE);
    await click(buttonNamed(rowOf(0), 'قارن الملفين'));
    await flush(80);
    expect(dialog().textContent).toContain('حُسم هذا قبلك.');
    expect(hasButton(dialog(), 'شخصان مختلفان')).toBe(false);
  });
});

describe('who answers', () => {
  it('names the permission to a member without it, and reads nothing', async () => {
    const desk = requestsDesk([request()], 'reception', ['appointments.view']);
    await openPage(desk.api, PAGE);
    expect(main().textContent).toContain('الطلبات لمن يقرر فيها');
    expect(desk.api.calls.filter((c) => c.includes('/booking/'))).toEqual([]);
  });

  it('shows a support session no name and no way to answer', async () => {
    const desk = requestsDesk(
      [alike(11, { person: { ...alike().person, name: null } })],
      'support',
      DECIDES_SUPPORT,
    );
    await openPage(desk.api, PAGE);
    expect(rowOf(0).textContent).toContain('مريض');
    for (const button of rowOf(0).querySelectorAll('button')) {
      expect(button.disabled || button.getAttribute('aria-disabled') === 'true').toBe(true);
    }
  });

  it('is not in the menu while no doctor asks for approval', async () => {
    const desk = requestsDesk([]);
    desk.api.answers[`${REQUESTS}/count`] = () => json(200, { count: 0, show: false });
    await openPage(desk.api, '/account');
    expect(one('nav').textContent).not.toContain('طلبات الحجز');
  });
});

const DECIDES_SUPPORT = ['appointments.view', 'booking.requests.decide'];
