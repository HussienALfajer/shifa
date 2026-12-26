// Slice A-06-10 checkpoint 3: «إعدادات الفوترة» as the owner approved `A06Settings` (2026-12-11;
// spec A-06 criteria 1–4, 6, 32; gaps 54–58): one page saved at once with what changed only; the
// currencies per branch (the last one and one an open drawer holds cannot be turned off; the
// drawers named on a 409), the cash units, the display, the limits, the expense categories; every
// save answer; the base currency, locked after the first posting or changed with a reason; the
// accountant's denied page, the support session, offline, the error.
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chooseOption } from './a04-book-support.tsx';
import { goOffline } from './a04s-support.ts';
import {
  OWNER,
  SECOND_CASHIER,
  SETTINGS,
  sessionDay,
  settings,
  setupApi,
  UNLOCKED,
} from './a06-setup-support.ts';
import {
  AZAZ,
  AZAZ_NAME,
  bodiesOf,
  buttonNamed,
  CASHIER,
  closePage,
  context,
  hasButton,
  ID,
  must,
  openPage,
  requestsTo,
  SHAHBA,
  SHAHBA_NAME,
} from './a06-support.ts';
import { atFixtureTime } from './a06o-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(async () => {
  await closePage();
  vi.useRealTimers();
});

const group = (root: ParentNode, label: string) =>
  must(root.querySelector<HTMLElement>(`[role="group"][aria-label="${label}"]`), label);
const switchIn = (root: ParentNode, words: string) =>
  must(
    [...root.querySelectorAll<HTMLElement>('[role="switch"]')].find(
      (s) => s.closest('label')?.textContent.includes(words) === true,
    ),
    `switch ${words}`,
  );
const disabled = (el: HTMLElement) =>
  el.hasAttribute('disabled') ||
  el.getAttribute('aria-disabled') === 'true' ||
  el.hasAttribute('data-disabled');
const dialog = () => document.body.querySelector<HTMLElement>('[role="alertdialog"]');
const save = (root: HTMLElement) => buttonNamed(root, 'حفظ');

async function saved(root: HTMLElement): Promise<void> {
  await click(save(root));
  await flush(60);
}

describe('reading the settings', () => {
  it('shows each branch’s currencies, the units, the display, the limits and who saved last', async () => {
    const api = setupApi();
    const root = await openPage(api, SETTINGS);
    expect(root.querySelector('h1')?.textContent).toBe('إعدادات الفوترة');
    const text = root.textContent;
    expect(text).toContain('آخر حفظ 28/11/2026');
    expect(text).toContain(OWNER);
    for (const title of ['العملات في كل فرع', 'وحدة النقد والتقريب', 'فئات المصروف', 'الحدود']) {
      expect(text).toContain(title);
    }
    const shahba = group(root, SHAHBA_NAME);
    expect(switchIn(shahba, 'ليرة سورية').getAttribute('aria-checked')).toBe('true');
    expect(switchIn(group(root, AZAZ_NAME), 'ليرة سورية').getAttribute('aria-checked')).toBe(
      'false',
    );
    expect(field(root, 'وحدة الليرة السورية').value).toBe('10');
    expect(field(root, 'يُعدّ السعر قديمًا بعد').value).toBe('8');
    expect(field(root, 'سعر آخر للدفعة، حتى').value).toBe('3');
    expect(switchIn(root, 'عرض بالليرة السورية').getAttribute('aria-checked')).toBe('true');
    // The close threshold in each currency's units (2 units: 20 pounds, 2 dollars).
    expect(text).toContain('ليرة سورية 20');
    expect(text).toContain('قرطاسية');
    expect(disabled(save(root))).toBe(true);
  });

  it('keeps a currency an open drawer holds, and a branch’s last currency, switched on', async () => {
    const root = await openPage(setupApi(), SETTINGS);
    const shahba = group(root, SHAHBA_NAME);
    expect(disabled(switchIn(shahba, 'ليرة تركية'))).toBe(true);
    expect(shahba.textContent).toContain('في صندوق مفتوح');
    const azaz = group(root, AZAZ_NAME);
    await click(switchIn(azaz, 'دولار'));
    expect(disabled(switchIn(azaz, 'ليرة تركية'))).toBe(true);
    expect(azaz.textContent).toContain('آخر عملة في الفرع');
  });
});

