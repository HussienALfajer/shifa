// Slice A-03-09: «مريض جديد» and the edit, as the owner approved `A03Register` on 2026-11-27 — the
// wide Drawer over «المرضى»: name parts and the displayed name, the phone with the family on it and
// the relation (asked only with a holder), sex, birth date or age, previous number, doctors, the
// clinic's fields; the duplicate box (acknowledge and register anyway, hidden candidates), every
// 409 and 403 by its contract row, offline, failed with a safe retry on the same id, saved with
// the file number and «فرد آخر من العائلة»; the stale edit.
import { afterEach, describe, expect, it } from 'vitest';
import {
  card,
  chart,
  control,
  EDITOR,
  form,
  HOLDER,
  ID,
  open,
  PHONE,
  patientsApi,
  REEM,
  textOf,
} from './a03-support.ts';
import { button, click, flush, type Rendered, type as typeInto } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
});

const CREATE = '/api/patients';
const SAVE = 'حفظ الملف';
const NEW = { given: 'سامر', father: 'خالد', family: 'الحسن' };

async function openForm(api = patientsApi()) {
  shown = await open(api, '/patients');
  await click(button(shown.container, 'مريض جديد'));
  await flush(60);
  return form();
}

function radio(root: HTMLElement, name: string): HTMLElement {
  const found = [...root.querySelectorAll<HTMLElement>('[role=radio]')].find(
    (r) => r.textContent.trim() === name || r.closest('label')?.textContent.trim() === name,
  );
  if (!found) throw new Error(`no radio ${name}`);
  return found;
}

async function fill(root: HTMLElement, phone = PHONE) {
  await typeInto(control(root, 'الاسم'), NEW.given);
  await typeInto(control(root, 'اسم الأب'), NEW.father);
  await typeInto(control(root, 'الكنية'), NEW.family);
  await typeInto(control(root, 'هاتف التواصل'), phone);
  await click(radio(root, 'ذكر'));
  await click(button(root, 'العمر فقط'));
  await typeInto(control(root, 'العمر'), '45');
  await flush(450);
}

const created = (n = 85) => chart({ ...card(n, REEM), id: ID(n), fileNumber: 1285 });

