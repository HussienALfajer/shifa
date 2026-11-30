// Slice A-03-09 review: regression tests for the reviewer's findings — B1 candidates acknowledged
// only by the member's tick (never by the key alone, a new list or a retry), B2 no second audited
// chart read after an edit, B3 the relation kept when a chart moves to a held phone — and the
// form's other contract errors (403 `field_not_editable`, 409 `patient_id_taken`, 409
// `patient_archived` on an edit, a 400 on no shown field, a 5xx on archive).
import { afterEach, describe, expect, it } from 'vitest';
import {
  card,
  chart,
  control,
  form,
  HOLDER,
  ID,
  must,
  open,
  PHONE,
  patientsApi,
  phone,
  REEM,
  textOf,
} from './a03-support.ts';
import { button, click, flush, type Rendered, type as typeInto } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

const CREATE = '/api/patients';
const CHART = `/api/patients/${ID(43)}`;
const NEW = { given: 'سامر', father: 'خالد' };
const created = () => chart({ ...card(85, REEM), id: ID(85), fileNumber: 1285 });

async function openForm(api = patientsApi()) {
  shown = await open(api, '/patients');
  await click(button(shown.container, 'مريض جديد'));
  await flush(60);
  return form();
}

function radio(root: HTMLElement, name: string): HTMLElement {
  return must(
    [...root.querySelectorAll<HTMLElement>('[role=radio]')].find(
      (r) => r.closest('label')?.textContent.trim() === name,
    ),
    `radio ${name}`,
  );
}

async function fill(root: HTMLElement, given = NEW.given) {
  await typeInto(control(root, 'الاسم'), given);
  await typeInto(control(root, 'اسم الأب'), NEW.father);
  await typeInto(control(root, 'هاتف التواصل'), PHONE);
  await click(radio(root, 'ذكر'));
  await click(button(root, 'العمر فقط'));
  await typeInto(control(root, 'العمر'), '45');
  await flush(450);
}

const candidate = (n: number) => ({
  visible: true,
  fileNumber: 1000 + n,
  reason: 'same_phone_similar_name',
  card: card(n, REEM),
});
const hidden = { visible: false, fileNumber: 1188, reason: 'same_phone_similar_name', card: null };

describe('B1: candidates are acknowledged only by the tick', () => {
  it('leaves the key out when there is nothing to acknowledge', async () => {
    const api = patientsApi();
    api.answers[CREATE] = () => json(201, created());
    const root = await openForm(api);
    await fill(root);
    await click(button(root, 'حفظ الملف'));
    await flush(60);
    expect(api.bodies[CREATE]?.at(-1)).not.toHaveProperty('acknowledgedCandidateIds');
  });

  it('asks for the tick with a hidden candidate only, then sends an empty list', async () => {
    const api = patientsApi();
    api.answers['/api/patients/duplicates'] = () => json(200, { candidates: [hidden] });
    api.answers[CREATE] = () => json(201, created());
    const root = await openForm(api);
    await fill(root);
    await click(button(root, 'حفظ ملف جديد على أي حال'));
    expect(api.bodies[CREATE]).toBeUndefined();
    await click(control<HTMLElement>(root, 'تحققت: المريض ليس أيًّا من هذه الملفات'));
    await click(button(root, 'حفظ ملف جديد على أي حال'));
    await flush(60);
    expect(api.bodies[CREATE]?.at(-1)).toMatchObject({ acknowledgedCandidateIds: [] });
  });

  it('untick when the candidates change', async () => {
    const api = patientsApi();
    api.answers['/api/patients/duplicates'] = (body) =>
      json(200, {
        candidates: [
          (body as { givenName?: string }).givenName === 'سامي' ? candidate(44) : candidate(43),
        ],
      });
    const root = await openForm(api);
    await fill(root);
    await click(control<HTMLElement>(root, 'تحققت: المريض ليس أيًّا من هذه الملفات'));
    await typeInto(control(root, 'الاسم'), 'سامي');
    await flush(450);
    await click(button(root, 'حفظ ملف جديد على أي حال'));
    expect(api.bodies[CREATE]).toBeUndefined();
    expect(textOf(root)).toContain('ضع العلامة أولًا');
  });

  it('retries a lost answer through the same checks', async () => {
    const api = patientsApi();
    // The candidate appears only after the first save: however many lookups a slow run makes
    // while the form is filled, none returns it before then.
    let late = false;
    api.answers['/api/patients/duplicates'] = () =>
      json(200, { candidates: late ? [candidate(43)] : [] });
    api.answers[CREATE] = () => Promise.reject(new TypeError('network'));
    const root = await openForm(api);
    await fill(root);
    await click(button(root, 'حفظ الملف'));
    await flush(60);
    expect(api.bodies[CREATE]).toHaveLength(1);
    // A late lookup brings a candidate: retry must not send it unticked.
    late = true;
    await typeInto(control(root, 'الكنية'), 'الحسن');
    await flush(450);
    await click(button(root, 'إعادة المحاولة'));
    await flush(60);
    expect(api.bodies[CREATE]).toHaveLength(1);
  });
});

