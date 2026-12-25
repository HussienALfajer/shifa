// Slice A-10-04 (spec A-10 criteria 22, 23, 32, 33, 40, 41; drawing `A10Board`): «الدور اليوم» says
// when nobody confirmed a call, why, and what to do; the strip says how each screen sounds; the
// branch is muted for a while and given its sound back; a doctor alone gets no button of the whole
// branch, and a reader gets none at all.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalBus } from '../src/waiting/local-channel.ts';
import { must } from './a03-support.ts';
import { BRANCH } from './a04-support.ts';
import {
  boardApi,
  buttonNamed,
  cardOf,
  closeBoard,
  hasButton,
  openBoard,
} from './a05-board-bench.tsx';
import {
  at,
  call,
  HALL,
  NOW,
  Q_SAMER,
  SAMER,
  SCREEN_HALL,
  type Today,
} from './a05-board-support.ts';
import {
  calledCard,
  DOOR,
  HALL_ON,
  otherCard,
  recalledCard,
  sound,
  speakingDay,
  voiceOn,
} from './a10-staff-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const alertBar = () => document.querySelector<HTMLElement>('[data-testid="queue-unheard"]');
const mutedBar = () => document.querySelector<HTMLElement>('[data-testid="queue-muted"]');
const strip = () =>
  must(document.querySelector<HTMLElement>('[data-testid="queue-screens"]'), 'strip');
const cell = (name: string) =>
  must(
    [...strip().querySelectorAll('li')].find((li) => li.textContent.includes(name)),
    name,
  );
const open = (day: Partial<Today> = {}, role: Parameters<typeof boardApi>[0] = 'reception') => {
  const bench = boardApi(role, speakingDay(day));
  return openBoard(bench).then((root) => ({ ...bench, root }));
};
const unheard = (cause: 'offline' | 'blocked' | 'no_answer', recalls = 0) =>
  calledCard({ state: 'unconfirmed', cause }, recalls);

afterEach(async () => {
  await closeBoard();
  vi.restoreAllMocks();
});

describe('a call nobody confirmed', () => {
  it('nothing is said while every call was heard', async () => {
    const { root } = await open();
    expect(alertBar()).toBeNull();
    expect(root.querySelector('[data-slot="call-confirm"]')).toBeNull();
  });

  it('offline: names the screen and since when, and opens the reception’s window', async () => {
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);
    await open({
      cards: [unheard('offline')],
      screens: [{ ...HALL_ON, status: 'offline', lastSeenAt: at('10:20') }, DOOR],
    });
    const bar = must(alertBar(), 'alert');
    expect(bar.getAttribute('role')).toBe('alert');
    expect(bar.textContent).toContain('الرقم 12 إلى العيادة 3: لم يؤكَّد سماع النداء');
    expect(bar.textContent).toContain('«شاشة الصالة» غير متصلة منذ 10:20.');
    expect(cardOf(SAMER.name).textContent).toContain('«شاشة الصالة» غير متصلة. نادِ المريض بنفسك.');
    await click(buttonNamed(bar, 'افتح نافذة الاستقبال'));
    expect(opened.mock.calls[0]?.[0]).toMatch(/^\/tv\?local=/);
  });

  it('blocked: says to press the screen once, and calls again from there', async () => {
    const { api } = await open({
      cards: [unheard('blocked')],
      screens: [{ ...HALL_ON, sound: sound('blocked', { silentSince: at('10:31') }) }],
    });
    api.answers[`/api/queue/${Q_SAMER}/recall`] = () =>
      json(200, { card: recalledCard(), call: call(12, { recall: true }), ticket: null });
    const bar = must(alertBar(), 'alert');
    expect(bar.textContent).toContain('«شاشة الصالة» بلا صوت منذ 10:31.');
    await click(buttonNamed(bar, 'إعادة نداء 12'));
    await flush(60);
    expect(api.calls).toContain(`POST /api/queue/${Q_SAMER}/recall`);
    // The new call waits for its own answer.
    expect(alertBar()).toBeNull();
  });

  it('no answer after a recall: says it was called again, and the card recalls too', async () => {
    await open({ cards: [unheard('no_answer', 1)] });
    expect(alertBar()?.textContent).toContain('لم تؤكّد أي شاشة أنها نطقته');
    expect(alertBar()?.textContent).toContain('أُعيد النداء 10:31 ولم يُسمع بعد.');
    expect(hasButton(cardOf(SAMER.name), 'إعادة نداء 12')).toBe(true);
  });

  it('several share one alert: the newest whole, the others by number and place', async () => {
    await open({ cards: [otherCard(), unheard('no_answer')] });
    expect(document.querySelectorAll('[data-testid="queue-unheard"]')).toHaveLength(1);
    expect(alertBar()?.textContent).toContain('الرقم 12 إلى العيادة 3');
    expect(alertBar()?.textContent).toContain('ولم يؤكَّد أيضًا: 5 إلى العيادة 7.');
  });

  it('the wait ends by itself on the server’s clock, and the page reads again', async () => {
    const soon = new Date(Date.parse(NOW) + 700).toISOString();
    const waiting = speakingDay({ cards: [calledCard({ confirmBy: soon })] });
    const bench = boardApi('reception', waiting);
    await openBoard(bench);
    expect(alertBar()).toBeNull();
    bench.day.answer = () => json(200, speakingDay({ cards: [unheard('no_answer')] }));
    await flush(1100);
    expect(alertBar()).not.toBeNull();
  });
});

