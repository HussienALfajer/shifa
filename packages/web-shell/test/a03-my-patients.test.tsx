// Slice A-03-10: clinic settings «المرضى», as the owner approved `A03MyPatients` on 2026-11-27
// (criteria 11, 41 on screen): «مرضاي فقط» with where it comes from, the A-02 lock, its impact in
// numbers (improvement 7), saved and failed; the link to «حقول ملف المريض» with its use.
import { afterEach, describe, expect, it } from 'vitest';
import { definitions, IMPACT, settings } from './a03-owner-support.ts';
import { control, open, patientsApi, textOf } from './a03-support.ts';
import { click, flush, type Rendered } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

const SETTINGS = '/api/clinic/settings';

function settingsApi(state = settings(), role: 'owner' | 'support' = 'owner'): FakeApi {
  const api = patientsApi(role);
  api.answers[SETTINGS] = () => json(200, state);
  api.answers['/api/patients/my-patients/impact'] = () => json(200, IMPACT);
  api.answers['/api/patients/fields/definitions'] = () => json(200, definitions());
  return api;
}

async function openSettings(api = settingsApi()) {
  shown = await open(api, '/settings');
  return shown.container;
}

const card = (page: HTMLElement) => {
  const heading = [...page.querySelectorAll('h2')].find((h) => h.textContent === 'مرضاي فقط');
  if (!heading) throw new Error('no «مرضاي فقط» card');
  return heading.closest<HTMLElement>('[data-testid="my-patients"]') ?? page;
};
const theSwitch = (page: HTMLElement) =>
  control<HTMLElement>(card(page), 'يرى الطبيب ملفات مرضاه فقط');

describe('clinic settings «المرضى» (A03MyPatients)', () => {
  it('off by default: the source line and the impact in numbers', async () => {
    const page = await openSettings();
    const text = textOf(card(page));
    expect(page.textContent).toContain('المرضى');
    expect(theSwitch(page).getAttribute('aria-checked')).toBe('false');
    expect(text).toContain('الإعداد الافتراضي لشفاء');
    expect(text).toContain('أثر الإعداد');
    expect(text).toContain('3 من 4');
    expect(text).toContain('214');
  });

  it('on, chosen by the clinic', async () => {
    const page = await openSettings(
      settingsApi(settings({ value: true, source: 'organization', locked: false })),
    );
    expect(theSwitch(page).getAttribute('aria-checked')).toBe('true');
    expect(textOf(card(page))).toContain('اختارته عيادتك.');
  });

  it('locked by the administration: badge, callout, the switch disabled, no impact', async () => {
    const page = await openSettings(
      settingsApi(settings({ value: true, source: 'platform', locked: true })),
    );
    const text = textOf(card(page));
    expect(text).toContain('مقفل من الإدارة');
    expect(text).toContain('قفلت إدارة شفاء هذا الإعداد');
    expect(text).toContain('من: الإدارة');
    expect(text).not.toContain('أثر الإعداد');
    const sw = theSwitch(page);
    expect(
      sw.hasAttribute('disabled') ||
        sw.getAttribute('aria-disabled') === 'true' ||
        sw.hasAttribute('data-disabled'),
    ).toBe(true);
  });

  it('turning it on sends `myPatientsOnly` alone and says it is on', async () => {
    const api = settingsApi();
    api.answers[SETTINGS] = (body) =>
      body === undefined
        ? json(200, settings())
        : json(200, settings({ value: true, source: 'organization', locked: false }));
    const page = await openSettings(api);
    await click(theSwitch(page));
    await flush(30);
    expect(api.bodies[SETTINGS]?.at(-1)).toEqual({ myPatientsOnly: true });
    expect(textOf(card(page))).toContain('فُعّل «مرضاي فقط»');
    expect(theSwitch(page).getAttribute('aria-checked')).toBe('true');
    // The impact is read again.
    expect(api.calls.filter((c) => c === 'GET /api/patients/my-patients/impact').length).toBe(2);
  });

  it('a lost answer keeps the setting and says it was not saved', async () => {
    const api = settingsApi();
    api.answers[SETTINGS] = (body) =>
      body === undefined ? json(200, settings()) : Promise.reject(new TypeError('offline'));
    const page = await openSettings(api);
    await click(theSwitch(page));
    await flush(30);
    expect(textOf(card(page))).toContain('لم يُحفظ الإعداد');
    expect(theSwitch(page).getAttribute('aria-checked')).toBe('false');
  });

  it('a 409 `setting_locked` reads again into the locked state', async () => {
    const api = settingsApi();
    let locked = false;
    api.answers[SETTINGS] = (body) => {
      if (body !== undefined) {
        locked = true;
        return errorAnswer(409, 'setting_locked');
      }
      return json(
        200,
        locked ? settings({ value: true, source: 'platform', locked: true }) : settings(),
      );
    };
    const page = await openSettings(api);
    await click(theSwitch(page));
    await flush(40);
    expect(textOf(card(page))).toContain('مقفل من الإدارة');
  });

  it('the impact failing leaves it out', async () => {
    const api = settingsApi();
    api.answers['/api/patients/my-patients/impact'] = () => errorAnswer(500, 'internal');
    const page = await openSettings(api);
    expect(textOf(card(page))).not.toContain('أثر الإعداد');
    expect(theSwitch(page)).toBeTruthy();
  });

  it('a support session reads it, the switch disabled', async () => {
    const page = await openSettings(settingsApi(settings(), 'support'));
    const sw = theSwitch(page);
    expect(
      sw.hasAttribute('disabled') ||
        sw.getAttribute('aria-disabled') === 'true' ||
        sw.hasAttribute('data-disabled'),
    ).toBe(true);
  });
});
