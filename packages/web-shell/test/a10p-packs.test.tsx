// Slice A-10-05: the versions of «حزم الصوت» (drawing `A10VoicePacks`, approved 2026-12-24; spec A-10
// criteria 8, 10, 11, 45): what each one is, publishing closed until all it needs is approved, the
// way back, what another admin did meanwhile, and none yet.
import { afterEach, describe, expect, it } from 'vitest';
import {
  buttonNamed,
  closePage,
  hasButton,
  one,
  openAdminPage,
  page,
  toasts,
} from './a10p-page.ts';
import { OLD, PACK_ID, PACKS_API, PACKS_PAGE, pack, packServer, progress } from './a10p-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const version = (name: string) => one(`[data-testid="pack-${name}"]`);
const asked = () => one('[role="alertdialog"]');
afterEach(closePage);

describe('the versions', () => {
  it('each with its state, its screens and what the machine refused', async () => {
    await openAdminPage(packServer().api, PACKS_PAGE);
    expect(document.querySelector('h1')?.textContent).toBe('حزم الصوت');
    expect(version('2026.3').textContent).toContain('قيد الاستماع');
    expect(version('2026.2').textContent).toContain('على 7 شاشات');
    expect(version('2026.1').textContent).toContain('47: مشوّه');
    expect(version('2026.1').textContent).toContain('العيادة رقم 3: فارغ');
    // What did not change since the version before stays approved.
    expect(document.body.textContent).toContain('استمع إلى صوتين فقط قبل النشر');
  });

  it('none yet; and no answer', async () => {
    await openAdminPage(packServer([]).api, PACKS_PAGE);
    expect(document.body.textContent).toContain('لا حزمة صوت بعد');
    await closePage();
    const { api } = packServer();
    api.answers[PACKS_API] = () => errorAnswer(503, 'unavailable');
    await openAdminPage(api, PACKS_PAGE);
    expect(document.body.textContent).toContain('تعذّر تحميل الحزم');
    expect(hasButton(page(), 'ارفع حزمة')).toBe(false);
  });
});

describe('publishing', () => {
  it('is closed while a needed clip waits or is wrong', async () => {
    const waits = pack({ progress: progress({ low: 2 }, { destinations: 1 }) });
    await openAdminPage(packServer([waits]).api, PACKS_PAGE);
    expect(buttonNamed(page(), 'انشرها لكل العيادات').disabled).toBe(true);
    expect(one('[data-testid="pack-wrong"]').textContent).toContain('صوت خاطئ واحد يمنع النشر');
    expect(document.body.textContent).toContain('يلزم اعتماد 3 أصوات قبل النشر');
  });

  const READY = pack({
    state: 'ready',
    progress: progress({ high: 600 }),
    allowed: ['review', 'publish'],
  });

  it('asks once, says what is in it, and tells the page', async () => {
    const server = packServer([READY, OLD]);
    server.api.answers[`${PACKS_API}/${PACK_ID}/publish`] = () => {
      const live = { ...READY, state: 'published' as const, publishedAt: READY.updatedAt };
      server.packs = [live, { ...OLD, state: 'superseded', allowed: ['review', 'restore'] }];
      return json(200, live);
    };
    await openAdminPage(server.api, PACKS_PAGE);
    await click(buttonNamed(page(), 'انشرها لكل العيادات'));
    await flush(40);
    expect(asked().textContent).toContain('99 صوتًا فوقه');
    await click(buttonNamed(asked(), 'انشرها'));
    await flush(80);
    expect(server.api.bodies[`${PACKS_API}/${PACK_ID}/publish`]).toEqual([
      { expectedUpdatedAt: READY.updatedAt },
    ]);
    expect(toasts()).toContain('نُشرت 2026.3');
    expect(version('2026.3').dataset['state']).toBe('published');
    expect(hasButton(version('2026.2'), 'ارجع إليها: 2026.2')).toBe(true);
  });

  it('no answer keeps the question; somebody else’s change closes it', async () => {
    const { api } = packServer([READY]);
    const path = `${PACKS_API}/${PACK_ID}/publish`;
    api.answers[path] = () => errorAnswer(503, 'unavailable');
    await openAdminPage(api, PACKS_PAGE);
    await click(buttonNamed(page(), 'انشرها لكل العيادات'));
    await flush(40);
    await click(buttonNamed(asked(), 'انشرها'));
    await flush(60);
    expect(asked().textContent).toContain('لم يصل الرد من الخادم');
    api.answers[path] = () => errorAnswer(409, 'stale');
    await click(buttonNamed(asked(), 'انشرها'));
    await flush(80);
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    expect(toasts()).toContain('تغيّرت الحزم قبل ذلك');
  });
});

it('returns to an earlier version after one question', async () => {
  const old = { ...OLD, state: 'superseded' as const, allowed: ['review', 'restore'] as const };
  const server = packServer([pack(), { ...old, allowed: [...old.allowed] }]);
  const path = `${PACKS_API}/${OLD.id}/restore`;
  server.api.answers[path] = () => json(200, OLD);
  await openAdminPage(server.api, PACKS_PAGE);
  await click(buttonNamed(version('2026.2'), 'ارجع إليها: 2026.2'));
  await flush(40);
  expect(asked().textContent).toContain('الرجوع إلى النسخة 2026.2؟');
  await click(buttonNamed(asked(), 'ارجع إليها'));
  await flush(80);
  expect(server.api.bodies[path]).toHaveLength(1);
  expect(toasts()).toContain('عادت العيادات إلى 2026.2');
});