describe('saving', () => {
  it('sends only what changed, with the version it read, and says it saved', async () => {
    const api = setupApi();
    const root = await openPage(api, SETTINGS);
    await click(switchIn(group(root, AZAZ_NAME), 'ليرة سورية'));
    await type(field(root, 'وحدة الليرة السورية'), '25');
    await type(field(root, 'خصم دون صلاحية إضافية، حتى'), '12.5');
    expect(root.textContent).toContain('تغييرات غير محفوظة');
    await saved(root);
    expect(bodiesOf(api, SETTINGS).at(-1)).toEqual({
      expectVersion: 4,
      branches: [{ branchId: AZAZ, enabled: ['SYP', 'TRY', 'USD'] }],
      cashUnits: [{ currency: 'SYP', unit: '25' }],
      discountLimitPct: '12.5',
    });
    expect(document.body.textContent).toContain('حُفظت الإعدادات');
    expect(root.textContent).not.toContain('تغييرات غير محفوظة');
  });

  it('sends units and percentages as the text typed, never through a float (OD-214)', async () => {
    const api = setupApi();
    const root = await openPage(api, SETTINGS);
    await type(field(root, 'وحدة الدولار'), '٠٫٢٥');
    await type(field(root, 'خصم دون صلاحية إضافية، حتى'), '12.50');
    await type(field(root, 'سعر آخر للدفعة، حتى'), '7.');
    await type(field(root, 'فرق الإغلاق دون موافقة، حتى'), '3');
    expect(root.textContent).toContain('ليرة سورية 30');
    await saved(root);
    expect(bodiesOf(api, SETTINGS).at(-1)).toEqual({
      expectVersion: 4,
      cashUnits: [{ currency: 'USD', unit: '0.25' }],
      discountLimitPct: '12.50',
      overrideMaxPct: '7',
      closeThresholdUnits: 3,
    });
  });

  it('refuses a number under its field and saves nothing until it is corrected', async () => {
    const api = setupApi();
    const root = await openPage(api, SETTINGS);
    const puts = () => bodiesOf(api, SETTINGS).length;
    await type(field(root, 'وحدة الدولار'), '0.0000001');
    // Not «0.00», which no currency has as a unit.
    expect(root.textContent).toContain('رقمان عشريان فقط: 0.01');
    expect(root.textContent).toContain('تغييرات غير محفوظة');
    expect(disabled(save(root))).toBe(true);
    await saved(root);
    expect(puts()).toBe(0);
    await type(field(root, 'وحدة الدولار'), '0.05');
    await type(field(root, 'فرق الإغلاق دون موافقة، حتى'), '101');
    expect(root.textContent).toContain('عدد الوحدات من 0 إلى 100.');
    await type(field(root, 'فرق الإغلاق دون موافقة، حتى'), '2.5');
    expect(root.textContent).toContain('رقم صحيح بلا كسور: 2 أو 3');
    expect(disabled(save(root))).toBe(true);
    await type(field(root, 'فرق الإغلاق دون موافقة، حتى'), '2');
    await type(field(root, 'خصم دون صلاحية إضافية، حتى'), '140');
    expect(root.textContent).toContain('نسبة بين صفر ومئة');
    expect(disabled(save(root))).toBe(true);
    await type(field(root, 'خصم دون صلاحية إضافية، حتى'), '20');
    await saved(root);
    expect(bodiesOf(api, SETTINGS).at(-1)).toMatchObject({
      cashUnits: [{ currency: 'USD', unit: '0.05' }],
    });
  });

  it('adds an expense category and sends the whole list in its order', async () => {
    const api = setupApi();
    const root = await openPage(api, SETTINGS);
    const list = group(root, 'فئات المصروف');
    const input = must(list.querySelector<HTMLInputElement>('input'), 'add line');
    await type(input, 'صيانة');
    await act(async () => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await Promise.resolve();
    });
    await flush(10);
    await saved(root);
    expect(bodiesOf(api, SETTINGS).at(-1)).toEqual({
      expectVersion: 4,
      expenseCategories: [
        { id: ID(50), label: 'قرطاسية', archived: false },
        { id: ID(51), label: 'نظافة', archived: false },
        { label: 'صيانة', archived: false },
      ],
    });
  });

  it('puts the override maximum’s bound under its field', async () => {
    const api = setupApi();
    api.answers['/api/billing/settings'] = (body) =>
      body === undefined
        ? json(200, settings())
        : json(400, {
            error: {
              code: 'validation_failed',
              message: 'Error',
              details: [
                { path: 'body.overrideMaxPct', code: 'custom', reason: 'override_max_bound' },
              ],
            },
          });
    const root = await openPage(api, SETTINGS);
    await type(field(root, 'سعر آخر للدفعة، حتى'), '12');
    await saved(root);
    expect(root.textContent).toContain('الحد الأعلى 10 بالمئة');
  });

  it('names the drawers that hold a currency turned off', async () => {
    const api = setupApi();
    api.answers['/api/billing/settings'] = (body) =>
      body === undefined
        ? json(
            200,
            settings({
              branches: [
                { branchId: SHAHBA, enabled: ['SYP', 'TRY', 'USD'], lockedOn: [] },
                { branchId: AZAZ, enabled: ['TRY', 'USD'], lockedOn: [] },
              ],
            }),
          )
        : json(409, {
            error: {
              code: 'currency_in_open_session',
              message: 'Error',
              sessionIds: [ID(40), ID(44)],
            },
          });
    const root = await openPage(api, SETTINGS);
    await click(switchIn(group(root, SHAHBA_NAME), 'ليرة تركية'));
    await saved(root);
    expect(requestsTo(api, '/billing/sessions').at(-1)).toContain(`branchId=${SHAHBA}`);
    const text = root.textContent;
    expect(text).toContain('في صناديق مفتوحة');
    expect(text).toContain(CASHIER);
    expect(text).toContain(SECOND_CASHIER);
  });

  it('names a drawer left from before today by the refusal ids, on the branch day', async () => {
    // Review N5: the names come by `sessionIds`, from the branch day asked on the branch's own
    // today (its zone, not Damascus's), which also lists a drawer left from an earlier day. The
    // clock stands still, so the day asked for and the day expected are one day.
    atFixtureTime();
    const api = setupApi();
    const zone = 'Pacific/Kiritimati';
    api.answers['/api/billing/context'] = (_b, url) =>
      json(200, context(url.searchParams.get('branchId') ?? SHAHBA, { timeZone: zone }));
    const day = sessionDay();
    const [first, second] = day.sessions;
    if (!first || !second) throw new Error('no sessions');
    api.answers['/api/billing/sessions'] = () =>
      json(200, {
        ...day,
        sessions: [
          first,
          { ...second, branchDay: '2026-12-01', state: 'awaiting_approval' },
          { ...second, id: ID(46), member: { memberId: ID(47), name: OWNER } },
        ],
      });
    api.answers['/api/billing/settings'] = (body) =>
      body === undefined
        ? json(
            200,
            settings({
              branches: [
                { branchId: SHAHBA, enabled: ['SYP', 'TRY', 'USD'], lockedOn: [] },
                { branchId: AZAZ, enabled: ['TRY', 'USD'], lockedOn: [] },
              ],
            }),
          )
        : json(409, {
            error: { code: 'currency_in_open_session', message: 'Error', sessionIds: [ID(44)] },
          });
    const root = await openPage(api, SETTINGS);
    await click(switchIn(group(root, SHAHBA_NAME), 'ليرة تركية'));
    await saved(root);
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(Date.now());
    expect(requestsTo(api, '/billing/sessions').at(-1)).toContain(`date=${today}`);
    const notice = root.textContent;
    expect(notice).toContain(SECOND_CASHIER);
    expect(notice).not.toContain(CASHIER);
  });

  it('says who saved first on a stale save, and reloads', async () => {
    const api = setupApi();
    api.answers['/api/billing/settings'] = (body) =>
      body === undefined
        ? json(200, settings())
        : json(409, {
            error: {
              code: 'stale',
              message: 'Error',
              stale: { updatedAt: '2026-12-02T07:20:00.000Z', updatedByName: OWNER },
            },
          });
    const root = await openPage(api, SETTINGS);
    await click(switchIn(root, 'عرض بالليرة السورية'));
    await saved(root);
    expect(root.textContent).toContain(OWNER);
    expect(root.textContent).toContain('10:20');
    const before = requestsTo(api, SETTINGS).length;
    await click(buttonNamed(root, 'إعادة التحميل'));
    await flush(60);
    expect(requestsTo(api, SETTINGS).length).toBeGreaterThan(before);
  });

  it('says a category label is already there', async () => {
    const api = setupApi();
    api.answers['/api/billing/settings'] = (body) =>
      body === undefined
        ? json(200, settings())
        : json(409, { error: { code: 'name_taken', message: 'Error', existingName: 'نظافة' } });
    const root = await openPage(api, SETTINGS);
    await click(buttonNamed(root, 'أرشفة «قرطاسية»'));
    await flush(20);
    await saved(root);
    expect(root.textContent).toContain('«نظافة»');
  });
});

