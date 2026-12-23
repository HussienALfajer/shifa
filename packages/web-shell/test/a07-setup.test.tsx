// Slice A-07-15, «الإعدادات السريرية» (drawing `A07ClinicalSettings`; spec A-07 criteria 9, 21, 56; gaps
// 25, 26; improvements 21, 22): the ranges with where each comes from, what keeps them from being
// saved, a save of only what changed, one saved meanwhile, restoring, a new platform version, the
// change log, and who may do what.
import type * as VitalRanges from '@shifa/clinical-templates/vital-ranges';
import {
  AcceptPlatformRangesRequest,
  ClinicalSettings,
  ClinicalSettingsChanges,
  UpdateClinicalSettingsRequest,
} from '@shifa/contracts';
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { AID } from './a04-support.ts';
import { DIMA } from './a05-board-support.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
  routerOf,
  toasts,
} from './a05d-support.ts';
import {
  ACCEPT_API,
  CHANGES,
  CLINIC,
  clinicalSettings,
  hiddenSettings,
  LOG_API,
  SETUP_API,
  SETUP_PAGE,
  setupApi,
  withOwn,
} from './a07-setup-support.ts';
import { click, flush, type as typeInto } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

// A second published version, as one that a later release brings.
vi.mock('@shifa/clinical-templates/vital-ranges', async (load) => {
  const real = await load<typeof VitalRanges>();
  const first = real.VITAL_RANGES_2026_1;
  return {
    ...real,
    PUBLISHED_VITAL_RANGES: [
      first,
      {
        version: '2027.1',
        ranges: {
          ...first.ranges,
          child: { pulse: { low: '70', high: '120' } },
          adult: {
            ...first.ranges.adult,
            pulse: { low: '55', high: '100' },
            systolic: { low: '90', high: '129' },
          },
        },
      },
    ],
  };
});

afterEach(closePage);

const cell = (key: string) => one(`[data-testid="range-${key}"]`);
const bounds = (key: string): [HTMLInputElement, HTMLInputElement] => {
  const [low, high] = cell(key).querySelectorAll('input');
  return [must(low, 'low'), must(high, 'high')];
};
const bar = () => document.querySelector<HTMLElement>('[data-testid="save-bar"]');
const press = async (name: string, root: ParentNode = document) => {
  await click(buttonNamed(root, name));
  await flush(60);
};
const typeBound = async (key: string, side: 0 | 1, value: string) => {
  await typeInto(bounds(key)[side], value);
  await flush();
};
const PUT = '/clinical/settings';
const hoursField = () =>
  must(one('[data-testid="unsigned-hours"]').querySelector('input'), 'hours');

async function openSetup(api: FakeApi = setupApi()): Promise<FakeApi> {
  await openPage(api, SETUP_PAGE);
  return api;
}

describe('the ranges', () => {
  it('the fixtures parse with the contracts', () => {
    const own = clinicalSettings({ ranges: withOwn('pulse', '50', '95') });
    expect(ClinicalSettings.safeParse(clinicalSettings()).success).toBe(true);
    expect(ClinicalSettings.safeParse(own).success).toBe(true);
    expect(ClinicalSettingsChanges.safeParse({ items: CHANGES, next: null }).success).toBe(true);
  });

  it('say where each comes from, and what waits for the advisor', async () => {
    await openSetup(
      setupApi('owner', clinicalSettings({ ranges: withOwn('systolic', '90', '129') })),
    );
    expect(cell('pulse:adult').textContent).toContain('افتراضي شفاء 2026.1');
    expect(cell('systolic:adult').textContent).toContain(`قيمة العيادة · ${DIMA.name} 16/12/2026`);
    expect(cell('pulse:child').textContent).toContain('ينتظر المراجعة');
    expect(bounds('pulse:child').map((i) => i.value)).toEqual(['', '']);
    expect(cell('bmi:child').textContent).toContain('لا يُصنَّف لهذه الفئة');
    expect(cell('bmi:child').querySelector('input')).toBeNull();
    const page = document.body.textContent;
    expect(page).toContain('مجالات شفاء 2026.1 لم يراجعها مستشار شفاء السريري بعد');
    expect(page).toContain('للبالغين قيم مرجعية شائعة تُعلَّم بها القياسات الآن.');
    expect(page).toContain('مثل الحرارة 25–45');
    expect(bar()).toBeNull();
  });

  it('name who reviewed the platform’s', async () => {
    const platform = {
      ...clinicalSettings().platform,
      reviewedByName: DIMA.name,
      reviewedOn: '2026-12-10',
    };
    await openSetup(setupApi('owner', clinicalSettings({ platform })));
    expect(document.body.textContent).toContain('مجالات الأطفال تنتظر مراجعة مستشار شفاء السريري');
    expect(document.body.textContent).toContain(
      `راجع مجالات شفاء 2026.1 ${DIMA.name} في 10/12/2026.`,
    );
  });

  it('say so when the platform hides its own', async () => {
    await openSetup(setupApi('owner', hiddenSettings()));
    expect(document.body.textContent).toContain('أوقفت شفاء مجالاتها الافتراضية مؤقتًا');
    expect(cell('pulse:adult').textContent).toContain('بلا مجال الآن');
    expect(document.querySelector('[data-testid="sample-tile"]')).toBeNull();
  });
});

