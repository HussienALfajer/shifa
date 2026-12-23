// Slice A-07-15, what its reviews found on «الإعدادات السريرية»: typing never lost to a late answer or
// a second visit, restoring while the platform hides its ranges, the first error reached from the
// bar, a version newer than this page, and an answer that comes after the session ended.
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { sessionQueryKey } from '../src/session.ts';
import { must } from './a03-support.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  one,
  openPage,
  routerOf,
  toasts,
} from './a05d-support.ts';
import {
  clinicalSettings,
  hiddenSettings,
  SETUP_API,
  SETUP_PAGE,
  setupApi,
  withOwn,
} from './a07-setup-support.ts';
import { click, flush, type as typeInto } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closePage);

const cell = (key: string) => one(`[data-testid="range-${key}"]`);
const boxes = (key: string) => [...cell(key).querySelectorAll('input')];
const highOf = (key: string) => must(boxes(key)[1], 'high');
const press = async (name: string, root: ParentNode = document) => {
  await click(buttonNamed(root, name));
  await flush(60);
};
const go = async (to: '/settings' | '/settings/clinical') => {
  await act(async () => {
    await routerOf().navigate({ to });
  });
  await flush(100);
};
const SYSTOLIC = 'الضغط الانقباضي، 18 سنة وأكثر';

/** An answer held back until the test lets it go. */
function held() {
  let release: (answer: Response) => void = () => undefined;
  const answer = new Promise<Response>((resolve) => {
    release = resolve;
  });
  return { answer: () => answer, release };
}

describe('typing', () => {
  it('starts from what the server has now on a second visit', async () => {
    const api = setupApi();
    await openPage(api, SETUP_PAGE);
    await go('/settings');
    const later = held();
    api.answers[SETUP_API] = later.answer;
    await go(SETUP_PAGE);
    // The old values are not offered while the new ones are on their way.
    expect(document.querySelector('[data-testid="range-pulse:adult"]')).toBeNull();
    later.release(json(200, clinicalSettings({ ranges: withOwn('pulse', '50', '90') })));
    await flush(60);
    expect(highOf('pulse:adult').value).toBe('90');
  });

  it('waits while a save is on its way', async () => {
    const api = setupApi();
    await openPage(api, SETUP_PAGE);
    await typeInto(highOf('pulse:adult'), '95');
    const save = held();
    api.answers[SETUP_API] = save.answer;
    await press('احفظ');
    expect(highOf('systolic:adult').disabled).toBe(true);
    expect(one('[data-testid="unsigned-hours"]').querySelector('input')?.disabled).toBe(true);
    save.release(errorAnswer(500, 'internal_error'));
    await flush(60);
    expect(highOf('systolic:adult').disabled).toBe(false);
    expect(highOf('pulse:adult').value).toBe('95');
    // Said in the bar that stays on the screen.
    expect(one('[data-testid="save-bar"]').textContent).toContain('تغييراتك باقية في الصفحة');
  });

  it('goes to the first error from the bar', async () => {
    await openPage(setupApi(), SETUP_PAGE);
    await typeInto(highOf('pulse:adult'), '50');
    await flush();
    expect(one('[data-testid="sample-waits"]').textContent).toContain('بعد تصحيح المجال');
    await press('أظهر أول خطأ');
    expect(boxes('pulse:adult')).toContain(document.activeElement);
    expect(boxes('pulse:adult').map((box) => box.getAttribute('aria-invalid'))).toEqual([
      'true',
      'true',
    ]);
  });
});

describe('while the platform hides its ranges', () => {
  it('says so though every range is the clinic’s own', async () => {
    const own = clinicalSettings().ranges.map((r) =>
      r.source === 'platform' ? { ...r, source: 'clinic' as const } : r,
    );
    await openPage(setupApi('owner', hiddenSettings({ ranges: own })), SETUP_PAGE);
    expect(document.body.textContent).toContain('أوقفت شفاء مجالاتها الافتراضية مؤقتًا');
  });

  it('restoring brings back no range, and says so', async () => {
    const read = hiddenSettings({ ranges: withOwn('systolic', '90', '129') });
    await openPage(setupApi('owner', read), SETUP_PAGE);
    await press(`استعد الافتراضي: ${SYSTOLIC}`);
    expect(cell('systolic:adult').textContent).toContain('بلا مجال عند الحفظ: لن تُعلَّم القيم');
    expect(boxes('systolic:adult').map((box) => box.value)).toEqual(['', '']);
    expect(document.querySelector('[data-testid="sample-tile"]')).toBeNull();
  });
});

describe('an answer', () => {
  it('that comes after the session ended is neither shown nor kept', async () => {
    const api = setupApi();
    await openPage(api, SETUP_PAGE);
    await typeInto(highOf('pulse:adult'), '95');
    const save = held();
    api.answers[SETUP_API] = save.answer;
    await press('احفظ');
    const { queryClient } = routerOf().options.context;
    await act(async () => {
      queryClient.clear();
      queryClient.setQueryData(sessionQueryKey, { kind: 'signed-out' });
      await Promise.resolve();
    });
    save.release(json(200, clinicalSettings({ version: 4 })));
    await flush(60);
    expect(toasts()).not.toContain('حُفظت الإعدادات السريرية');
    expect(queryClient.getQueryCache().findAll({ queryKey: ['clinic'] })).toEqual([]);
  });

  it('that fails while reading again says that the page may be old', async () => {
    const api = setupApi();
    await openPage(api, SETUP_PAGE);
    await typeInto(highOf('pulse:adult'), '95');
    api.answers[SETUP_API] = () => errorAnswer(409, 'stale');
    await press('احفظ');
    api.answers[SETUP_API] = () => errorAnswer(500, 'internal_error');
    await press('حمّل القيم الجديدة');
    expect(document.body.textContent).toContain('تعذّر التحديث: ما يظهر قد يكون قديمًا.');
    api.answers[SETUP_API] = () => json(200, clinicalSettings({ version: 4 }));
    await press('إعادة المحاولة');
    expect(document.body.textContent).not.toContain('تعذّر التحديث');
  });
});

describe('a version newer than this page', () => {
  it('is not taken unseen', async () => {
    const platform = { ...clinicalSettings().platform, newVersion: '2099.1' };
    const api = setupApi('owner', clinicalSettings({ platform }));
    await openPage(api, SETUP_PAGE);
    await press('راجع واعتمد');
    expect(dialog().textContent).toContain('صفحتك أقدم من هذا الإصدار.');
    expect(hasButton(dialog(), 'اعتمدها')).toBe(false);
    expect(bodiesOf(api, '/clinical/settings/accept-platform-version')).toEqual([]);
  });
});
