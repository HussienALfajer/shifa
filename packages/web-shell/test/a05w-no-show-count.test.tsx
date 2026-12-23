// Slice A-05-14: the no-show count where a patient is chosen or read (spec A-05 criterion 13;
// contract row "No-show count in booking and the chart card"): booking's chosen patient and the
// chart's «المواعيد» card say «لم يحضر 3 مرات»; nothing when the chart has none.
import { afterEach, describe, expect, it } from 'vitest';
import { ID, must, result } from './a03-support.ts';
import { bookApi, buttonIn, closeBook, openBook, textOf } from './a04-book-support.tsx';
import { chartApi, closePage, openPage } from './a04-detail-support.tsx';
import { PATIENT } from './a04-support.ts';
import { patientCard } from './a04-views.ts';
import { click, field, flush, type } from './render.tsx';
import { json } from './support.ts';

afterEach(async () => {
  await closeBook();
  await closePage();
});

const card = () =>
  must(document.querySelector<HTMLElement>('[aria-labelledby="appointments-card"]'), 'card');

describe('booking’s chosen patient', () => {
  it('names the chart’s no-shows once chosen from the search', async () => {
    const bench = bookApi();
    const found = {
      ...result(43, {
        given: 'x',
        father: 'x',
        family: 'x',
        mother: 'x',
        display: PATIENT.displayName,
      }),
      id: PATIENT.id,
      fileNumber: PATIENT.fileNumber,
      noShowCount: 3,
    };
    bench.api.answers['/api/patients/search'] = () =>
      json(200, { results: [found], truncated: false, limitedToMyPatients: false });
    const root = await openBook(bench, { patient: null });
    await type(field(root, 'ابحث عن المريض'), '4417');
    await flush(400);
    await click(buttonIn(root, 'اختيار'));
    await flush(60);
    expect(textOf(root)).toContain('لم يحضر 3 مرات');
  });
});

describe('the chart’s «المواعيد» card', () => {
  it('names the no-shows, and nothing without any', async () => {
    await openPage(
      chartApi('receptionist', patientCard({ noShowCount: 2 })),
      `/patients/${ID(43)}?tab=appointments`,
    );
    expect(textOf(card())).toContain('لم يحضر مرتين');
    await closePage();
    await openPage(
      chartApi('receptionist', patientCard({ noShowCount: 0 })),
      `/patients/${ID(43)}?tab=appointments`,
    );
    expect(textOf(card())).not.toContain('لم يحضر');
  });
});
