// Slice A-03-10: «حقول ملف المريض», as the owner approved `A03Fields` on 2026-11-27 (criteria 14,
// 15, 17, 37–39 on screen): fields by section with the type icon, flags and roles, up and down
// within a section, the two meters, archived fields with days left and restore (chart counts,
// improvement 8); the wide panel per type (lengths, value shape, choices in EditableList, default),
// required, searchable, sensitive (never searchable), print, view and edit roles, the type fixed
// on edit, the archive question; none yet, the limit full, every 409 and 400 by its row.
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CARD_NUMBER,
  type Definition,
  definition,
  definitions,
  EXEMPTION,
  INSURER,
  OLD_ID,
  REFERRAL,
} from './a03-owner-support.ts';
import { control, must, open, patientsApi, textOf } from './a03-support.ts';
import { button, click, flush, type Rendered, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

const PAGE = '/settings/patient-fields';
const LIST = '/api/patients/fields/definitions';
const CREATE = '/api/patients/fields';

function fieldsApi(list = definitions(), role: 'owner' | 'support' = 'owner'): FakeApi {
  const api = patientsApi(role);
  api.answers[LIST] = () => json(200, list);
  api.answers[CREATE] = (body) =>
    json(201, definition({ key: 'cf_9', label: (body as { label: string }).label }));
  return api;
}

async function openFields(api = fieldsApi()) {
  shown = await open(api, PAGE);
  return shown.container;
}

const panel = () =>
  must(document.querySelector<HTMLElement>('[data-testid="field-panel"]'), 'panel');
const cardOf = (page: HTMLElement, title: string) =>
  must(page.querySelector<HTMLElement>(`[aria-label="${title}"]`), title);

async function chooseOption(root: HTMLElement, label: string, option: string) {
  const trigger = control<HTMLElement>(root, label);
  await click(trigger);
  await flush(30);
  const found = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (o) => o.textContent.trim() === option,
  );
  await click(must(found, option));
  await flush(20);
}

async function setSwitch(root: HTMLElement, name: string, on: boolean) {
  const sw = control<HTMLElement>(root, name);
  if ((sw.getAttribute('aria-checked') === 'true') !== on) await click(sw);
}

async function fillText(root: HTMLElement, label: string, value: string) {
  await type(control(root, label), value);
}

