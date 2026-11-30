// Slice A-03-10, regression tests for the review's findings: a restored choice is sent as
// `archived: false` (B1); the done screen names the chart merged now, whatever other charts were
// merged into the kept one before (B2); an unlocked value set by the administration says so (N4).
import { afterEach, describe, expect, it } from 'vitest';
import {
  definitions,
  MERGE_RESULT,
  OTHER_PHONE,
  preview,
  REFERRAL,
  settings,
  TWIN,
} from './a03-owner-support.ts';
import { ID, must, open, patientsApi, result, textOf } from './a03-support.ts';
import { button, click, flush, type Rendered, type } from './render.tsx';
import { json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

describe('A-03-10 review', () => {
  it('B1: restoring an archived choice sends `archived: false`', async () => {
    const api = patientsApi('owner');
    api.answers['/api/patients/fields/definitions'] = () => json(200, definitions([REFERRAL]));
    api.answers['/api/patients/fields/cf_1'] = () => json(200, REFERRAL);
    shown = await open(api, '/settings/patient-fields');
    await click(button(shown.container, 'تعديل'));
    const panel = must(document.querySelector<HTMLElement>('[data-testid="field-panel"]'));
    await click(button(panel, 'استعادة «جريدة»'));
    await click(button(panel, 'حفظ الحقل'));
    await flush(30);
    const body = must(api.bodies['/api/patients/fields/cf_1']?.at(-1)) as {
      options?: { id?: string; archived?: boolean }[];
    };
    expect(body.options?.find((o) => o.id === ID(63))?.archived).toBe(false);
    expect(body.options?.find((o) => o.id === ID(61))?.archived).toBe(false);
  });

  it('B2: the done screen names the chart merged now, not the highest merged number', async () => {
    const api = patientsApi('owner');
    api.answers['/api/patients/search'] = () =>
      json(200, {
        results: [result(77, TWIN, { contactPhone: OTHER_PHONE })],
        truncated: false,
        limitedToMyPatients: false,
      });
    api.answers[`/api/patients/${ID(43)}/merge-preview`] = () => json(200, preview());
    // 1200 was merged into 1043 before; the answer lists the numbers in order.
    api.answers[`/api/patients/${ID(43)}/merge`] = () =>
      json(200, { ...MERGE_RESULT, mergedFileNumbers: [1077, 1200] });
    shown = await open(api, `/patients/${ID(43)}/merge`);
    const page = shown.container;
    await type(must(page.querySelector<HTMLInputElement>('input[type="search"]')), 'ريم');
    await flush(400);
    await click(
      button(must(page.querySelector<HTMLElement>('[aria-label="ملفات للدمج"]')), 'اختيار'),
    );
    await flush(30);
    await click(button(page, 'دمج 1077 في 1043'));
    await click(
      button(must(document.querySelector<HTMLElement>('[role="alertdialog"]')), 'دمج نهائيًا'),
    );
    await flush(30);
    expect(textOf(page)).toContain('دُمج الملف 1077 في الملف 1043');
    expect(textOf(page)).not.toContain('دُمج الملف 1200');
  });

  it('N4: an unlocked value from the administration says «من: الإدارة»', async () => {
    const api = patientsApi('owner');
    api.answers['/api/clinic/settings'] = () =>
      json(200, settings({ value: true, source: 'platform', locked: false }));
    api.answers['/api/patients/my-patients/impact'] = () =>
      json(200, { doctorsCovered: 1, doctorsTotal: 1, ownerDoctors: 0, chartsWithoutDoctor: 0 });
    api.answers['/api/patients/fields/definitions'] = () => json(200, definitions());
    shown = await open(api, '/settings');
    const card = must(shown.container.querySelector<HTMLElement>('[data-testid="my-patients"]'));
    expect(textOf(card)).toContain('من: الإدارة');
    expect(textOf(card)).not.toContain('الإعداد الافتراضي لشفاء');
  });
});
