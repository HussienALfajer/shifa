// Slice A-10-04 (spec A-10 criteria 22, 32, 33; drawings `A10MyQueue`, `A10Screens`): «دوري» tells
// the doctor whether their call was heard, and «الشاشات» how each screen sounds, what it did with
// its last call, the sounds it holds, and tests it aloud.
import { afterEach, describe, expect, it } from 'vitest';
import { goOffline } from './a04s-support.ts';
import { at, call, Q_SAMER, SOUND_UNKNOWN } from './a05-board-support.ts';
import {
  a05dApi,
  buttonNamed,
  closePage,
  hasButton,
  MINE_PAGE,
  mine,
  one,
  openPage,
  SCREEN_HALL,
  screen,
} from './a05d-support.ts';
import { calledCard, recalledCard, sound } from './a10-staff-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const page = () => one('[data-testid="my-queue"]');

afterEach(closePage);

describe('«دوري»', () => {
  const open = async (card: ReturnType<typeof calledCard>) => {
    const api = a05dApi('doctor');
    api.answers['/api/queue/mine'] = () => json(200, mine({ card }));
    await openPage(api, MINE_PAGE);
    return api;
  };

  it('heard: when, in one quiet word', async () => {
    await open(calledCard({ state: 'heard' }));
    expect(page().textContent).toContain('سُمع النداء 10:31');
    expect(document.querySelector('[data-slot="call-confirm"]')).toBeNull();
    // Their own calls, one press away (A-10-05).
    expect(one('a[href^="/queue/calls"]').getAttribute('href')).toContain('from=mine&doctor=');
  });

  it('heard after a recall', async () => {
    await open(calledCard({ state: 'heard' }, 1));
    expect(page().textContent).toContain('أُعيد النداء وسُمع');
  });

  it('not heard: the cause, and calls again from there', async () => {
    const api = await open(calledCard({ state: 'unconfirmed', cause: 'offline' }));
    api.answers[`/api/queue/${Q_SAMER}/recall`] = () =>
      json(200, { card: recalledCard(), call: call(12, { recall: true }), ticket: null });
    expect(page().textContent).toContain('الشاشات الناطقة غير متصلة. نادِ المريض بنفسك');
    await click(buttonNamed(page(), 'إعادة نداء 12'));
    await flush(60);
    expect(api.calls).toContain(`POST /api/queue/${Q_SAMER}/recall`);
    expect(page().textContent).not.toContain('نادِ المريض بنفسك');
  });

  it('says nothing of it without voice, or without internet', async () => {
    await open(calledCard({ state: 'unconfirmed', cause: 'no_answer' }));
    expect(page().textContent).toContain('لم ترد أي شاشة');
    await goOffline();
    expect(page().textContent).not.toContain('لم ترد أي شاشة');
  });
});

describe('«الشاشات»', () => {
  const PAGE = '/settings/screens';
  const card = () => one('[data-testid="screen-card"]');
  const TEST = `/api/queue/screens/${SCREEN_HALL}/test`;
  const open = async (over: Parameters<typeof screen>[0]) => {
    const api = a05dApi('owner');
    api.answers['/api/queue/screens'] = () => json(200, { items: [screen(over)] });
    await openPage(api, PAGE);
    return api;
  };

  it('speaking: its last call heard, its sounds whole, and the sound tested', async () => {
    const result = { result: 'voice', reason: null } as never;
    const api = await open({
      sound: sound('on'),
      lastCall: { number: 12, label: 'العيادة 3', at: at('10:31'), result },
    });
    expect(card().textContent).toContain('12 إلى العيادة 3، 10:31 · سُمع');
    expect(document.body.textContent).toContain('إعدادات الصوت');
    expect(card().textContent).toContain('كاملة');
    api.answers[TEST] = () => new Response(null, { status: 202 });
    await click(buttonNamed(card(), 'اختبار الصوت'));
    await flush(60);
    expect(api.bodies[TEST]).toEqual([{ sound: true }]);
    expect(card().textContent).toContain('تختبر الآن');
    expect(card().textContent).toContain('ولا يُسجَّل نداءً');
    api.answers[TEST] = () => errorAnswer(409, 'muted');
    await click(buttonNamed(card(), 'اختبار الصوت'));
    await flush(60);
    expect(document.body.textContent).toContain('مكتوم');
  });

  it.each([
    [sound('blocked'), 'online', 'اضغط على الشاشة مرة واحدة لتفعيله.', false],
    [sound('downloading', { percent: 40, packVersion: null }), 'online', 'نزل 40% منها', false],
    [sound('downloading', { percent: 40 }), 'online', 'نسخة سابقة', false],
    [sound('quiet', { until: at('17:00') }), 'online', 'وقت هادئ من «الصوت».', false],
    [sound('off'), 'online', 'يشغّله المالك من «الصوت».', true],
    [sound('on'), 'offline', 'آخر ما عُرف 10:39: الصوت يعمل.', true],
  ] as const)('%j on a screen that is %s', async (state, status, words, disabled) => {
    await open({ sound: state, status });
    await flush(60);
    expect(card().textContent).toContain(words);
    expect(buttonNamed(card(), 'اختبار الصوت').disabled).toBe(disabled);
  });

  it('a clinic without voice: the page as it was', async () => {
    const api = a05dApi('owner');
    api.answers['/api/queue/screens'] = () =>
      json(200, { items: [screen({ sound: sound('off') })] });
    api.answers['/api/queue/voice/clips'] = () => errorAnswer(403, 'forbidden');
    await openPage(api, PAGE);
    await flush(60);
    expect(card().querySelector('[data-slot="sound-state"]')).toBeNull();
    expect(hasButton(card(), 'اختبار الصوت')).toBe(false);
    expect(card().textContent).not.toContain('لا تأكيد');
    expect(document.body.textContent).not.toContain('إعدادات الصوت');
  });

  it('a screen that never said how it sounds', async () => {
    await open({ sound: SOUND_UNKNOWN });
    expect(card().textContent).toContain('الصوت غير معروف');
  });
});
