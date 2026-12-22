// Slice A-03-09: «ملف المريض», as the owner approved `A03Chart` on 2026-11-27 — RecordHeader (file
// number, age with «~», facts, created and last edited), family with «إضافة فرد من العائلة»,
// treating doctors («غير نشطة»), the clinic's fields by section («حساس»), the owner's read-log card,
// actions from `allowed`; archive and restore with their questions; archived, merged, not found or
// hidden (one page), error and the support session read-only.
import { afterEach, describe, expect, it } from 'vitest';
import {
  CHILD,
  chart,
  control,
  DOCTOR,
  EDITOR,
  form,
  HOLDER,
  ID,
  must,
  national,
  OLD_DOCTOR,
  open,
  PHONE,
  patientsApi,
  READS,
  REEM,
  SECOND_PHONE,
  textOf,
} from './a03-support.ts';
import { button, click, flush, type Rendered } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

const PATH = `/api/patients/${ID(43)}`;
const READS_PATH = `${PATH}/reads`;

async function openChart(api = patientsApi('owner')) {
  shown = await open(api, `/patients/${ID(43)}`);
  return shown.container;
}

const dialogText = () =>
  [...document.querySelectorAll('[role="alertdialog"], [role="dialog"]')]
    .map((d) => d.textContent)
    .join(' ');

