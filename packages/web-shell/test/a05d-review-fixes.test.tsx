// Slice A-05-15 review fixes: a support session's settings controls are disabled, not only
// without «حفظ» (N8); saving the ticket card keeps a doctor's unsaved edit (N3); a refused screen
// test is not called "offline" (N5); a screen rename refused as `name_taken` or `stale` (N8).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { BRANCH } from './a04-support.ts';
import { DIMA, SAMER } from './a05-board-support.ts';
import {
  a05dApi,
  buttonNamed,
  closePage,
  dialog,
  one,
  openPage,
  SCREEN_HALL,
  SCREENS_PAGE,
  SETTINGS_PAGE,
  toasts,
} from './a05d-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const rowOf = (doctor: string) =>
  must(
    [...document.querySelectorAll<HTMLElement>('[data-testid="queue-setting-row"]')].find((r) =>
      r.textContent.includes(doctor),
    ),
    `row of ${doctor}`,
  );

const off = (el: Element) =>
  el.hasAttribute('disabled') ||
  el.getAttribute('aria-disabled') === 'true' ||
  el.hasAttribute('data-disabled');

async function chooseMenu(name: string, item: string) {
  await click(buttonNamed(document, `إجراءات ${name}`));
  await flush(40);
  const found = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((m) =>
    m.textContent.includes(item),
  );
  await click(must(found, `menu item ${item}`));
  await flush(60);
}

afterEach(async () => {
  await closePage();
  vi.restoreAllMocks();
});

describe('«إعدادات الدور» review fixes', () => {
  it('a support session sees every control disabled (N8)', async () => {
    await openPage(a05dApi('support'), SETTINGS_PAGE);
    const radios = [...document.querySelectorAll('[role="radio"]')];
    expect(radios.length).toBeGreaterThan(0);
    expect(radios.every(off)).toBe(true);
    const rooms = [...rowOf(SAMER.name).querySelectorAll('[role="combobox"], button')].filter((b) =>
      b.textContent.includes('العيادة 3'),
    );
    expect(rooms.length).toBeGreaterThan(0);
    expect(rooms.every(off)).toBe(true);
  });

  it('saving the ticket keeps a doctor’s unsaved edit (N3)', async () => {
    const api = a05dApi('owner');
    api.answers[`/api/queue/settings/branch/${BRANCH}`] = () =>
      json(200, {
        branch: { ticketWidth: '58', ticketLabel: 'doctor_and_room' },
        updatedAt: '2026-12-03T08:00:00.000Z',
      });
    await openPage(api, SETTINGS_PAGE);
    await click(buttonNamed(rowOf(DIMA.name), 'زيادة'));
    await flush(30);
    const width = must(
      [...document.querySelectorAll<HTMLElement>('[role="radio"]')].find((r) =>
        (r.closest('label')?.textContent ?? '').includes('58 مم'),
      ),
    );
    await click(width);
    await click(buttonNamed(one('[data-testid="queue-settings-branch"]'), 'حفظ'));
    await flush(80);
    expect(toasts()).toContain('حُفظت إعدادات التذكرة');
    // Dima's N went from 1 to 2 and is still waiting to be saved.
    expect(buttonNamed(rowOf(DIMA.name), 'حفظ')).toBeTruthy();
  });
});

describe('«الشاشات» review fixes', () => {
  it('a refused test is not called offline (N5)', async () => {
    const api = a05dApi('owner');
    api.answers[`/api/queue/screens/${SCREEN_HALL}/test`] = () => errorAnswer(404, 'not_found');
    await openPage(api, SCREENS_PAGE);
    await chooseMenu('شاشة الصالة', 'اختبار الشاشة');
    expect(toasts()).toContain('تعذّر تنفيذ هذا الآن');
    expect(toasts()).not.toContain('غير متصلة');
  });

  it('a rename refused as name_taken is said at the name; stale reads the list again', async () => {
    const api = a05dApi('owner');
    api.answers[`/api/queue/screens/${SCREEN_HALL}`] = () => errorAnswer(409, 'name_taken');
    await openPage(api, SCREENS_PAGE);
    await chooseMenu('شاشة الصالة', 'إعادة التسمية');
    await type(field(dialog(), 'اسم الشاشة'), 'شاشة الطابق الثاني');
    await click(buttonNamed(dialog(), 'حفظ'));
    await flush(80);
    expect(dialog().textContent).toContain('اسم مستخدم لشاشة أخرى في هذا الفرع');

    api.answers[`/api/queue/screens/${SCREEN_HALL}`] = () => errorAnswer(409, 'stale');
    const reads = api.requested.filter((r) => r.startsWith('/api/queue/screens?')).length;
    await type(field(dialog(), 'اسم الشاشة'), 'شاشة الاستقبال');
    await click(buttonNamed(dialog(), 'حفظ'));
    await flush(100);
    expect(toasts()).toContain('تغيّرت هذه الشاشة قبل لحظة');
    expect(api.requested.filter((r) => r.startsWith('/api/queue/screens?')).length).toBe(reads + 1);
  });
});