describe('a change', () => {
  it('saves only what changed, with the version it was read at', async () => {
    const api = await openSetup();
    await typeBound('systolic:adult', 1, '129');
    expect(cell('systolic:adult').textContent).toContain('عُدّل · لم يُحفظ');
    expect(bar()?.textContent).toContain('تغيير واحد لم يُحفظ');
    await typeInto(hoursField(), '36');
    expect(bar()?.textContent).toContain('تغييران لم يُحفظا');
    // The same number written another way is no change.
    await typeBound('temperature:adult', 0, '36');
    expect(bar()?.textContent).toContain('تغييران لم يُحفظا');
    const saved = clinicalSettings({
      ranges: withOwn('systolic', '90', '129'),
      unsignedAfterHours: 36,
      version: 4,
    });
    api.answers[SETUP_API] = () => json(200, saved);
    await press('احفظ');
    const [body] = bodiesOf(api, PUT);
    expect(UpdateClinicalSettingsRequest.safeParse(body).success).toBe(true);
    expect(body).toEqual({
      clinicId: CLINIC,
      expectVersion: 3,
      ranges: [{ vital: 'systolic', band: 'adult', low: '90', high: '129' }],
      unsignedAfterHours: 36,
    });
    expect(toasts()).toContain('حُفظت الإعدادات السريرية');
    expect(bar()).toBeNull();
    expect(cell('systolic:adult').textContent).toContain('قيمة العيادة');
    expect(hoursField().value).toBe('36');
  });

  it('gives a child’s band the clinic’s own range, both bounds or none', async () => {
    const api = await openSetup();
    await typeBound('pulse:child', 0, '70');
    expect(cell('pulse:child').textContent).toContain('اكتب الحدّين معًا.');
    expect(bar()?.textContent).toContain('خطأ واحد يمنع الحفظ');
    await typeBound('pulse:child', 1, '120');
    await press('احفظ');
    expect(bodiesOf(api, PUT)[0]).toEqual({
      clinicId: CLINIC,
      expectVersion: 3,
      ranges: [{ vital: 'pulse', band: 'child', low: '70', high: '120' }],
    });
  });

  it('is not saved while a value is refused', async () => {
    const api = await openSetup();
    await typeBound('temperature:adult', 0, '38.0');
    expect(cell('temperature:adult').textContent).toContain('الأدنى أكبر من الأعلى.');
    await typeInto(hoursField(), '80');
    expect(bar()?.textContent).toContain('خطآن يمنعان الحفظ');
    expect(buttonNamed(document, 'احفظ').disabled).toBe(true);
    await press('تجاهل');
    expect(bar()).toBeNull();
    expect(bounds('temperature:adult')[0].value).toBe('36.0');
    expect(bodiesOf(api, PUT)).toEqual([]);
  });

  it('shows the doctor’s tile of the range as edited', async () => {
    await openSetup();
    const tile = () => one('[data-testid="sample-tile"]').textContent;
    expect(tile()).toContain('37.9');
    expect(tile()).toContain('مرتفع');
    await typeBound('pulse:adult', 1, '90');
    expect(tile()).toContain('النبض');
    expect(tile()).toContain('91');
    // Nothing is above 100% of oxygen: a low one is shown.
    await typeBound('spo2:adult', 0, '92.');
    expect(tile()).toContain('91');
    expect(tile()).toContain('منخفض');
  });

  it('restores the platform’s range, and takes that back', async () => {
    const read = clinicalSettings({ ranges: withOwn('systolic', '90', '129') });
    const api = await openSetup(setupApi('owner', read));
    const name = 'الضغط الانقباضي، 18 سنة وأكثر';
    await press(`استعد الافتراضي: ${name}`);
    expect(bounds('systolic:adult').map((i) => i.value)).toEqual(['90', '139']);
    expect(cell('systolic:adult').textContent).toContain('يعود إلى الافتراضي عند الحفظ');
    await press(`تراجع عن استعادة الافتراضي: ${name}`);
    expect(bar()).toBeNull();
    await press(`استعد الافتراضي: ${name}`);
    await press('احفظ');
    expect(bodiesOf(api, PUT)[0]).toEqual({
      clinicId: CLINIC,
      expectVersion: 3,
      ranges: [{ vital: 'systolic', band: 'adult', low: null, high: null }],
    });
  });

  it('names who saved meanwhile, and reads again', async () => {
    const api = await openSetup();
    await typeBound('pulse:adult', 1, '95');
    const stale = { updatedAt: '2026-12-16T08:00:00.000Z', updatedByName: DIMA.name };
    api.answers[SETUP_API] = () => errorAnswer(409, 'stale', { stale });
    await press('احفظ');
    expect(document.body.textContent).toContain(`حفظ ${DIMA.name} قيمًا أخرى في 16/12/2026 11:00`);
    expect(bounds('pulse:adult')[1].value).toBe('95');
    const fresh = clinicalSettings({ ranges: withOwn('pulse', '50', '90'), version: 4 });
    api.answers[SETUP_API] = () => json(200, fresh);
    await press('حمّل القيم الجديدة');
    expect(bounds('pulse:adult')[1].value).toBe('90');
    expect(bar()).toBeNull();
  });

  it('stays on the page when the server does not answer', async () => {
    const api = await openSetup();
    await typeBound('pulse:adult', 1, '95');
    api.answers[SETUP_API] = () => errorAnswer(500, 'internal_error');
    await press('احفظ');
    expect(document.body.textContent).toContain('تغييراتك باقية في الصفحة');
    expect(bounds('pulse:adult')[1].value).toBe('95');
  });

  it('is asked about before leaving', async () => {
    await openSetup();
    await typeBound('pulse:adult', 1, '95');
    await act(async () => {
      void routerOf().navigate({ to: '/settings' });
      await Promise.resolve();
    });
    await flush(60);
    expect(dialog().textContent).toContain('مغادرة الصفحة دون حفظ؟');
    await press('البقاء', dialog());
    expect(routerOf().state.location.pathname).toBe(SETUP_PAGE);
    expect(bounds('pulse:adult')[1].value).toBe('95');
  });
});

