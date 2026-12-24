// Slice A-10-05: «الصوت» as the owner approved `A10Voice` (2026-12-24; spec A-10 criteria 25–30, 36–39):
// the switch, the volume, the periods, each room's phrase, the screens, what stands when nothing is
// published, when somebody else saved first, offline, and for who may not change it.

import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  hasButton,
  one,
  openPage,
  routerOf,
} from './a05d-support.ts';
import {
  CAPABILITIES,
  entitled,
  fakeSound,
  queueVoice,
  ROOM_B,
  ROOM_C,
  VOICE_API,
  VOICE_PAGE,
  voiceApi,
  voiceSettings,
} from './a10v-support.ts';
import { click, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const part = (id: string) => one(`[data-testid="voice-${id}"]`);
const shown = (id: string) => document.querySelector(`[data-testid="voice-${id}"]`) !== null;
const item = (name: string) => one(`li[aria-label="${name}"]`);
const switchOf = (root: ParentNode) => one('[role="switch"]', root);
const putsOf = (api: ReturnType<typeof voiceApi>) =>
  bodiesOf(api, '/queue/voice') as Record<string, unknown>[];

const later = '2026-12-02T09:20:00.000Z';

afterEach(async () => {
  await closePage();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the document', () => {
  it('a tab beside «الشاشات» with every card', async () => {
    await openPage(voiceApi(), VOICE_PAGE);
    expect(document.querySelector('h1')?.textContent).toBe('الصوت');
    expect(part('call').textContent).toContain('الرقم اثنا عشر، إلى العيادة رقم ثلاثة');
    expect(document.querySelectorAll('[data-testid="voice-period"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-testid="voice-room"]')).toHaveLength(4);
    expect(document.querySelectorAll('[data-testid="voice-screen"]')).toHaveLength(2);
    expect(item('العيادة 4').textContent).toContain('مقترح: «العيادة رقم 4»');
    expect(item('غرفة الليزر').textContent).toContain('انظر إلى الشاشة');
    expect(part('no-phrase').textContent).toContain('3 غرف بلا عبارة صوتية');
    expect(hasButton(document, 'احفظ')).toBe(false);
  });

  it('a change is saved once, whole, and said', async () => {
    const api = voiceApi();
    await openPage(api, VOICE_PAGE);
    await click(switchOf(item('نافذة الاستقبال')));
    expect(part('many-speak').textContent).toContain('شاشتان تتكلّمان');
    api.answers[VOICE_API] = (body) => {
      const screens = voiceSettings().screens.map((s) => ({ ...s, speaks: true }));
      return json(200, body === undefined ? queueVoice() : queueVoice({ screens }));
    };
    await click(buttonNamed(document, 'احفظ'));
    await flush(40);
    expect(putsOf(api)).toHaveLength(1);
    expect(putsOf(api)[0]).toMatchObject({
      rooms: [],
      screens: [{ screenId: null, speaks: true, correction: 0 }],
    });
    expect(part('saved').textContent).toContain('حُفظ');
    expect(hasButton(document, 'احفظ')).toBe(false);
  });

  it('no answer: the changes stay to be sent again', async () => {
    const api = voiceApi();
    await openPage(api, VOICE_PAGE);
    await click(switchOf(part('call')));
    api.answers[VOICE_API] = () => errorAnswer(503, 'unavailable');
    await click(buttonNamed(document, 'احفظ'));
    await flush(40);
    expect(document.body.textContent).toContain('لم يُحفظ');
    expect(switchOf(part('call')).getAttribute('aria-checked')).toBe('false');
    expect(hasButton(document, 'احفظ')).toBe(true);
  });
});

describe('a screen’s correction', () => {
  it('typed over another, key by key, is what is saved', async () => {
    const screens = voiceSettings().screens.map((s) => ({ ...s, speaks: true, correction: 20 }));
    const api = voiceApi('owner', queueVoice({ screens }));
    await openPage(api, VOICE_PAGE);
    const input = one('[role="spinbutton"]', item('شاشة الصالة')) as HTMLInputElement;
    await act(async () => {
      input.focus();
      await Promise.resolve();
    });
    for (const typed of ['-', '-3', '-30']) await type(input, typed);
    expect(input.value).toContain('30');
    await act(async () => {
      input.blur();
      await Promise.resolve();
    });
    await click(buttonNamed(document, 'احفظ'));
    await flush(40);
    expect(putsOf(api)[0]).toMatchObject({ screens: [{ correction: -30 }] });
  });
});

describe('the phrases', () => {
  it('a suggestion fills the field and saves nothing', async () => {
    const api = voiceApi();
    await openPage(api, VOICE_PAGE);
    await click(buttonNamed(document, 'استخدم المقترحين (2)'));
    expect(putsOf(api)).toHaveLength(0);
    expect(part('no-phrase').textContent).toContain('غرفة واحدة بلا عبارة صوتية');
    expect(one('input', item('المختبر')).getAttribute('value')).toBe('المختبر');
    await click(buttonNamed(document, 'احفظ'));
    await flush(40);
    expect(putsOf(api)[0]?.['rooms']).toEqual([
      { roomId: ROOM_B, phraseKey: 'd.clinic.4' },
      { roomId: ROOM_C, phraseKey: 'd.place.laboratory' },
    ]);
  });

  it('a room’s phrase and a whole call are heard at the chosen volume', async () => {
    const sound = fakeSound();
    await openPage(voiceApi(), VOICE_PAGE);
    await click(
      must(
        part('rooms').querySelector('button[data-play-id], li button[aria-label^="استمع"]'),
        'listen',
      ),
    );
    await flush(30);
    expect(sound.count()).toBe(1);
    expect(sound.volumes.at(-1)).toBe(0.8);
    await click(buttonNamed(part('call'), 'استمع إلى نداء كامل'));
    await flush(30);
    expect(sound.count()).toBeGreaterThan(3);
  });
});

describe('the periods', () => {
  it('two that overlap are said once and close the save', async () => {
    const api = voiceApi(
      'owner',
      queueVoice({
        periods: [
          { from: '12:30', to: '15:00', volume: 40 },
          { from: '20:00', to: '08:00', volume: null },
        ],
      }),
    );
    await openPage(api, VOICE_PAGE);
    await click(buttonNamed(document, 'أضف فترة'));
    const rows = [...document.querySelectorAll('[data-testid="voice-period"]')];
    expect(rows).toHaveLength(3);
    expect(document.querySelectorAll('[data-problem]')).toHaveLength(0);
    expect(rows[1]?.querySelector('[role="slider"], input[type="range"]')).toBeNull();
    await click(buttonNamed(document, 'احذف الفترة 1'));
    expect(document.querySelectorAll('[data-testid="voice-period"]')).toHaveLength(2);
  });

  it('a saved overlap names both and says how to fix it', async () => {
    const api = voiceApi(
      'owner',
      queueVoice({
        periods: [
          { from: '12:00', to: '15:00', volume: 40 },
          { from: '14:00', to: '16:00', volume: 30 },
        ],
      }),
    );
    await openPage(api, VOICE_PAGE);
    expect(document.querySelectorAll('[data-problem="periods_overlap"]')).toHaveLength(2);
    expect(part('periods').querySelectorAll('[role="alert"]')).toHaveLength(1);
    await click(switchOf(part('call')));
    expect(document.body.textContent).toContain('صحّح الفترتين المتداخلتين قبل الحفظ');
    expect(buttonNamed(document, 'احفظ').disabled).toBe(true);
  });
});

describe('somebody else saved first', () => {
  const theirs = voiceSettings({ volume: 60, enabled: false, updatedAt: later });

  async function overtaken() {
    const api = voiceApi();
    await openPage(api, VOICE_PAGE);
    await click(switchOf(part('call')));
    await click(buttonNamed(document, 'استخدم المقترحين (2)'));
    api.answers[VOICE_API] = (body) =>
      body === undefined
        ? json(200, queueVoice(theirs))
        : errorAnswer(409, 'stale', { voice: theirs });
    await click(buttonNamed(document, 'احفظ'));
    await flush(60);
    return api;
  }

  it('asks which stays, both beside each other; mine goes over theirs', async () => {
    const api = await overtaken();
    expect(part('stale').textContent).toContain('عنده بقوة \u206660%\u2069');
    expect(part('stale').textContent).toContain('عندك دون تغيير');
    expect(hasButton(document, 'احفظ')).toBe(false);
    await click(buttonNamed(document, 'أبقِ تعديلي'));
    expect(shown('stale')).toBe(false);
    api.answers[VOICE_API] = () => json(200, queueVoice(theirs));
    await click(buttonNamed(document, 'احفظ'));
    await flush(40);
    expect(putsOf(api).at(-1)).toMatchObject({ expectedUpdatedAt: later, volume: 60 });
    expect(putsOf(api).at(-1)?.['rooms']).toHaveLength(2);
  });

  it('or all of theirs is taken', async () => {
    await overtaken();
    await click(buttonNamed(document, 'خذ تعديله كله'));
    expect(shown('stale')).toBe(false);
    expect(hasButton(document, 'احفظ')).toBe(false);
    expect(item('المختبر').textContent).toContain('بلا عبارة صوتية');
  });

  it('what changes nothing here is sent over theirs without a question', async () => {
    const api = voiceApi();
    await openPage(api, VOICE_PAGE);
    await click(switchOf(part('call')));
    let first = true;
    const now = voiceSettings({ updatedAt: later });
    api.answers[VOICE_API] = () => {
      if (!first) return json(200, queueVoice(now));
      first = false;
      return errorAnswer(409, 'stale', { voice: now });
    };
    await click(buttonNamed(document, 'احفظ'));
    await flush(60);
    expect(putsOf(api).map((b) => b['expectedUpdatedAt'])).toEqual([
      voiceSettings().updatedAt,
      later,
    ]);
    expect(shown('saved')).toBe(true);
  });
});

describe('when it cannot be changed', () => {
  it('no pack yet: the switch and listening are closed, the rooms are not', async () => {
    await openPage(voiceApi('owner', queueVoice({ enabled: false }, { pack: null })), VOICE_PAGE);
    expect(shown('no-pack')).toBe(true);
    expect(switchOf(part('call')).hasAttribute('data-disabled')).toBe(true);
    expect(buttonNamed(part('call'), 'استمع إلى نداء كامل').disabled).toBe(true);
    await click(buttonNamed(document, 'استخدم المقترحين (2)'));
    expect(hasButton(document, 'احفظ')).toBe(true);
  });

  it('on and no screen speaks', async () => {
    const screens = voiceSettings().screens.map((s) => ({ ...s, speaks: false }));
    await openPage(voiceApi('owner', queueVoice({ screens })), VOICE_PAGE);
    expect(shown('none-speaks')).toBe(true);
  });

  it('offline it is read and not changed', async () => {
    await openPage(voiceApi(), VOICE_PAGE);
    await act(async () => {
      onlineManager.setOnline(false);
      await Promise.resolve();
    });
    expect(document.body.textContent).toContain('غير متصل');
    expect(switchOf(part('call')).hasAttribute('data-disabled')).toBe(true);
  });

  it('a support session reads it', async () => {
    await openPage(voiceApi('support'), VOICE_PAGE);
    expect(switchOf(part('call')).hasAttribute('data-disabled')).toBe(true);
  });

  it('reception is told whose it is, and nothing is asked for', async () => {
    const api = voiceApi('reception');
    await openPage(api, VOICE_PAGE);
    expect(document.body.textContent).toContain('إعدادات الصوت للمالك');
    expect(api.calls).not.toContain(`GET ${VOICE_API}`);
  });

  it('a plan without voice has no tab and the address goes to the screens', async () => {
    const api = voiceApi();
    api.answers[CAPABILITIES] = entitled(false);
    api.answers[VOICE_API] = () => errorAnswer(403, 'feature_unavailable');
    await openPage(api, VOICE_PAGE);
    await flush(60);
    expect(routerOf().state.location.pathname).toBe('/settings/screens');
    expect(document.querySelector('nav a[href="/settings/voice"]')).toBeNull();
  });

  it('no answer: said, and asked again', async () => {
    const api = voiceApi();
    api.answers[VOICE_API] = () => errorAnswer(503, 'unavailable');
    await openPage(api, VOICE_PAGE);
    expect(document.body.textContent).toContain('تعذّر فتح إعدادات الصوت');
    api.answers[VOICE_API] = () => json(200, queueVoice());
    await click(buttonNamed(document, 'إعادة المحاولة'));
    await flush(40);
    expect(shown('call')).toBe(true);
  });
});