describe('B2 and B3: the edit', () => {
  async function openEdit(api: ReturnType<typeof patientsApi>) {
    shown = await open(api, `/patients/${ID(43)}`);
    await click(button(shown.container, 'تعديل'));
    await flush(60);
    return form();
  }

  it('reads the chart once: a saved edit writes no second opening', async () => {
    const api = patientsApi();
    api.answers[CHART] = (body) => json(200, body ? chart({ motherName: 'سعاد' }) : chart());
    const root = await openEdit(api);
    await typeInto(control(root, 'اسم الأم'), 'سعاد');
    await click(button(root, 'حفظ التعديل'));
    await flush(80);
    expect(api.calls.filter((c) => c === `GET ${CHART}`)).toHaveLength(1);
  });

  it('sends the relation shown when the chart moves to a held phone', async () => {
    const api = patientsApi();
    const other = phone();
    api.answers[CHART] = (body) => json(200, body ? chart() : chart({ relation: 'son' }));
    api.answers['/api/patients/family'] = () =>
      json(200, {
        holder: { ...card(12, HOLDER, { sex: 'male', contactPhone: other }), relation: 'holder' },
        members: [],
      });
    const root = await openEdit(api);
    await typeInto(control(root, 'هاتف التواصل'), other);
    await flush(450);
    await click(button(root, 'حفظ التعديل'));
    await flush(60);
    expect(api.bodies[CHART]?.at(-1)).toMatchObject({ contactPhone: other, relation: 'son' });
  });

  it('closes and reloads when the chart was archived meanwhile', async () => {
    const api = patientsApi();
    api.answers[CHART] = (body) =>
      body ? errorAnswer(409, 'patient_archived') : json(200, chart());
    const root = await openEdit(api);
    await typeInto(control(root, 'اسم الأم'), 'سعاد');
    await click(button(root, 'حفظ التعديل'));
    await flush(60);
    expect(document.querySelector('[data-testid="patient-form"]')).toBeNull();
    expect(api.calls.filter((c) => c === `GET ${CHART}`)).toHaveLength(2);
  });
});

describe('the other refusals', () => {
  it('marks a field it may not edit and reads the fields again (403)', async () => {
    const api = patientsApi();
    api.answers[CREATE] = () => errorAnswer(403, 'field_not_editable', { fieldKeys: ['cf_4'] });
    const root = await openForm(api);
    await fill(root);
    const reads = api.calls.filter((c) => c === 'GET /api/patients/fields').length;
    await click(button(root, 'حفظ الملف'));
    await flush(60);
    expect(control(root, 'رقم بطاقة التأمين').getAttribute('aria-invalid')).toBe('true');
    expect(api.calls.filter((c) => c === 'GET /api/patients/fields').length).toBe(reads + 1);
  });

  it('starts again with a new id when the id is taken (409)', async () => {
    const api = patientsApi();
    let taken = true;
    api.answers[CREATE] = () => {
      if (!taken) return json(201, created());
      taken = false;
      return errorAnswer(409, 'patient_id_taken');
    };
    const root = await openForm(api);
    await fill(root);
    await click(button(root, 'حفظ الملف'));
    await flush(60);
    expect(textOf(root)).toContain('تعذّر حفظ الملف بهذا الرقم الداخلي');
    await click(button(root, 'حفظ الملف'));
    await flush(60);
    const [a, b] = (api.bodies[CREATE] ?? []) as { id: string }[];
    expect(b?.id).not.toBe(a?.id);
  });

  it('says nothing was saved for a 400 on no field it shows', async () => {
    const api = patientsApi();
    api.answers[CREATE] = () =>
      errorAnswer(400, 'validation_failed', { details: [{ path: 'body', code: 'custom' }] });
    const root = await openForm(api);
    await fill(root);
    await click(button(root, 'حفظ الملف'));
    await flush(60);
    expect(textOf(root)).toContain('لم يُحفظ الملف');
  });

  it('keeps the archive question open on a server error', async () => {
    const api = patientsApi('owner');
    api.answers[`${CHART}/archive`] = () => errorAnswer(500, 'internal_error');
    shown = await open(api, `/patients/${ID(43)}`);
    await click(button(shown.container, 'المزيد'));
    await flush(40);
    await click(
      must(
        [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((m) =>
          m.textContent.includes('أرشفة الملف'),
        ),
      ),
    );
    await flush(40);
    const confirm = must(
      [...document.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button')].find(
        (b) => b.textContent.trim() === 'أرشفة الملف',
      ),
    );
    await click(confirm);
    await flush(60);
    expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain(
      'لم يصل الرد من الخادم',
    );
  });

  it('keeps the box for a doctor limited to their charts with none yet', async () => {
    const api = patientsApi('doctor', 0);
    api.answers['/api/patients/count'] = () =>
      json(200, { active: 0, archived: 0, limitedToMyPatients: true });
    shown = await open(api, '/patients');
    expect(textOf(shown.container)).not.toContain('سجّل أول مريض');
    expect(textOf(shown.container)).toContain('تظهر لك ملفات مرضاك فقط');
  });
});
