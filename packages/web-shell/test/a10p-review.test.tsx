// Slice A-10-05: hearing a voice pack clip by clip, as the owner approved `A10VoicePacks` (2026-12-24;
// spec A-10 criteria 9–11, 35, 43, 44): «صحيح» stays closed until the clip sounded to its end, the
// keyboard does all of it, a mark brings the next clip, and one that did not arrive keeps this one.
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { wrongListText } from '../src/admin/voice-packs/wrong-list.ts';
import { must } from './a03-support.ts';
import { buttonNamed, closePage, hasButton, one, openAdminPage } from './a10p-page.ts';
import {
  markedAs,
  OLD,
  PACK_ID,
  PACKS_API,
  PACKS_PAGE,
  pack,
  packServer,
  REVIEWER,
} from './a10p-support.ts';
import { fakeSound } from './a10v-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer } from './support.ts';

let sound: ReturnType<typeof fakeSound>;
beforeEach(() => {
  sound = fakeSound();
});
afterEach(async () => {
  await closePage();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const player = () => one('[data-testid="pack-player"]');
const up = () => player().dataset['clip'];
const right = () => buttonNamed(player(), 'صحيح');
const wrong = () => buttonNamed(player(), 'خطأ');
const press = async (key: string, on: Element = player()) => {
  await act(async () => {
    on.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await Promise.resolve();
  });
  await flush(30);
};
async function opened(server = packServer()) {
  await openAdminPage(server.api, PACKS_PAGE);
  await type(field(document.body, 'اسم المستمع'), REVIEWER);
  return server;
}

describe('one clip', () => {
  it('«صحيح» opens only once it sounded to its end', async () => {
    const server = await opened();
    expect(one('[data-testid="pack-clip-name"]').textContent).toBe('46');
    expect(player().textContent).toContain('ستة وأربعون');
    expect(right().disabled).toBe(true);
    await press(' ');
    expect(sound.count()).toBe(1);
    expect(right().disabled).toBe(true);
    await press('1');
    expect(server.marks).toHaveLength(0);
    // Stopped half way is not heard.
    await press(' ');
    await sound.end();
    expect(right().disabled).toBe(true);
    await press(' ');
    await sound.end();
    expect(right().disabled).toBe(false);
  });

  it('the name of the listener comes first', async () => {
    await openAdminPage(packServer().api, PACKS_PAGE);
    await type(field(document.body, 'اسم المستمع'), '');
    expect(player().textContent).toContain('اكتب اسم المستمع أولًا');
    await press(' ');
    await sound.end();
    expect(right().disabled).toBe(true);
    expect(wrong().disabled).toBe(true);
  });

  it('the keys alone: listen, right, listen, wrong, next', async () => {
    const server = await opened();
    await press(' ');
    await sound.end();
    await press('١');
    expect(server.marks[0]).toMatchObject({
      key: 'n.46',
      verdict: 'right',
      playedToEnd: true,
      reviewer: REVIEWER,
    });
    expect(up()).toBe('n.47');
    expect(document.activeElement).toBe(player());
    expect(right().disabled).toBe(true);
    // A wrong one needs no hearing to the end.
    await press('2');
    expect(server.marks[1]).toMatchObject({ key: 'n.47', verdict: 'wrong', playedToEnd: false });
    expect(player().textContent).toContain('سُجّل «47» خطأ');
    expect(up()).toBe('d.clinic.3');
  });

  it('the keys belong to the player only, and not with Ctrl', async () => {
    const server = await opened();
    await press('2', field(document.body, 'اسم المستمع'));
    await act(async () => {
      player().dispatchEvent(
        new KeyboardEvent('keydown', { key: '2', ctrlKey: true, bubbles: true }),
      );
      await Promise.resolve();
    });
    expect(server.marks).toHaveLength(0);
    await press('ArrowLeft');
    expect(up()).toBe('n.47');
  });

  it('plays the next by itself when asked to', async () => {
    await opened();
    await click(one('[role="checkbox"]', player()));
    await press(' ');
    await sound.end();
    const before = sound.count();
    await press('1');
    expect(up()).toBe('n.47');
    expect(sound.count()).toBe(before + 1);
  });

  it('a mark that did not arrive keeps the clip, heard', async () => {
    const server = await opened();
    await press(' ');
    await sound.end();
    const path = `${PACKS_API}/${PACK_ID}/clips/n.46/mark`;
    const take = must(server.api.answers[path], 'mark');
    server.api.answers[path] = () => errorAnswer(503, 'unavailable');
    await press('1');
    expect(document.body.textContent).toContain('لم تُحفظ العلامة');
    expect(up()).toBe('n.46');
    expect(right().disabled).toBe(false);
    server.api.answers[path] = take;
    await press('1');
    expect(document.body.textContent).not.toContain('لم تُحفظ العلامة');
    expect(up()).toBe('n.47');
  });
});

describe('the list', () => {
  it('by its mark, each with who gave it', async () => {
    await opened();
    const list = () => one('[data-testid="pack-clips"]').textContent;
    expect(list()).toContain('لم يُسمع بعد');
    const radios = [...document.querySelectorAll('[role="radio"]')];
    await click(
      must(
        radios.find((r) => r.textContent.includes('صحيحة')),
        'filter',
      ),
    );
    await flush(40);
    expect(list()).toContain('الجرس');
    expect(list()).toContain('من نسخة سابقة');
    expect(list()).toContain(REVIEWER);
  });

  it('marking through to the end empties it', async () => {
    await opened();
    for (let i = 0; i < 3; i += 1) await press('2');
    expect(player().textContent).toContain('لا شيء ينتظر هنا');
  });

  it('the wrong ones as a list for the generator, with what was said of them', () => {
    const lines = wrongListText([
      { key: 'n.47', text: 'سبعة وأربعون', why: 'مقطوع' },
      { key: 'n.48', text: 'ثمانية وأربعون', why: null },
    ])
      .trim()
      .split('\n');
    expect(lines.map((l) => l.split(/\s/)[0])).toEqual(['n.47', 'n.48']);
    expect(lines[0]).toContain('مقطوع');
  });

  it('one clinics hear is stopped after one question', async () => {
    const server = packServer([OLD]);
    server.clips = server.clips.map((c) =>
      c.key === 'n.46'
        ? {
            ...c,
            usable: true,
            mark: { verdict: 'right', reviewer: REVIEWER, at: OLD.uploadedAt, kept: false },
          }
        : c,
    );
    await opened(server);
    expect(hasButton(document, 'أوقفه: 46')).toBe(false);
    const radios = [...document.querySelectorAll('[role="radio"]')];
    await click(
      must(
        radios.find((r) => r.textContent.includes('كل الأصوات')),
        'filter',
      ),
    );
    await flush(40);
    // By its key in the player too, not at once.
    await press('2');
    expect(server.marks).toHaveLength(0);
    await flush(40);
    expect(one('[role="alertdialog"]').textContent).toContain('إيقاف صوت «46»؟');
    await click(buttonNamed(one('[role="alertdialog"]'), 'أوقف هذا الصوت'));
    await flush(60);
    expect(server.marks).toMatchObject([{ key: 'n.46', verdict: 'wrong', playedToEnd: false }]);
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    expect(one('[data-key="n.46"]').textContent).toContain('موقوف');
  });
  it('one kept from the version clinics hear is asked about too', async () => {
    const server = packServer([pack(), { ...OLD, state: 'published' }]);
    server.clips = server.clips.map((c) =>
      c.key === 'n.46' ? { ...c, usable: true, mark: markedAs('right', true) } : c,
    );
    await opened(server);
    const all = [...document.querySelectorAll('[role="radio"]')].find((r) =>
      r.textContent.includes('كل الأصوات'),
    );
    await click(must(all, 'filter'));
    await flush(40);
    await press('2');
    expect(server.marks).toHaveLength(0);
    expect(one('[role="alertdialog"]').textContent).toContain('إيقاف صوت «46»؟');
  });
});
