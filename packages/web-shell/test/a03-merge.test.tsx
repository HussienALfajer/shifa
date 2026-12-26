// Slice A-03-10: the owner merges two charts of one person, as the owner approved `A03Merge` on
// 2026-11-27 (criteria 8, 34, 35 on screen): «دمج مع ملف آخر» in the chart's «المزيد», the other
// chart picked (active only, this one left out, an archived one refused without a request), the
// two charts side by side with the older kept, a choice per differing field, what is joined, the
// question naming both file numbers, done; states not active, stale and not found.
import type { Schemas } from '@shifa/api-client-ts';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ARCHIVED,
  lastQuery,
  MERGE_RESULT,
  OTHER,
  OTHER_PHONE,
  preview,
  queries,
  radioGroup,
  radioReading,
  TWIN,
} from './a03-owner-support.ts';
import {
  chart,
  ID,
  must,
  national,
  OLD_DOCTOR,
  open,
  PHONE,
  patientsApi,
  REEM,
  result,
  textOf,
} from './a03-support.ts';
import { button, click, flush, type Rendered, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

const MERGE = `/patients/${ID(43)}/merge`;
const PREVIEW = `/api/patients/${ID(43)}/merge-preview`;
const POST = `/api/patients/${ID(43)}/merge`;

function mergeApi(): FakeApi {
  const api = patientsApi('owner');
  api.answers['/api/patients/search'] = () =>
    json(200, {
      results: [
        result(77, TWIN, { contactPhone: OTHER_PHONE, matchedBy: 'name_variant' }),
        result(14, REEM, { fileNumber: ARCHIVED.fileNumber, state: 'archived' }),
      ],
      truncated: false,
      limitedToMyPatients: false,
    });
  api.answers[PREVIEW] = () => json(200, preview());
  api.answers[POST] = () => json(200, MERGE_RESULT);
  return api;
}

const dialogText = () =>
  [...document.querySelectorAll('[role="alertdialog"]')].map((d) => d.textContent).join(' ');

async function pick(page: HTMLElement) {
  await type(must(page.querySelector<HTMLInputElement>('input[type="search"]')), 'ريم الحلبي');
  await flush(400);
  await click(button(must(page.querySelector('[aria-label="ملفات للدمج"]')), 'اختيار'));
  await flush(30);
}

describe('merge (A03Merge)', () => {
  it('opens from the chart’s «المزيد» for the owner', async () => {
    const api = mergeApi();
    shown = await open(api, `/patients/${ID(43)}`);
    await click(button(shown.container, 'المزيد'));
    const item = [...document.querySelectorAll('[role="menuitem"]')].find((m) =>
      m.textContent.includes('دمج مع ملف آخر'),
    );
    expect(must(item).getAttribute('aria-disabled')).not.toBe('true');
    await click(must(item));
    await flush(30);
    expect(shown.router.state.location.pathname).toBe(MERGE);
  });

  it('is not offered without `allowed.merge`', async () => {
    const api = patientsApi('owner');
    api.answers[`/api/patients/${ID(43)}`] = () =>
      json(
        200,
        chart({
          allowed: { edit: true, archive: true, restore: false, merge: false, readLog: true },
        }),
      );
    shown = await open(api, `/patients/${ID(43)}`);
    await click(button(shown.container, 'المزيد'));
    const items = [...document.querySelectorAll('[role="menuitem"]')].map((m) => m.textContent);
    expect(items.join(' ')).not.toContain('دمج مع ملف آخر');
  });

  it('searches for the other chart with this one left out and merged charts never returned', async () => {
    const api = mergeApi();
    shown = await open(api, MERGE);
    const page = shown.container;
    expect(textOf(page)).toContain('دمج ملفين للمريض نفسه');
    expect(textOf(page)).toContain('اختر الملف الآخر');
    await type(must(page.querySelector<HTMLInputElement>('input[type="search"]')), 'ريم الحلبي');
    await flush(400);
    expect(api.bodies['/api/patients/search']?.at(-1)).toEqual({
      term: 'ريم الحلبي',
      excludeId: ID(43),
      forMerge: true,
    });
    const list = textOf(must(page.querySelector('[aria-label="ملفات للدمج"]')));
    expect(list).toContain(TWIN.display);
    expect(list).toContain('1077');
    expect(list).toContain('مؤرشف');
    // The search term never reaches a URL: the page's address stays the chart id only.
    expect(shown.router.state.location.href).toBe(MERGE);
    // No chart read on this page (each read is audited): only search.
    expect(api.calls).not.toContain(`GET /api/patients/${ID(43)}`);
  });

  it('an empty answer shows the list’s empty state', async () => {
    const api = mergeApi();
    api.answers['/api/patients/search'] = () =>
      json(200, { results: [], truncated: false, limitedToMyPatients: false });
    shown = await open(api, MERGE);
    await type(
      must(shown.container.querySelector<HTMLInputElement>('input[type="search"]')),
      'سامر',
    );
    await flush(400);
    expect(textOf(shown.container)).toContain('لا ملف آخر يطابق');
  });

  it('choosing an archived chart says it cannot be merged, without a request', async () => {
    const api = mergeApi();
    shown = await open(api, MERGE);
    const page = shown.container;
    await type(must(page.querySelector<HTMLInputElement>('input[type="search"]')), 'ريم');
    await flush(400);
    const buttons = [
      ...must(page.querySelector('[aria-label="ملفات للدمج"]')).querySelectorAll('button'),
    ].filter((b) => b.textContent.trim() === 'اختيار');
    await click(must(buttons[1]));
    expect(textOf(page)).toContain('لا يُدمج ملف مؤرشف أو مدموج');
    expect(api.calls.some((c) => c.includes('merge-preview'))).toBe(false);
  });

  it('compares the two charts: the older kept, the differences, the same count and what is joined', async () => {
    const api = mergeApi();
    const seen = queries(api);
    shown = await open(api, MERGE);
    const page = shown.container;
    await pick(page);
    const q = lastQuery(api, seen, '/merge-preview');
    expect(q.get('other')).toBe(OTHER.id);
    expect(q.get('keep')).toBeNull();
    const text = textOf(page);
    expect(text).toContain('أي ملف يبقى؟');
    expect(text).toContain('يبقى');
    expect(text).toContain('يصير مدموجًا');
    expect(text).toContain(REEM.display);
    expect(text).toContain(TWIN.display);
    expect(text).toContain('38');
    expect(text).toContain('فرع الجميلية');
    // One choice per differing field, the kept value chosen.
    const family = radioGroup(page, 'الكنية');
    expect(textOf(family)).toContain('الحلبي');
    expect(textOf(family)).toContain('الحلبى');
    expect(radioReading(family, 'الحلبي').getAttribute('aria-checked')).toBe('true');
    const phones = textOf(radioGroup(page, 'هاتف التواصل'));
    expect(phones).toContain(national(PHONE));
    expect(phones).toContain(national(OTHER_PHONE));
    const birth = textOf(radioGroup(page, 'تاريخ الميلاد'));
    expect(birth).toContain('14/05/1992');
    expect(birth).toContain('~');
    const previous = textOf(radioGroup(page, 'رقم الملف السابق'));
    expect(previous).toContain('A-1180');
    expect(previous).toContain('—');
    expect(text).toContain('6 حقول متطابقة');
    // Joined: filled fields, joined doctors, the family phone.
    expect(text).toContain('شركة التأمين');
    expect(text).toContain('رقم بطاقة التأمين');
    expect(text).toContain(OLD_DOCTOR.display);
    expect(text).toContain(national(PHONE));
    expect(button(page, 'دمج 1077 في 1043')).toBeTruthy();
  });

  it('names what the merge deletes before the question and in it (audit PAT-05)', async () => {
    const api = mergeApi();
    const field = (value: string): Schemas['PatientChartField'] => ({
      key: 'cf_7',
      label: 'رقم التأمين',
      section: 'التأمين',
      order: 0,
      type: 'text',
      value,
      sensitive: false,
      options: [],
    });
    const dropped = [{ keep: field('قديم-11'), other: field('جديد-22') }];
    api.answers[PREVIEW] = () =>
      json(200, { ...preview(), fieldsDropped: dropped, fieldsDroppedHidden: 1 });
    shown = await open(api, MERGE);
    const page = shown.container;
    await pick(page);
    const text = textOf(page);
    expect(text).toContain('قيم تُحذف نهائيًا من الملف 1077');
    expect(text).toContain('رقم التأمين');
    expect(text).toContain('تلزم كتابتها في الملف 1043 قبل الدمج، فتحلّ محل قيمته الحالية.');
    expect(text).toContain('تبقى «قديم-11» · تُحذف «جديد-22»');
    expect(text).toContain('قيمة حقل واحد لا يظهر لك');
    expect(text).not.toContain('لا يُحذف شيء');
    await click(button(page, 'دمج 1077 في 1043'));
    expect(dialogText()).toContain('تُحذف نهائيًا من الملف 1077 قيم: رقم التأمين');
    expect(dialogText()).toContain('قيمة حقل واحد لا يظهر لك');
    expect(dialogText()).not.toContain('لا يُحذف أي منهما');
  });

  it('says nothing of deletion when the clinic fields agree', async () => {
    const api = mergeApi();
    shown = await open(api, MERGE);
    await pick(shown.container);
    expect(textOf(shown.container)).not.toContain('تُحذف نهائيًا');
    await click(button(shown.container, 'دمج 1077 في 1043'));
    expect(dialogText()).not.toContain('تُحذف');
  });

  it('keeping the other chart asks the preview again with `keep`', async () => {
    const api = mergeApi();
    const seen = queries(api);
    shown = await open(api, MERGE);
    const page = shown.container;
    await pick(page);
    api.answers[PREVIEW] = () => json(200, preview(true));
    await click(radioReading(radioGroup(page, 'الملف الباقي'), '1077'));
    await flush(30);
    expect(lastQuery(api, seen, '/merge-preview').get('keep')).toBe(OTHER.id);
    expect(button(page, 'دمج 1043 في 1077')).toBeTruthy();
  });

  it('asks with both numbers, then merges with the choices and both stamps', async () => {
    const api = mergeApi();
    shown = await open(api, MERGE);
    const page = shown.container;
    await pick(page);
    // Take the other chart's phone.
    await click(radioReading(radioGroup(page, 'هاتف التواصل'), national(OTHER_PHONE)));
    await click(button(page, 'دمج 1077 في 1043'));
    expect(dialogText()).toContain('دمج الملف 1077 في الملف 1043؟');
    expect(dialogText()).toContain('لا يمكن التراجع');
    await click(
      button(must(document.querySelector<HTMLElement>('[role="alertdialog"]')), 'دمج نهائيًا'),
    );
    await flush(30);
    expect(api.bodies[POST]?.at(-1)).toEqual({
      otherId: OTHER.id,
      choices: {
        familyName: 'keep',
        contactPhone: 'other',
        birthDate: 'keep',
        previousFileNumber: 'keep',
      },
      expectedUpdatedAt: preview().expectedUpdatedAt,
    });
    const text = textOf(page);
    expect(text).toContain('دُمج الملف 1077 في الملف 1043');
    const link = must(page.querySelector(`a[href="/patients/${ID(43)}"]`));
    expect(link.textContent).toContain('فتح الملف 1043');
  });

  it('keeping the other chart merges into it', async () => {
    const api = mergeApi();
    api.answers[`/api/patients/${ID(77)}/merge`] = () =>
      json(200, { ...MERGE_RESULT, id: ID(77), fileNumber: 1077, mergedFileNumbers: [1043] });
    shown = await open(api, MERGE);
    const page = shown.container;
    await pick(page);
    api.answers[PREVIEW] = () => json(200, preview(true));
    await click(radioReading(radioGroup(page, 'الملف الباقي'), '1077'));
    await flush(30);
    await click(button(page, 'دمج 1043 في 1077'));
    await click(
      button(must(document.querySelector<HTMLElement>('[role="alertdialog"]')), 'دمج نهائيًا'),
    );
    await flush(30);
    expect(api.bodies[`/api/patients/${ID(77)}/merge`]?.at(-1)).toMatchObject({ otherId: ID(43) });
    expect(textOf(page)).toContain('دُمج الملف 1043 في الملف 1077');
  });

  it('a 409 `stale` says nothing was merged and loads the latest', async () => {
    const api = mergeApi();
    api.answers[POST] = () => errorAnswer(409, 'stale');
    shown = await open(api, MERGE);
    const page = shown.container;
    await pick(page);
    await click(button(page, 'دمج 1077 في 1043'));
    await click(
      button(must(document.querySelector<HTMLElement>('[role="alertdialog"]')), 'دمج نهائيًا'),
    );
    await flush(30);
    expect(textOf(page)).toContain('لم يتم الدمج');
    const before = api.calls.filter((c) => c.includes('merge-preview')).length;
    await click(button(page, 'تحميل الأحدث'));
    await flush(30);
    expect(api.calls.filter((c) => c.includes('merge-preview')).length).toBe(before + 1);
    expect(textOf(page)).not.toContain('لم يتم الدمج');
  });

  it('a 409 `patient_not_active` on the preview or the merge shows the refusal', async () => {
    const api = mergeApi();
    api.answers[PREVIEW] = () => errorAnswer(409, 'patient_not_active');
    shown = await open(api, MERGE);
    await pick(shown.container);
    expect(textOf(shown.container)).toContain('لا يُدمج ملف مؤرشف أو مدموج');
    expect(textOf(shown.container)).not.toContain('أي ملف يبقى؟');
  });

  it('a 404 goes back to the chart', async () => {
    const api = mergeApi();
    api.answers[PREVIEW] = () => errorAnswer(404, 'not_found');
    shown = await open(api, MERGE);
    await pick(shown.container);
    await flush(30);
    expect(shown.router.state.location.pathname).toBe(`/patients/${ID(43)}`);
  });

  it('a member without `patients.merge` is sent back to the chart', async () => {
    const api = patientsApi('receptionist');
    shown = await open(api, MERGE);
    await flush(30);
    expect(shown.router.state.location.pathname).toBe(`/patients/${ID(43)}`);
  });
});
