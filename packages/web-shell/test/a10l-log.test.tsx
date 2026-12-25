// Slice A-10-05: «سجل النداءات» as the owner approved `A10CallLog` (2026-12-24; spec A-10 criteria 24, 32,
// 42): each call with what every screen did, the totals, the unheard, a doctor's own, a branch that
// does not call by voice, and this device's own calls offline.
import { createI18n } from '@shifa/i18n/runtime';
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LocalDay } from '../src/offline/local-day.ts';
import {
  deviceRows,
  type LogRow,
  offlineRows,
  rowOf,
  saidOf,
  totalsOf,
} from '../src/voice/log/rows.ts';
import type { VoiceText } from '../src/voice/text.ts';
import { AID } from './a04-support.ts';
import { SAMER, samerCard } from './a05-board-support.ts';
import { buttonNamed, closePage, hasButton, one, openPage } from './a05d-support.ts';
import { call, callLog, heardAs, LOG_API, LOG_PAGE, voiceApi } from './a10v-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const rows = () => [...document.querySelectorAll<HTMLElement>('[data-testid="call-row"]')];
const total = (id: string) => one(`[data-total="${id}"] dd`).textContent;
const t = createI18n().getFixedT('ar', 'voice');
const text: VoiceText = (key, values) => t(key, values ?? {});
const said = (extra: Parameters<typeof call>[1], voiceEnabled = true) =>
  saidOf(text, rowOf(call(9, extra)), voiceEnabled).map(({ kind, note }) => [kind, note]);

afterEach(closePage);

describe('a line of the log', () => {
  it('says what each screen did and why', () => {
    const one = (...args: Parameters<typeof heardAs>) => said({ results: [heardAs(...args)] })[0];
    expect(one(9, 'voice')).toEqual(['voice', null]);
    expect(one(9, 'partial', 'clip_missing')).toEqual(['partial', 'لم ينزل صوت الوجهة بعد']);
    expect(one(9, 'chime', 'clip_missing')).toEqual(['chime', 'لم ينزل صوت هذا الرقم بعد']);
    expect(one(9, 'chime', 'clip_stopped')).toEqual(['chime', 'أوقف شفاء هذا المقطع لخطأ فيه']);
    expect(one(9, 'silent', 'muted')).toEqual(['muted', null]);
    expect(one(9, 'silent', 'show_only')).toEqual(['shown', null]);
    expect(one(9, 'silent', 'blocked')?.[1]).toContain('المتصفح منع الصوت');
    expect(one(9, 'missed', 'late', 40)?.[1]).toContain('بعد 40 ثانية');
  });

  it('without a word from any screen: waiting, not heard, undone, or only shown', () => {
    expect(said({ results: [], state: 'waiting' })).toEqual([[null, 'بانتظار رد الشاشة']]);
    expect(said({ results: [], state: 'unconfirmed' })[0]?.[0]).toBe('none');
    expect(said({ results: [], undone: true })).toEqual([['undone', null]]);
    expect(said({ results: [], state: 'not_expected' })).toEqual([['shown', null]]);
    expect(said({ state: 'heard' }, false)).toEqual([['shown', null]]);
  });

  it('the calls taken back are in no total', () => {
    const all = [call(1), call(2, { undone: true }), call(3, { state: 'unconfirmed' })].map(rowOf);
    expect(totalsOf(all)).toEqual({ calls: 2, heard: 1, unheard: 1, recalls: 0 });
  });
});

describe('offline', () => {
  const card = samerCard();
  const local = { day: { cards: [card] }, entries: new Map() } as unknown as LocalDay;
  const command = (n: number, type: string, payload: object, sent: boolean) =>
    ({
      command: {
        commandId: AID(400 + n),
        type,
        payload,
        deviceTime: `2026-12-03T07:0${String(n)}:00.000Z`,
      },
      view: { number: `م${String(n)}` },
      sent,
    }) as unknown as Parameters<typeof deviceRows>[0][number];

  it('this device’s calls, newest first, and only its calls', () => {
    const queueId = card.queueId;
    const made = deviceRows(
      [
        command(1, 'next', { queueId, appointmentId: AID(1) }, true),
        command(2, 'recall', { queueId }, false),
        command(3, 'next', { queueId, appointmentId: null }, false),
        command(4, 'arrive', { appointmentId: AID(1) }, false),
      ],
      local,
      'رنا قدسي',
    );
    expect(made.map((r) => [r.number, r.kind, r.unsent, r.doctorName])).toEqual([
      ['م2', 'recall', true, SAMER.name],
      ['م1', 'call', false, SAMER.name],
    ]);
  });

  it('a call read before the link went stands once', () => {
    const read = rowOf(call(5));
    const mine: LogRow = { ...read, unsent: false };
    expect(offlineRows([mine], [read])).toEqual([read]);
  });
});