describe('the strip', () => {
  it('says how each screen sounds, and what it did with its last call', async () => {
    const voiced = { result: 'voice', reason: null } as never;
    await open({
      screens: [
        {
          ...HALL_ON,
          lastCall: { ...must(HALL.lastCall, 'call'), result: voiced },
        },
        { ...DOOR, sound: sound('blocked', { silentSince: at('10:31') }) },
      ],
    });
    expect(cell('شاشة الصالة').textContent).toContain('آخر نداء 12، سُمع 10:31');
    expect(cell('شاشة المدخل').textContent).toContain('اضغط على الشاشة');
    expect(cell('نافذة الاستقبال').textContent).toContain('لا صوت');
  });

  it('a screen that says it speaks and answered nothing is not shown as sounding', async () => {
    const silent = { ...HALL_ON, sound: sound('on', { silentSince: at('10:31') }) };
    await open({ cards: [unheard('no_answer')], screens: [silent, DOOR] });
    expect(cell('شاشة الصالة').textContent).not.toContain('الصوت يعمل');
    expect(cell('شاشة الصالة').textContent).toContain('10:31');
    expect(cell('شاشة المدخل').textContent).toContain('الصوت يعمل');
    expect(alertBar()?.textContent).toContain('لا رد من «شاشة الصالة».');
  });

  it('tests the sound: the state says so meanwhile, and a refusal says why', async () => {
    const { api, root } = await open();
    const TEST = `/api/queue/screens/${SCREEN_HALL}/test`;
    api.answers[TEST] = () => new Response(null, { status: 202 });
    await click(buttonNamed(strip(), 'اختبار الصوت على شاشة الصالة'));
    await flush(60);
    expect(api.bodies[TEST]).toEqual([{ sound: true }]);
    expect(cell('شاشة الصالة').textContent).toContain('تختبر الآن');
    api.answers[TEST] = () => errorAnswer(409, 'no_pack');
    await click(buttonNamed(strip(), 'اختبار الصوت على شاشة الصالة'));
    await flush(60);
    expect(root.textContent).toContain('الأصوات غير جاهزة بعد');
  });

  it('a clinic without voice: no word of the sound, and the plain test', async () => {
    const day = speakingDay({
      voice: { ...voiceOn(), enabled: false, window: null },
      screens: [{ ...HALL_ON, sound: sound('off') }],
    });
    const bench = boardApi('reception', day);
    bench.api.answers['/api/queue/voice/clips'] = () => errorAnswer(403, 'forbidden');
    await openBoard(bench);
    await flush(60);
    expect(strip().querySelector('[data-slot="sound-state"]')).toBeNull();
    expect(strip().textContent).not.toContain('الصوت');
    expect(hasButton(strip(), 'اكتم الصوت')).toBe(false);
  });
});