describe('a new platform version', () => {
  const waiting = () => {
    const platform = { ...clinicalSettings().platform, newVersion: '2027.1' };
    return clinicalSettings({ platform, ranges: withOwn('systolic', '85', '125') });
  };

  it('shows what changes here, and is taken once the owner agrees', async () => {
    const api = await openSetup(setupApi('owner', waiting()));
    expect(one('[data-testid="new-version"]').textContent).toContain('افتراضيات شفاء 2027.1 متاحة');
    expect(cell('pulse:adult').textContent).toContain('افتراضي 2026.1 · الجديد 55–100');
    await press('راجع واعتمد');
    const listed = one('[data-testid="accept-changes"]').textContent;
    expect(listed).toContain('النبض، 18 سنة وأكثر: كان 60–100 ويصير 55–100');
    expect(listed).toContain('النبض، 1–17 سنة: كان ينتظر المراجعة ويصير 70–120');
    // The clinic's own stays, so it is not listed.
    expect(listed).not.toContain('الضغط الانقباضي');
    const platform = { ...waiting().platform, version: '2027.1', newVersion: null };
    api.answers[ACCEPT_API] = () => json(200, { ...waiting(), platform, version: 4 });
    await press('اعتمدها', dialog());
    const [body] = bodiesOf(api, '/clinical/settings/accept-platform-version');
    expect(AcceptPlatformRangesRequest.safeParse(body).success).toBe(true);
    expect(body).toEqual({ clinicId: CLINIC, version: '2027.1' });
    expect(toasts()).toContain('اعتُمدت افتراضيات شفاء 2027.1');
    expect(document.querySelector('[data-testid="new-version"]')).toBeNull();
  });

  it('waits for unsaved changes', async () => {
    await openSetup(setupApi('owner', waiting()));
    await typeBound('pulse:adult', 1, '95');
    expect(buttonNamed(document, 'راجع واعتمد').disabled).toBe(true);
    expect(one('[data-testid="new-version"]').textContent).toContain('احفظ تغييراتك أو تجاهلها');
  });

  it('reads again when it is no longer the one waiting', async () => {
    const api = await openSetup(setupApi('owner', waiting()));
    await press('راجع واعتمد');
    api.answers[ACCEPT_API] = () => errorAnswer(409, 'stale');
    await press('اعتمدها', dialog());
    expect(dialog().textContent).toContain('لم يعد هذا الإصدار هو المنتظر');
    api.answers[SETUP_API] = () => json(200, clinicalSettings({ version: 5 }));
    await press('رجوع', dialog());
    expect(noDialog()).toBe(true);
    expect(document.querySelector('[data-testid="new-version"]')).toBeNull();
  });
});