describe('«ملف المريض» (A03Chart)', () => {
  it('shows the identity, family, doctors and the clinic’s fields by section', async () => {
    const page = await openChart();
    const text = textOf(page);
    expect(text).toContain(REEM.display);
    expect(text).toContain('1043');
    expect(text).toContain('34 سنة');
    expect(text).toContain(national(PHONE));
    expect(text).toContain(national(SECOND_PHONE));
    expect(text).toContain('A-1180');
    expect(text).toContain('فرع الشهباء');
    expect(text).toContain('12/03/2026');
    expect(text).toContain(EDITOR.display);
    expect(text).toContain('زوجة صاحب الهاتف');
    // Family: each member a link to their chart, with the relation.
    expect(page.querySelector(`a[href="/patients/${ID(12)}"]`)?.textContent).toContain(
      HOLDER.display,
    );
    expect(text).toContain(CHILD.display);
    expect(text).toContain('ابنة');
    // Doctors, the inactive one kept and marked.
    expect(text).toContain(DOCTOR.display);
    expect(text).toContain(OLD_DOCTOR.display);
    expect(text).toContain('غير نشط');
    // Fields by section; the choice by its label, an empty one «—», the sensitive one marked.
    const fields = page.querySelector('[aria-label="حقول العيادة"]');
    expect(fields).not.toBeNull();
    const f = textOf(must(fields));
    expect(f).toContain('الإحالة');
    expect(f).toContain('طبيب آخر');
    expect(f).toContain('—');
    expect(f).toContain('حساس');
  });

  it('marks an estimated age with «~»', async () => {
    const api = patientsApi('owner');
    api.answers[PATH] = () => json(200, chart({ birthDateEstimated: true }));
    expect(textOf(await openChart(api))).toContain('~');
  });

  it('gives the owner the read-log card with the count and support marked', async () => {
    const api = patientsApi('owner');
    const page = await openChart(api);
    // The card's own read may answer after the page's wait on a loaded machine.
    for (let i = 0; i < 60 && !textOf(page).includes('38'); i += 1) await flush(50);
    expect(api.calls).toContain(`GET ${READS_PATH}`);
    const text = textOf(page);
    expect(text).toContain('من فتح هذا الملف');
    expect(text).toContain('38');
    expect(text).toContain('الدعم الفني');
    expect(text).toContain(READS.reads[0]?.actorName ?? '');
  });

  it('asks the read log only when allowed', async () => {
    const api = patientsApi('receptionist');
    api.answers[PATH] = () =>
      json(
        200,
        chart({
          allowed: { edit: true, archive: false, restore: false, merge: false, readLog: false },
        }),
      );
    const page = await openChart(api);
    expect(api.calls).not.toContain(`GET ${READS_PATH}`);
    expect(textOf(page)).not.toContain('من فتح هذا الملف');
    expect(textOf(page)).toContain('تعديل');
  });

  it('opens a registration with the phone filled from «إضافة فرد من العائلة»', async () => {
    const page = await openChart();
    await click(button(page, 'إضافة فرد من العائلة'));
    await flush(60);
    expect(control(form(), 'هاتف التواصل').value).toBe(PHONE);
  });

  it('archives after the question, with expectedUpdatedAt', async () => {
    const api = patientsApi('owner');
    const before = chart();
    api.answers[`${PATH}/archive`] = () =>
      json(
        200,
        chart({
          state: 'archived',
          archivedAt: new Date().toISOString(),
          archivedByName: EDITOR.display,
          allowed: { edit: false, archive: false, restore: true, merge: false, readLog: true },
        }),
      );
    const page = await openChart(api);
    await click(button(page, 'المزيد'));
    await flush(40);
    const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((m) =>
      m.textContent.includes('أرشفة الملف'),
    );
    expect(item).toBeDefined();
    await click(must(item));
    await flush(40);
    expect(dialogText()).toContain(`أرشفة ملف ${REEM.display} (1043)؟`);
    const confirm = [
      ...document.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button'),
    ].find((b) => b.textContent.trim() === 'أرشفة الملف');
    await click(must(confirm));
    await flush(60);
    expect(api.bodies[`${PATH}/archive`]).toEqual([{ expectedUpdatedAt: before.updatedAt }]);
    expect(textOf(page)).toContain('هذا الملف مؤرشف');
    expect(textOf(page)).toContain('استعادة الملف');
  });

  it('restores an archived chart for the owner', async () => {
    const api = patientsApi('owner');
    const archived = chart({
      state: 'archived',
      archivedAt: '2026-09-02T08:00:00.000Z',
      archivedByName: EDITOR.display,
      allowed: { edit: false, archive: false, restore: true, merge: false, readLog: true },
    });
    api.answers[PATH] = () => json(200, archived);
    api.answers[`${PATH}/restore`] = () => json(200, chart());
    const page = await openChart(api);
    expect(textOf(page)).toContain('هذا الملف مؤرشف');
    expect(textOf(page)).toContain('02/09/2026');
    await click(button(page, 'استعادة الملف'));
    await flush(40);
    const confirm = [
      ...document.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button'),
    ].find((b) => b.textContent.trim() === 'استعادة الملف');
    await click(must(confirm));
    await flush(60);
    expect(api.bodies[`${PATH}/restore`]).toEqual([{ expectedUpdatedAt: archived.updatedAt }]);
    expect(textOf(page)).not.toContain('هذا الملف مؤرشف');
  });

  it('tells others to ask the owner on an archived chart', async () => {
    const api = patientsApi('receptionist');
    api.answers[PATH] = () =>
      json(
        200,
        chart({
          state: 'archived',
          archivedAt: '2026-09-02T08:00:00.000Z',
          allowed: { edit: false, archive: false, restore: false, merge: false, readLog: false },
        }),
      );
    const page = await openChart(api);
    expect(textOf(page)).toContain('فاطلب من مالك العيادة استعادة الملف');
    expect(() => button(page, 'تعديل')).toThrow();
  });

  it('reloads with the stale notice when someone saved before the archive', async () => {
    const api = patientsApi('owner');
    api.answers[`${PATH}/archive`] = () =>
      errorAnswer(409, 'stale', {
        stale: { updatedAt: new Date().toISOString(), updatedByName: EDITOR.display },
      });
    const page = await openChart(api);
    await click(button(page, 'المزيد'));
    await flush(40);
    const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((m) =>
      m.textContent.includes('أرشفة الملف'),
    );
    await click(must(item));
    await flush(40);
    const confirm = [
      ...document.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button'),
    ].find((b) => b.textContent.trim() === 'أرشفة الملف');
    const reads = api.calls.filter((c) => c === `GET ${PATH}`).length;
    await click(must(confirm));
    await flush(60);
    expect(textOf(page)).toContain('عدّل غيرك هذا الملف للتو');
    expect(api.calls.filter((c) => c === `GET ${PATH}`).length).toBe(reads + 1);
  });

  it('leads a merged chart to the kept one', async () => {
    const api = patientsApi('owner');
    api.answers[PATH] = () =>
      json(
        200,
        chart({
          state: 'merged',
          fileNumber: 1077,
          mergedInto: { id: ID(44), fileNumber: 1043 },
          allowed: { edit: false, archive: false, restore: false, merge: false, readLog: true },
        }),
      );
    const page = await openChart(api);
    expect(textOf(page)).toContain('دُمج هذا الملف في الملف 1043');
    expect(page.querySelector(`a[href="/patients/${ID(44)}"]`)).not.toBeNull();
    expect(() => button(page, 'تعديل')).toThrow();
  });

  it('shows one page for a chart that is missing or hidden', async () => {
    const api = patientsApi('doctor');
    api.answers[PATH] = () => errorAnswer(404, 'not_found');
    const page = await openChart(api);
    expect(textOf(page)).toContain('لا يوجد هذا الملف');
  });

  it('offers a retry when the chart could not be read', async () => {
    const api = patientsApi('owner');
    let fail = true;
    api.answers[PATH] = () => (fail ? errorAnswer(500, 'internal_error') : json(200, chart()));
    const page = await openChart(api);
    expect(textOf(page)).toContain('تعذّر فتح الملف');
    fail = false;
    await click(button(page, 'إعادة المحاولة'));
    await flush(60);
    expect(textOf(page)).toContain(REEM.display);
  });

  it('reads as the support session: no edit, no menu', async () => {
    const api = patientsApi('support');
    api.answers[PATH] = () =>
      json(
        200,
        chart({
          allowed: { edit: false, archive: false, restore: false, merge: false, readLog: true },
        }),
      );
    const page = await openChart(api);
    expect(textOf(page)).toContain('للقراءة فقط');
    expect(() => button(page, 'تعديل')).toThrow();
    expect(() => button(page, 'المزيد')).toThrow();
    expect(() => button(page, 'إضافة فرد من العائلة')).toThrow();
  });
});