describe('the base currency', () => {
  it('is locked after the first invoice, with the date', async () => {
    const root = await openPage(setupApi(), SETTINGS);
    expect(root.textContent).toContain('مقفلة منذ أول فاتورة 01/09/2026');
  });

  it('changes before the first posting through a dialog with a reason', async () => {
    const api = setupApi();
    api.answers['/api/billing/settings'] = () => json(200, UNLOCKED);
    const root = await openPage(api, SETTINGS);
    expect(root.textContent).toContain('تتغيّر حتى أول فاتورة');
    await chooseOption(root, 'العملة الأساسية', 'ليرة سورية');
    const box = must(dialog(), 'dialog');
    expect(box.textContent).toContain('تغيير العملة الأساسية إلى الليرة السورية؟');
    await click(buttonNamed(box, 'تغيير إلى الليرة السورية'));
    expect(bodiesOf(api, '/billing/settings/base')).toEqual([]);
    expect(box.textContent).toContain('اكتب السبب');
    await type(field(box, 'سبب التغيير'), 'الأسعار المحلية بالليرة');
    await click(buttonNamed(box, 'تغيير إلى الليرة السورية'));
    await flush(60);
    expect(bodiesOf(api, '/billing/settings/base')).toEqual([
      { currency: 'SYP', expectVersion: 4, reason: 'الأسعار المحلية بالليرة' },
    ]);
  });

  it('keeps the unsaved changes through a base change (backlog A-06-10 N4)', async () => {
    const api = setupApi();
    api.answers['/api/billing/settings'] = (body) =>
      json(200, body === undefined ? UNLOCKED : settings({ version: 6 }));
    api.answers['/api/billing/settings/base'] = () =>
      json(
        200,
        settings({ version: 5, base: { currency: 'SYP', locked: false, firstPostingAt: null } }),
      );
    const root = await openPage(api, SETTINGS);
    await type(field(root, 'وحدة الليرة السورية'), '25');
    await chooseOption(root, 'العملة الأساسية', 'ليرة سورية');
    const box = must(dialog(), 'dialog');
    await type(field(box, 'سبب التغيير'), 'الأسعار المحلية بالليرة');
    await click(buttonNamed(box, 'تغيير إلى الليرة السورية'));
    await flush(60);
    expect(field(root, 'وحدة الليرة السورية').value).toBe('25');
    expect(root.textContent).toContain('تغييرات غير محفوظة');
    await saved(root);
    expect(bodiesOf(api, SETTINGS).at(-1)).toEqual({
      expectVersion: 5,
      cashUnits: [{ currency: 'SYP', unit: '25' }],
    });
  });

  it('says the base locked meanwhile', async () => {
    const api = setupApi();
    api.answers['/api/billing/settings'] = () => json(200, UNLOCKED);
    api.answers['/api/billing/settings/base'] = () =>
      json(409, {
        error: {
          code: 'base_locked',
          message: 'Error',
          firstPostingAt: '2026-12-02T06:00:00.000Z',
        },
      });
    const root = await openPage(api, SETTINGS);
    await chooseOption(root, 'العملة الأساسية', 'ليرة سورية');
    const box = must(dialog(), 'dialog');
    await type(field(box, 'سبب التغيير'), 'سبب');
    await click(buttonNamed(box, 'تغيير إلى الليرة السورية'));
    await flush(60);
    expect(document.body.textContent).toContain('أُقفلت العملة الأساسية');
    expect(document.body.textContent).toContain('02/12/2026');
  });
});