describe('the change log', () => {
  it('says who changed what, from what to what', async () => {
    const api = await openSetup();
    await press('سجل التغييرات');
    const log = () => one('[data-testid="settings-log"]').textContent;
    expect(log()).toContain('الضغط الانقباضي، 18 سنة وأكثر');
    expect(log()).toContain('من الافتراضي إلى 90–129');
    expect(log()).toContain('من 24 ساعة إلى 12 ساعة');
    expect(log()).toContain('عضو سابق');
    expect(log()).toContain('من 2026.1 إلى 2027.1');
    expect(log()).toContain(`${DIMA.name} · 16/12/2026 11:00`);
    expect(hasButton(document, 'أقدم')).toBe(false);
    expect(api.requested).toContain(LOG_API);
  });

  it('reads older ones by the last id', async () => {
    const api = setupApi();
    const [first, second] = CHANGES;
    api.answers[LOG_API] = (_body, url) =>
      url.searchParams.get('before') === null
        ? json(200, { items: [first], next: AID(750) })
        : json(200, { items: [second], next: null });
    await openSetup(api);
    await press('سجل التغييرات');
    await press('أقدم');
    expect(api.requested).toContain(`${LOG_API}?before=${AID(750)}`);
    expect(one('[data-testid="settings-log"]').textContent).toContain('مدة «بانتظار التوقيع»');
    expect(hasButton(document, 'أقدم')).toBe(false);
  });

  it('says when there is none, and when it did not load', async () => {
    const api = await openSetup();
    api.answers[LOG_API] = () => errorAnswer(500, 'internal_error');
    await press('سجل التغييرات');
    expect(dialog().textContent).toContain('تعذّر تحميل السجل');
    api.answers[LOG_API] = () => json(200, { items: [], next: null });
    await press('إعادة المحاولة', dialog());
    expect(dialog().textContent).toContain('لا تغيير بعد');
  });
});

describe('who and when', () => {
  it('is reached from the clinic’s settings, and leads to what waits by doctor', async () => {
    await openPage(setupApi(), '/settings');
    expect(document.querySelector(`a[href="${SETUP_PAGE}"]`)?.textContent).toBe(
      'الإعدادات السريرية',
    );
    await closePage();
    await openSetup();
    expect(document.querySelector('main a[href="/visits/unsigned"]')).not.toBeNull();
  });

  it('reads nothing for a member without the key', async () => {
    const api = await openSetup(setupApi('reception'));
    expect(document.body.textContent).toContain('يغيّرها من يملك «إعداد السجل السريري»');
    expect(api.calls).not.toContain(`GET ${SETUP_API}`);
  });

  it('is read only in a support session', async () => {
    await openSetup(setupApi('support'));
    expect(document.body.textContent).toContain('جلسة الدعم ترى الإعدادات ولا تغيّرها.');
    expect(bounds('pulse:adult')[0].disabled).toBe(true);
    expect(hoursField().disabled).toBe(true);
    expect(hasButton(document, 'سجل التغييرات')).toBe(true);
  });

  it('keeps what was typed when the connection goes', async () => {
    await openSetup();
    await typeBound('pulse:adult', 1, '95');
    await act(async () => {
      onlineManager.setOnline(false);
      await Promise.resolve();
    });
    expect(document.body.textContent).toContain('الحفظ يحتاج اتصالًا.');
    expect(bounds('pulse:adult')[1].value).toBe('95');
    expect(buttonNamed(document, 'احفظ').disabled).toBe(true);
  });

  it('says when it did not load, and tries again', async () => {
    const api = setupApi();
    api.answers[SETUP_API] = () => errorAnswer(500, 'internal_error');
    await openSetup(api);
    expect(document.body.textContent).toContain('تعذّر تحميل الإعدادات');
    api.answers[SETUP_API] = () => json(200, clinicalSettings());
    await press('إعادة المحاولة');
    expect(bounds('pulse:adult')[0].value).toBe('60');
  });
});