describe('«مريض جديد» (A03Register)', () => {
  it('opens the wide drawer and shows the displayed name', async () => {
    const root = await openForm();
    expect(textOf(root)).toContain('مريض جديد');
    await typeInto(control(root, 'الاسم'), NEW.given);
    await typeInto(control(root, 'اسم الأب'), NEW.father);
    expect(control(root, 'يظهر في الملف والبحث').value).toBe(`${NEW.given} ${NEW.father}`);
    expect(textOf(root)).toContain('لا تكتب هنا تشخيصًا');
  });

  it('names every missing field and sends nothing', async () => {
    const api = patientsApi();
    const root = await openForm(api);
    await click(button(root, SAVE));
    expect(api.bodies[CREATE]).toBeUndefined();
    expect(textOf(root)).toContain('تحتاج إلى تصحيح');
    expect(textOf(root)).toContain('اكتب اسم المريض.');
    expect(textOf(root)).toContain('اختر الجنس.');
  });

  it('shows the family on a known phone and asks the relation', async () => {
    const api = patientsApi();
    api.answers['/api/patients/family'] = () =>
      json(200, {
        holder: { ...card(12, HOLDER, { sex: 'male' }), relation: 'holder' },
        members: [{ ...card(43, REEM), relation: 'wife' }],
      });
    const root = await openForm(api);
    await typeInto(control(root, 'هاتف التواصل'), PHONE);
    await flush(450);
    expect(api.bodies['/api/patients/family']?.at(-1)).toEqual({ phone: PHONE, excludeId: null });
    expect(textOf(root)).toContain('على هذا الهاتف عائلة من 2');
    expect(textOf(root)).toContain(HOLDER.display);
    expect(textOf(root)).toContain('صلة المريض بصاحب الهاتف');
  });

  it('makes a new phone its holder without asking', async () => {
    const root = await openForm();
    await typeInto(control(root, 'هاتف التواصل'), PHONE);
    await flush(450);
    expect(textOf(root)).toContain('رقم جديد في العيادة');
    expect(textOf(root)).not.toContain('صلة المريض بصاحب الهاتف');
  });

  it('registers with a client id and shows the file number, then another of the family', async () => {
    const api = patientsApi();
    api.answers[CREATE] = () => json(201, created());
    const root = await openForm(api);
    await fill(root);
    await click(button(root, SAVE));
    await flush(60);
    const body = api.bodies[CREATE]?.at(-1) as Record<string, unknown>;
    expect(body).toMatchObject({
      givenName: NEW.given,
      fatherName: NEW.father,
      familyName: NEW.family,
      contactPhone: PHONE,
      sex: 'male',
      age: { value: 45, unit: 'years' },
    });
    // Nothing acknowledged: the key is absent (review B1, owner's consent 2026-11-30).
    expect(body).not.toHaveProperty('acknowledgedCandidateIds');
    expect(String(body['id'])).toMatch(/^[0-9a-f-]{36}$/);
    expect(textOf(form())).toContain('سُجّل الملف 1285');
    await click(button(form(), 'فرد آخر من العائلة'));
    await flush(60);
    expect(control(form(), 'هاتف التواصل').value).toBe(PHONE);
    expect(control(form(), 'الاسم').value).toBe('');
  });

  it('warns of duplicates, and registers anyway once they are acknowledged', async () => {
    const api = patientsApi();
    const candidates = [
      { visible: true, fileNumber: 1043, reason: 'same_phone_similar_name', card: card(43, REEM) },
      { visible: false, fileNumber: 1188, reason: 'similar_name_near_birth_year', card: null },
    ];
    api.answers['/api/patients/duplicates'] = () => json(200, { candidates });
    let first = true;
    api.answers[CREATE] = () => {
      if (!first) return json(201, created());
      first = false;
      return errorAnswer(409, 'possible_duplicate', { candidates });
    };
    const root = await openForm(api);
    await fill(root);
    expect(textOf(root)).toContain(REEM.display);
    expect(textOf(root)).toContain('ملف مشابه لدى طبيب آخر');
    expect(textOf(root)).toContain('1188');
    await click(button(root, 'حفظ ملف جديد على أي حال'));
    // Not acknowledged yet: nothing sent, the box asks for the tick.
    expect(api.bodies[CREATE]).toBeUndefined();
    await click(control<HTMLElement>(root, 'تحققت: المريض ليس أيًّا من هذه الملفات'));
    await click(button(root, 'حفظ ملف جديد على أي حال'));
    await flush(60);
    expect(api.bodies[CREATE]?.at(-1)).toMatchObject({ acknowledgedCandidateIds: [ID(43)] });
  });

  it('puts a taken previous number under its field', async () => {
    const api = patientsApi();
    api.answers[CREATE] = () => errorAnswer(409, 'previous_file_number_taken');
    const root = await openForm(api);
    await fill(root);
    await typeInto(control(root, 'رقم الملف السابق'), 'A-2291');
    await click(button(root, SAVE));
    await flush(60);
    expect(textOf(root)).toContain('هذا الرقم مسجّل لملف آخر في العيادة');
  });

  it('puts a refused custom field under its control', async () => {
    const api = patientsApi();
    api.answers[CREATE] = () =>
      errorAnswer(400, 'validation_failed', {
        details: [{ path: 'body.fields.cf_4', code: 'too_small' }],
      });
    const root = await openForm(api);
    await fill(root);
    await click(button(root, SAVE));
    await flush(60);
    const card4 = control(root, 'رقم بطاقة التأمين');
    expect(card4.getAttribute('aria-invalid')).toBe('true');
  });

  it('retries a lost answer with the same id', async () => {
    const api = patientsApi();
    let lost = true;
    api.answers[CREATE] = () =>
      lost ? Promise.reject(new TypeError('network')) : json(201, created());
    const root = await openForm(api);
    await fill(root);
    await click(button(root, SAVE));
    await flush(60);
    expect(textOf(root)).toContain('لم يُحفظ الملف');
    lost = false;
    await click(button(root, 'إعادة المحاولة'));
    await flush(60);
    const [a, b] = (api.bodies[CREATE] ?? []) as { id: string }[];
    expect(a?.id).toBeDefined();
    expect(b?.id).toBe(a?.id);
    expect(textOf(form())).toContain('سُجّل الملف 1285');
  });

  it('never saves offline', async () => {
    const api = patientsApi();
    const root = await openForm(api);
    await fill(root);
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    window.dispatchEvent(new Event('offline'));
    await flush(20);
    expect(textOf(root)).toContain('لا اتصال بالإنترنت');
    expect(
      button(root, SAVE).disabled || button(root, SAVE).getAttribute('aria-disabled'),
    ).toBeTruthy();
  });
});

describe('edit (A03Register, edit and stale)', () => {
  async function openEdit(api = patientsApi()) {
    shown = await open(api, `/patients/${ID(43)}`);
    await click(button(shown.container, 'تعديل'));
    await flush(60);
    return form();
  }

  it('fills the form from the chart and sends only the change with expectedUpdatedAt', async () => {
    const api = patientsApi();
    const before = chart();
    const path = `/api/patients/${ID(43)}`;
    api.answers[path] = (body) => json(200, body ? { ...before, motherName: 'سعاد' } : before);
    const root = await openEdit(api);
    expect(textOf(root)).toContain('تعديل الملف');
    expect(control(root, 'الاسم').value).toBe(REEM.given);
    await typeInto(control(root, 'اسم الأم'), 'سعاد');
    await click(button(root, 'حفظ التعديل'));
    await flush(60);
    expect(api.bodies[path]?.at(-1)).toEqual({
      expectedUpdatedAt: before.updatedAt,
      motherName: 'سعاد',
    });
    expect(document.querySelector('[data-testid="patient-form"]')).toBeNull();
  });

  it('names who saved first on a stale edit, and reloads the latest', async () => {
    const api = patientsApi();
    const path = `/api/patients/${ID(43)}`;
    api.answers[path] = (body) =>
      body
        ? errorAnswer(409, 'stale', {
            stale: { updatedAt: new Date().toISOString(), updatedByName: EDITOR.display },
          })
        : json(200, chart());
    const root = await openEdit(api);
    await typeInto(control(root, 'اسم الأم'), 'سعاد');
    await click(button(root, 'حفظ التعديل'));
    await flush(60);
    expect(textOf(root)).toContain('عدّل غيرك هذا الملف للتو');
    expect(textOf(root)).toContain(EDITOR.display);
    const reads = api.calls.filter((c) => c === `GET ${path}`).length;
    await click(button(root, 'تحميل التعديل الأحدث'));
    await flush(60);
    expect(api.calls.filter((c) => c === `GET ${path}`).length).toBe(reads + 1);
  });
});