describe('«حقول ملف المريض» (A03Fields): the list', () => {
  it('shows the fields by section with type, flags and roles, and the two meters', async () => {
    const page = await openFields();
    expect(page.querySelector('h1')?.textContent).toBe('حقول ملف المريض');
    const text = textOf(page);
    expect(text).toContain('ليست للبيانات الطبية');
    expect(text).toContain('4 من 20');
    expect(text).toContain('2 من 5');
    const referral = textOf(cardOf(page, 'الإحالة'));
    expect(referral).toContain('جهة الإحالة');
    expect(referral).toContain('اختيار واحد');
    expect(referral).toContain('مطلوب');
    expect(referral).toContain('يراه الكل');
    const insurance = textOf(cardOf(page, 'التأمين'));
    expect(insurance).toContain('شركة التأمين');
    expect(insurance).toContain('رقم بطاقة التأمين');
    expect(insurance).toContain('قابل للبحث');
    expect(insurance).toContain('في الطباعة');
    const exemption = textOf(cardOf(page, 'الإعفاء'));
    expect(exemption).toContain('حساس');
    expect(exemption).toContain('يراه المالك والمحاسب');
    expect(button(page, 'حقل جديد').disabled).toBe(false);
  });

  it('moves a field down within its section with the list’s stamp', async () => {
    const api = fieldsApi();
    api.answers['/api/patients/fields/order'] = () => json(200, definitions());
    const page = await openFields(api);
    const insurance = cardOf(page, 'التأمين');
    // RecordList keeps a tool at its end focusable: `aria-disabled`, not `disabled`.
    expect(button(insurance, 'نقل «شركة التأمين» للأعلى').getAttribute('aria-disabled')).toBe(
      'true',
    );
    await click(button(insurance, 'نقل «شركة التأمين» للأسفل'));
    await flush(30);
    expect(api.bodies['/api/patients/fields/order']?.at(-1)).toEqual({
      sections: [
        { title: 'الإحالة', keys: ['cf_1'] },
        { title: 'التأمين', keys: ['cf_4', 'cf_2'] },
        { title: 'الإعفاء', keys: ['cf_3'] },
      ],
      expectedUpdatedAt: definitions().listUpdatedAt,
    });
  });

  it('archived fields show their days left and values, and restore', async () => {
    const api = fieldsApi(definitions([REFERRAL, INSURER, CARD_NUMBER, EXEMPTION, OLD_ID]));
    api.answers['/api/patients/fields/cf_5/restore'] = () =>
      json(200, { ...OLD_ID, state: 'active', archivedAt: null, purgeAt: null });
    const page = await openFields(api);
    const archived = textOf(cardOf(page, 'الحقول المؤرشفة'));
    expect(archived).toContain('رقم الهوية القديم');
    expect(archived).toContain('يُحذف بعد 7 أيام مع قيمه في 52 ملفًا');
    await click(button(cardOf(page, 'الحقول المؤرشفة'), 'استعادة'));
    await flush(30);
    expect(api.calls).toContain('POST /api/patients/fields/cf_5/restore');
    expect(api.calls.filter((c) => c === `GET ${LIST}`).length).toBeGreaterThan(1);
  });

  it('none yet invites the first field', async () => {
    const page = await openFields(fieldsApi(definitions([], { searchableUsed: 0 })));
    expect(textOf(page)).toContain('لا حقول بعد');
  });

  it('the limit full disables «حقل جديد» and says why', async () => {
    const page = await openFields(fieldsApi(definitions(undefined, { used: 20 })));
    expect(button(page, 'حقل جديد').disabled).toBe(true);
    expect(textOf(page)).toContain('وصلت إلى 20 حقلًا');
  });

  it('an error offers a retry', async () => {
    const api = fieldsApi();
    api.answers[LIST] = () => errorAnswer(500, 'internal');
    const page = await openFields(api);
    expect(button(page, 'إعادة المحاولة')).toBeTruthy();
  });

  it('a support session reads it, with no add, move or edit', async () => {
    const page = await openFields(fieldsApi(definitions(), 'support'));
    expect(textOf(page)).toContain('للقراءة فقط');
    expect(textOf(page)).toContain('جهة الإحالة');
    expect(() => button(page, 'حقل جديد')).toThrow();
    expect(() => button(page, 'تعديل')).toThrow();
  });

  it('settings link to it with their use', async () => {
    const api = fieldsApi();
    api.answers['/api/clinic/settings'] = () =>
      json(200, {
        idleMinutes: 30,
        source: 'organization',
        locked: false,
        myPatientsOnly: { value: false, source: 'default', locked: false },
      });
    shown = await open(api, '/settings');
    const link = must(shown.container.querySelector(`a[href="${PAGE}"]`), 'link');
    expect(link.textContent).toContain('حقول ملف المريض');
    expect(textOf(shown.container)).toContain('4 من 20');
    expect(textOf(shown.container)).toContain('2 من 5 قابلة للبحث');
  });
});