describe('mute', () => {
  it('asks for how long and for which branch, and sends it', async () => {
    const { api } = await open();
    api.answers['/api/queue/voice/mute'] = () => json(200, {});
    await click(buttonNamed(strip(), 'اكتم الصوت'));
    const dialog = must(document.querySelector<HTMLElement>('[role="dialog"]'), 'dialog');
    expect(dialog.textContent).toContain('يسري على كل شاشات');
    const day = [...dialog.querySelectorAll<HTMLElement>('label')].find((l) =>
      l.textContent.includes('اليوم'),
    );
    await click(must(day, 'rest of the day'));
    await click(buttonNamed(dialog, 'اكتم الصوت'));
    await flush(60);
    expect(api.bodies['/api/queue/voice/mute']).toEqual([{ branchId: BRANCH, restOfDay: true }]);
  });

  it('muted: until when and by whom, the numbers go on, and the sound comes back at once', async () => {
    const { api } = await open({
      voice: voiceOn({ mutedUntil: at('10:55'), mutedByName: 'ريم' }),
      screens: [{ ...HALL_ON, sound: sound('muted', { until: at('10:55') }) }],
    });
    api.answers['/api/queue/voice/mute'] = () => json(200, {});
    const bar = must(mutedBar(), 'muted');
    expect(bar.textContent).toContain('النداء الصوتي مكتوم حتى 10:55');
    expect(bar.textContent).toContain('بطلب من ريم.');
    await click(buttonNamed(bar, 'أعد الصوت الآن'));
    await flush(60);
    expect(api.bodies['/api/queue/voice/mute']).toEqual([{ branchId: BRANCH, off: true }]);
  });

  it('muted: the reception’s own window refuses a sound test too, and says why', async () => {
    const got: string[] = [];
    const page = LocalBus.open(BRANCH, (message) => got.push(message.type));
    const { root } = await open({
      voice: voiceOn({ mutedUntil: at('10:55'), mutedByName: 'ريم' }),
    });
    page?.post({ type: 'hello' });
    await vi.waitFor(async () => {
      await flush(20);
      expect(hasButton(strip(), 'اختبار الصوت على نافذة الاستقبال')).toBe(true);
    });
    await click(buttonNamed(strip(), 'اختبار الصوت على نافذة الاستقبال'));
    await flush(60);
    expect(root.textContent).toContain('الصوت مكتوم الآن. أعد الصوت ثم اختبر.');
    expect(got).not.toContain('test');
    page?.close();
  });
});

describe('who may do what', () => {
  it('a doctor hears of the call but neither mutes nor sounds the whole branch', async () => {
    await open({ cards: [unheard('no_answer')] }, 'doctor');
    expect(alertBar()).not.toBeNull();
    expect(hasButton(strip(), 'اكتم الصوت')).toBe(false);
    expect(hasButton(strip(), 'اختبار الصوت على شاشة الصالة')).toBe(false);
    expect(hasButton(strip(), 'اختبار الشاشة: شاشة الصالة')).toBe(true);
  });

  it('a doctor alone is not sent to a window whose results nobody takes from them', async () => {
    const off = { ...HALL_ON, status: 'offline' as const, lastSeenAt: at('10:20') };
    await open({ cards: [unheard('offline')], screens: [off] }, 'doctor');
    expect(alertBar()?.textContent).toContain('نادِ المريض بنفسك');
    expect(hasButton(must(alertBar(), 'alert'), 'افتح نافذة الاستقبال')).toBe(false);
  });

  it('a reader sees the states without a button', async () => {
    await open({ cards: [unheard('no_answer')] }, 'accountant');
    expect(alertBar()).toBeNull();
    expect(strip().querySelector('button')).toBeNull();
    expect(strip().querySelector('[data-slot="sound-state"]')).not.toBeNull();
  });
});

describe('the ways to the log and the settings (A-10-05)', () => {
  const links = () => [...strip().querySelectorAll('nav a')].map((a) => a.getAttribute('href'));
  it('the owner is taken to both, reception to the log only', async () => {
    await open({}, 'owner');
    expect(links()).toEqual(['/queue/calls', '/settings/voice']);
    await closeBoard();
    await open();
    expect(links()).toEqual(['/queue/calls']);
  });
});
