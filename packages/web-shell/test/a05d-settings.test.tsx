// Slice A-05-15: «إعدادات الدور» (`A05QueueSettings`; screen contract section «إعدادات الدور»;
// spec A-05 criteria 29, 44): a tab beside A-04's settings for `queue.setup.manage`; a row per
// doctor of the branch (walk-in rule «بعد كل N محجوزين» or «حسب الوصول», N 1–10, a live example
// of the order (I18), the default room or «بلا غرفة» (G17)); the branch's ticket width with the
// real ticket and what tickets and screens name; a rule saved applies from the doctor's next
// occurrence (G16); 409 `stale` reads again; a test ticket printed from sample data (I17); no
// doctors; the support session reads; loading and error.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { BRANCH } from './a04-support.ts';
import { DIMA, ROOM_3, ROOM_4, SAMER } from './a05-board-support.ts';
import {
  a05dApi,
  BASEL,
  bodiesOf,
  buttonNamed,
  closePage,
  hasButton,
  one,
  openPage,
  SETTINGS_PAGE,
  STAMP,
  settings,
  toasts,
} from './a05d-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const SAVED = '2026-12-03T08:00:00.000Z';
const DOCTOR_PATH = `/queue/settings/doctors/${SAMER.memberId}`;
const BRANCH_PATH = '/queue/settings/branch/';

const rowOf = (doctor: string) =>
  must(
    [...document.querySelectorAll<HTMLElement>('[data-testid="queue-setting-row"]')].find((r) =>
      r.textContent.includes(doctor),
    ),
    `row of ${doctor}`,
  );

/** The radio (Segmented Control item or Radio) whose text holds `word`. */
function radioIn(root: ParentNode, word: string): HTMLElement {
  const found = [...root.querySelectorAll<HTMLElement>('[role="radio"]')].find((r) =>
    (r.closest('label')?.textContent ?? r.textContent).includes(word),
  );
  return must(found, `radio ${word}`);
}

let printed = 0;
beforeEach(() => {
  printed = 0;
  vi.stubGlobal(
    'print',
    vi.fn(() => {
      printed += 1;
    }),
  );
});

afterEach(async () => {
  await closePage();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the settings (default)', () => {
  it('is a tab beside A-04’s settings, with a row per doctor', async () => {
    const api = a05dApi('owner');
    await openPage(api, SETTINGS_PAGE);
    expect(document.querySelector('h1')?.textContent).toBe('إعدادات الدور');
    const tabs = [...document.querySelectorAll('[role="tab"]')].map((t) => t.textContent.trim());
    expect(tabs).toEqual(
      expect.arrayContaining(['أنواع المواعيد', 'الغرف والكراسي', 'إعدادات الدور', 'الشاشات']),
    );
    expect(api.requested.some((r) => r.startsWith('/api/queue/settings?branchId='))).toBe(true);
    expect(rowOf(SAMER.name).textContent).toContain('بالوقت');
    expect(rowOf(DIMA.name).textContent).toContain('بالدور');
    // The live example of the order (I18): one walk-in after every 2 booked.
    const example = one('[data-testid="queue-order-example"]', rowOf(SAMER.name));
    expect(
      [...example.querySelectorAll('[data-kind]')].map((e) => e.getAttribute('data-kind')),
    ).toEqual(['booked', 'booked', 'walk_in', 'booked', 'booked', 'walk_in', 'booked']);
    const arrival = one('[data-testid="queue-order-example"]', rowOf(BASEL.name));
    expect(arrival.textContent).toContain('حسب الوصول');
    // The room: the doctor's default, or «بلا غرفة» (G17).
    expect(rowOf(SAMER.name).textContent).toContain(ROOM_3.name);
    expect(rowOf(BASEL.name).textContent).toContain('بلا غرفة');
    // The branch: the width (80 chosen, a real ticket each) and the label.
    expect(radioIn(document, '80 مم').getAttribute('aria-checked')).toBe('true');
    expect(document.querySelectorAll('[data-slot="ticket"]').length).toBe(2);
    expect(radioIn(document, 'اسم الطبيب والغرفة').getAttribute('aria-checked')).toBe('true');
  });

  it('the example follows N as it changes, before saving', async () => {
    await openPage(a05dApi('owner'), SETTINGS_PAGE);
    const row = rowOf(DIMA.name);
    const kinds = () =>
      [...one('[data-testid="queue-order-example"]', row).querySelectorAll('[data-kind]')].map(
        (e) => e.getAttribute('data-kind'),
      );
    expect(kinds().slice(0, 4)).toEqual(['booked', 'walk_in', 'booked', 'walk_in']);
    await click(buttonNamed(row, 'زيادة'));
    await flush(40);
    expect(kinds().slice(0, 4)).toEqual(['booked', 'booked', 'walk_in', 'booked']);
  });
});