describe('who sees what', () => {
  it('tells the accountant the settings are the owner’s, and reads nothing', async () => {
    const api = setupApi('accountant');
    const root = await openPage(api, SETTINGS);
    expect(root.textContent).toContain('إعدادات الفوترة للمالك');
    expect(requestsTo(api, SETTINGS)).toEqual([]);
  });

  it('shows a support session the settings, read only', async () => {
    const root = await openPage(setupApi('support'), SETTINGS);
    expect(root.textContent).toContain('جلسة دعم: قراءة فقط');
    expect(root.textContent).toContain('لا يغيّر الدعم الفني إعدادات العيادة.');
    expect(hasButton(root, 'حفظ')).toBe(false);
    expect(disabled(switchIn(group(root, AZAZ_NAME), 'ليرة سورية'))).toBe(true);
  });

  it('offline: the settings as read, nothing saved', async () => {
    const root = await openPage(setupApi(), SETTINGS);
    const back = await goOffline();
    await flush(40);
    expect(root.textContent).toContain('الإعدادات تحتاج اتصالًا');
    expect(hasButton(root, 'حفظ')).toBe(false);
    await back();
  });

  it('a failed read offers a retry', async () => {
    const api = setupApi();
    api.answers['/api/billing/settings'] = () => errorAnswer(500, 'internal');
    const root = await openPage(api, SETTINGS);
    expect(root.textContent).toContain('تعذّر تحميل الإعدادات');
    api.answers['/api/billing/settings'] = () => json(200, settings());
    await click(buttonNamed(root, 'إعادة المحاولة'));
    await flush(60);
    expect(root.querySelector('h1')?.textContent).toBe('إعدادات الفوترة');
    expect(root.textContent).toContain('العملات في كل فرع');
  });
});