describe('«حقول ملف المريض»: the panel', () => {
  it('a text field: lengths, value shape and roles, sent as the contract says', async () => {
    const api = fieldsApi();
    const page = await openFields(api);
    await click(button(page, 'حقل جديد'));
    const p = panel();
    expect(textOf(p)).toContain('حقل جديد');
    await fillText(p, 'الاسم بالعربية', 'رقم الملف الورقي');
    await fillText(p, 'بالإنجليزية', 'Paper file number');
    await fillText(p, 'القسم', 'الأرشيف');
    await fillText(p, 'أقل عدد أحرف', '2');
    await fillText(p, 'أكثر عدد أحرف', '10');
    await chooseOption(p, 'شكل القيمة', 'أرقام فقط');
    await setSwitch(p, 'قابل للبحث', true);
    await click(button(p, 'حفظ الحقل'));
    await flush(30);
    expect(api.bodies[CREATE]?.at(-1)).toEqual({
      label: 'رقم الملف الورقي',
      labelEn: 'Paper file number',
      type: 'text',
      section: 'الأرشيف',
      required: false,
      validation: {
        minLength: 2,
        maxLength: 10,
        min: null,
        max: null,
        pattern: { preset: 'digits', expression: null },
      },
      default: null,
      viewRoles: ['owner', 'doctor', 'receptionist', 'assistant', 'accountant'],
      editRoles: ['owner', 'receptionist'],
      sensitive: false,
      searchable: true,
      print: false,
    });
    expect(document.querySelector('[data-testid="field-panel"]')).toBeNull();
    expect(document.body.textContent).toContain('أُضيف الحقل');
  });

  it('a single choice: its choices in the EditableList, searchable not offered', async () => {
    const api = fieldsApi();
    const page = await openFields(api);
    await click(button(page, 'حقل جديد'));
    const p = panel();
    await fillText(p, 'الاسم بالعربية', 'جهة الإحالة الثانية');
    await fillText(p, 'القسم', 'الإحالة');
    await chooseOption(p, 'النوع', 'اختيار واحد');
    const list = must(p.querySelector<HTMLElement>('[role="group"]'), 'choices');
    for (const label of ['طبيب آخر', 'صيدلية']) {
      const input = must(list.querySelector<HTMLInputElement>('input'), 'add line');
      await type(input, label);
      await act(async () => {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await Promise.resolve();
      });
      await flush(10);
    }
    expect(
      control<HTMLElement>(p, 'قابل للبحث').getAttribute('aria-disabled') ??
        control<HTMLElement>(p, 'قابل للبحث').getAttribute('data-disabled'),
    ).not.toBeNull();
    await click(button(p, 'حفظ الحقل'));
    await flush(30);
    expect(api.bodies[CREATE]?.at(-1)).toMatchObject({
      type: 'single_choice',
      options: [{ label: 'طبيب آخر' }, { label: 'صيدلية' }],
      searchable: false,
      validation: { minLength: null, maxLength: null, min: null, max: null, pattern: null },
    });
  });

  it('a number: the range', async () => {
    const api = fieldsApi();
    const page = await openFields(api);
    await click(button(page, 'حقل جديد'));
    const p = panel();
    await fillText(p, 'الاسم بالعربية', 'عدد الزيارات السابقة');
    await fillText(p, 'القسم', 'الإحالة');
    await chooseOption(p, 'النوع', 'رقم');
    await fillText(p, 'أصغر قيمة', '0');
    await fillText(p, 'أكبر قيمة', '99');
    await click(button(p, 'حفظ الحقل'));
    await flush(30);
    expect(api.bodies[CREATE]?.at(-1)).toMatchObject({
      type: 'number',
      validation: { min: 0, max: 99, minLength: null, maxLength: null, pattern: null },
    });
  });

  it('sensitive and searchable together are refused before sending', async () => {
    const api = fieldsApi();
    const page = await openFields(api);
    await click(button(page, 'حقل جديد'));
    const p = panel();
    await fillText(p, 'الاسم بالعربية', 'ملاحظة');
    await fillText(p, 'القسم', 'الإحالة');
    await setSwitch(p, 'قابل للبحث', true);
    await setSwitch(p, 'حساس', true);
    expect(textOf(p)).toContain('الحساس لا يكون قابلًا للبحث');
    expect(button(p, 'حفظ الحقل').disabled).toBe(true);
    expect(api.bodies[CREATE]).toBeUndefined();
  });

  it('5 of 5 searchable: the switch is off with its reason', async () => {
    const page = await openFields(fieldsApi(definitions(undefined, { searchableUsed: 5 })));
    await click(button(page, 'حقل جديد'));
    expect(textOf(panel())).toContain('وصلت العيادة إلى 5 حقول قابلة للبحث');
  });

  const refusals: [string, Response, string][] = [
    ['409 limit_reached', errorAnswer(409, 'limit_reached'), 'لم يُحفظ الحقل'],
    [
      '409 searchable_limit',
      errorAnswer(409, 'searchable_limit'),
      'وصلت العيادة إلى 5 حقول قابلة للبحث',
    ],
    [
      '400 body.label',
      errorAnswer(400, 'validation_failed', { details: [{ path: 'body.label', code: 'custom' }] }),
      'اسم مستعمل في حقل آخر',
    ],
    [
      '400 body.options',
      errorAnswer(400, 'validation_failed', {
        details: [{ path: 'body.options', code: 'custom' }],
      }),
      'خيار مكرر',
    ],
    [
      '400 body.validation.pattern',
      errorAnswer(400, 'validation_failed', {
        details: [{ path: 'body.validation.pattern', code: 'invalid' }],
      }),
      'تعبير غير صالح',
    ],
    [
      '400 body.searchable',
      errorAnswer(400, 'validation_failed', {
        details: [{ path: 'body.searchable', code: 'invalid' }],
      }),
      'الحساس لا يكون قابلًا للبحث',
    ],
  ];
  for (const [name, answer, shownText] of refusals) {
    it(`${name} is shown in the panel`, async () => {
      const api = fieldsApi();
      api.answers[CREATE] = () => answer.clone();
      const page = await openFields(api);
      await click(button(page, 'حقل جديد'));
      const p = panel();
      await fillText(p, 'الاسم بالعربية', 'حقل');
      await fillText(p, 'القسم', 'الإحالة');
      await click(button(p, 'حفظ الحقل'));
      await flush(30);
      expect(textOf(panel())).toContain(shownText);
    });
  }

  it('edit: the type fixed, `expectedUpdatedAt` and no `type` sent; stale says reload', async () => {
    const api = fieldsApi(definitions([CARD_NUMBER]));
    api.answers['/api/patients/fields/cf_4'] = () => errorAnswer(409, 'stale');
    const page = await openFields(api);
    await click(button(page, 'تعديل'));
    const p = panel();
    expect(textOf(p)).toContain('تعديل «رقم بطاقة التأمين»');
    const trigger = control<HTMLElement>(p, 'النوع');
    expect(
      trigger.hasAttribute('disabled') ||
        trigger.getAttribute('aria-disabled') === 'true' ||
        trigger.hasAttribute('data-disabled'),
    ).toBe(true);
    await fillText(p, 'الاسم بالعربية', 'رقم البطاقة');
    await click(button(p, 'حفظ الحقل'));
    await flush(30);
    const body = must(api.bodies['/api/patients/fields/cf_4']?.at(-1)) as Record<string, unknown>;
    expect(body['type']).toBeUndefined();
    expect(body['label']).toBe('رقم البطاقة');
    expect(body['expectedUpdatedAt']).toBe(CARD_NUMBER.updatedAt);
    expect(textOf(panel())).toContain('تغيّر الحقل');
    expect(button(panel(), 'تحميل الأحدث')).toBeTruthy();
  });

  it('archive asks with the chart count, then archives', async () => {
    const api = fieldsApi(definitions([INSURER]));
    api.answers['/api/patients/fields/cf_2/archive'] = () =>
      json(200, { ...INSURER, state: 'archived' } satisfies Definition);
    const page = await openFields(api);
    await click(button(page, 'تعديل'));
    await click(button(panel(), 'أرشفة الحقل'));
    const ask = must(document.querySelector<HTMLElement>('[role="alertdialog"]'), 'question');
    expect(textOf(ask)).toContain('أرشفة حقل «شركة التأمين»؟');
    expect(textOf(ask)).toContain('184');
    await click(button(ask, 'أرشفة الحقل'));
    await flush(30);
    expect(api.calls).toContain('POST /api/patients/fields/cf_2/archive');
  });
});