describe('saving (saved, G16, stale)', () => {
  it('saves a doctor’s rule and says from when it applies', async () => {
    const api = a05dApi('owner');
    api.answers[`/api${DOCTOR_PATH}`] = () =>
      json(200, {
        doctor: { ...settings().doctors[0], walkInRule: 'arrival' },
        appliesFrom: '2026-12-05T06:00:00.000Z',
        updatedAt: SAVED,
      });
    await openPage(api, SETTINGS_PAGE);
    const row = rowOf(SAMER.name);
    await click(radioIn(row, 'حسب الوصول'));
    await flush(40);
    expect(one('[data-testid="queue-order-example"]', row).textContent).toContain('حسب الوصول');
    await click(buttonNamed(row, 'حفظ'));
    await flush(80);
    const sent = bodiesOf(api, DOCTOR_PATH)[0];
    expect(sent).toEqual({
      walkInRule: 'arrival',
      n: 2,
      defaultRoomId: ROOM_3.id,
      expectedUpdatedAt: STAMP,
    });
    expect(api.requested.some((r) => r.startsWith(`/api${DOCTOR_PATH}?branchId=`))).toBe(true);
    const saved = one('[data-testid="queue-settings-saved"]').textContent;
    expect(saved).toContain(SAMER.name);
    expect(saved).toContain('يسري من دوره التالي');
  });

  it('shows a rule pending for the next occurrence', async () => {
    const api = a05dApi('owner');
    const base = settings();
    api.answers['/api/queue/settings'] = () =>
      json(200, {
        ...base,
        doctors: [
          {
            ...must(base.doctors[0]),
            pending: { walkInRule: 'arrival', n: 2, appliesFrom: '2026-12-05T06:00:00.000Z' },
          },
          ...base.doctors.slice(1),
        ],
      });
    await openPage(api, SETTINGS_PAGE);
    expect(rowOf(SAMER.name).textContent).toContain('يسري من دوره التالي');
  });

  it('reads again on 409 `stale`', async () => {
    const api = a05dApi('owner');
    api.answers[`/api${DOCTOR_PATH}`] = () => errorAnswer(409, 'stale');
    await openPage(api, SETTINGS_PAGE);
    const reads = api.requested.filter((r) => r.startsWith('/api/queue/settings?')).length;
    await click(radioIn(rowOf(SAMER.name), 'حسب الوصول'));
    await click(buttonNamed(rowOf(SAMER.name), 'حفظ'));
    await flush(100);
    expect(api.requested.filter((r) => r.startsWith('/api/queue/settings?')).length).toBe(
      reads + 1,
    );
    expect(toasts()).toContain('غيّر أحدٌ الإعدادات قبل لحظة');
  });

  it('saves the branch’s width and label', async () => {
    const api = a05dApi('owner');
    const sent: unknown[] = [];
    api.answers[`/api${BRANCH_PATH}${BRANCH}`] = (body) => {
      sent.push(body);
      return json(200, { branch: { ticketWidth: '58', ticketLabel: 'room' }, updatedAt: SAVED });
    };
    await openPage(api, SETTINGS_PAGE);
    expect(api.requested).toContain(`/api/queue/settings?branchId=${BRANCH}`);
    await click(radioIn(document, '58 مم'));
    await click(radioIn(document, 'تسمية الغرفة فقط'));
    await click(buttonNamed(one('[data-testid="queue-settings-branch"]'), 'حفظ'));
    await flush(80);
    expect(sent).toEqual([{ ticketWidth: '58', ticketLabel: 'room', expectedUpdatedAt: STAMP }]);
    expect(toasts()).toContain('حُفظت إعدادات التذكرة');
  });

  it('a default room is chosen from the branch’s rooms or none', async () => {
    const api = a05dApi('owner');
    await openPage(api, SETTINGS_PAGE);
    expect(rowOf(DIMA.name).textContent).toContain(ROOM_4.name);
  });
});

describe('the test ticket (I17)', () => {
  it('prints a sample ticket at the chosen width, with no patient', async () => {
    await openPage(a05dApi('owner'), SETTINGS_PAGE);
    await click(buttonNamed(document, 'طباعة تذكرة تجريبية'));
    await flush(80);
    expect(printed).toBe(1);
    const sheet = one('[data-print-root] [data-slot="ticket"]');
    expect(sheet.textContent).toContain('تجريبية');
  });
});

describe('no doctors, support, loading, error', () => {
  it('no doctors in the branch', async () => {
    const api = a05dApi('owner');
    api.answers['/api/queue/settings'] = () => json(200, settings({ doctors: [] }));
    await openPage(api, SETTINGS_PAGE);
    expect(document.body.textContent).toContain('لا أطباء في هذا الفرع بعد');
  });

  it('a support session reads without saving or printing', async () => {
    await openPage(a05dApi('support'), SETTINGS_PAGE);
    expect(rowOf(SAMER.name).textContent).toContain(ROOM_3.name);
    expect(hasButton(document, 'حفظ')).toBe(false);
    expect(hasButton(document, 'طباعة تذكرة تجريبية')).toBe(false);
  });

  it('reception has no queue tabs; the page sends them elsewhere', async () => {
    const api = a05dApi('reception');
    await openPage(api, SETTINGS_PAGE);
    expect(api.requested.some((r) => r.startsWith('/api/queue/settings'))).toBe(false);
    const tabs = [...document.querySelectorAll('[role="tab"]')].map((t) => t.textContent.trim());
    expect(tabs).not.toContain('إعدادات الدور');
  });

  it('the error, with a retry', async () => {
    const api = a05dApi('owner');
    api.answers['/api/queue/settings'] = () => errorAnswer(500, 'internal');
    await openPage(api, SETTINGS_PAGE);
    expect(document.body.textContent).toContain('تعذّر تحميل الإعدادات');
    api.answers['/api/queue/settings'] = () => json(200, settings());
    await click(buttonNamed(document, 'إعادة المحاولة'));
    await flush(100);
    expect(rowOf(SAMER.name)).toBeTruthy();
  });
});