describe('the page', () => {
  it('the calls with their totals, numbers and places only', async () => {
    const api = voiceApi('reception');
    api.answers[LOG_API] = () =>
      json(200, callLog([call(14, { kind: 'recall' }), call(12, { undone: true, results: [] })]));
    await openPage(api, LOG_PAGE);
    expect(document.querySelector('h1')?.textContent).toBe('سجل النداءات');
    expect(rows()).toHaveLength(2);
    expect(rows()[0]?.textContent).toContain('إعادة نداء');
    expect(rows()[0]?.textContent).toContain('شاشة الصالة');
    expect(rows()[1]?.dataset['undone']).toBe('true');
    expect(total('calls')).toBe('2');
  });

  it('only the unheard, from the server; all heard is good news', async () => {
    const api = voiceApi('reception');
    await openPage(api, LOG_PAGE);
    api.answers[LOG_API] = () => json(200, callLog([]));
    await click(one('[role="checkbox"]'));
    await flush(40);
    expect(api.requested.at(-1)).toContain('unheard=true');
    expect(document.body.textContent).toContain('كل النداءات سُمعت');
  });

  it('offline the unheard cannot be told: every call read stays, and none is said heard', async () => {
    const api = voiceApi('reception');
    await openPage(api, LOG_PAGE);
    expect(rows()).toHaveLength(2);
    api.answers[LOG_API] = () => json(200, callLog([]));
    await click(one('[role="checkbox"]'));
    await flush(40);
    await act(async () => {
      onlineManager.setOnline(false);
      await Promise.resolve();
    });
    expect(document.body.textContent).not.toContain('كل النداءات سُمعت');
    expect(document.querySelector('[role="checkbox"]')).toBeNull();
  });

  it('the unheard are read again once a call can wait no more', async () => {
    const api = voiceApi('reception');
    api.answers[LOG_API] = () => json(200, callLog([]));
    await openPage(api, LOG_PAGE);
    const later = vi.spyOn(globalThis, 'setTimeout');
    await click(one('[role="checkbox"]'));
    await flush(40);
    const wait = later.mock.calls.find(([, ms]) => ms === 16_000)?.[0] as () => void;
    later.mockRestore();
    api.answers[LOG_API] = () => json(200, callLog([call(15, { state: 'unconfirmed' })]));
    await act(async () => {
      wait();
      await Promise.resolve();
    });
    await flush(40);
    expect(rows()).toHaveLength(1);
  });

  it('the next page comes under the first', async () => {
    const api = voiceApi('reception');
    api.answers[LOG_API] = (_body, url) =>
      json(
        200,
        url.searchParams.has('cursor')
          ? callLog([call(11)])
          : callLog([call(14)], {
              nextCursor: `1_${AID(314)}`,
              summary: { calls: 2, heard: 2, unheard: 0, recalls: 0 },
            }),
      );
    await openPage(api, LOG_PAGE);
    expect(document.body.textContent).toContain('يظهر 1 من 2');
    await click(buttonNamed(document, 'المزيد'));
    await flush(40);
    expect(rows()).toHaveLength(2);
    expect(hasButton(document, 'المزيد')).toBe(false);
  });

  it('a doctor sees their own, with no doctor to choose', async () => {
    await openPage(voiceApi('doctor'), LOG_PAGE);
    expect(document.querySelector('h1')?.textContent).toBe('سجل نداءاتي');
    expect(document.querySelectorAll('[role="columnheader"]')).toHaveLength(5);
    expect(document.querySelector('[role="combobox"]')).toBeNull();
  });

  it('a branch without voice shows what was on the screens', async () => {
    const api = voiceApi('reception');
    api.answers[LOG_API] = () => json(200, callLog([call(14)], { voiceEnabled: false }));
    await openPage(api, LOG_PAGE);
    expect(document.body.textContent).toContain('النداء الصوتي متوقف في هذا الفرع');
    expect(document.querySelector('[data-total="unheard"]')).toBeNull();
    expect(document.querySelector('[role="checkbox"]')).toBeNull();
  });

  it('none yet; and no answer', async () => {
    const api = voiceApi('reception');
    api.answers[LOG_API] = () => json(200, callLog([]));
    await openPage(api, LOG_PAGE);
    expect(document.body.textContent).toContain('لا نداءات اليوم بعد');
    await closePage();
    api.answers[LOG_API] = () => errorAnswer(503, 'unavailable');
    await openPage(api, LOG_PAGE);
    expect(document.body.textContent).toContain('تعذّر تحميل السجل');
  });

  it('who does not see the queue asks for nothing', async () => {
    const api = voiceApi('reception');
    if (api.session) api.session = { ...api.session, permissions: [] };
    await openPage(api, LOG_PAGE);
    expect(document.body.textContent).toContain('سجل النداءات لمن يرى الدور');
    expect(api.calls).not.toContain(`GET ${LOG_API}`);
  });
});
