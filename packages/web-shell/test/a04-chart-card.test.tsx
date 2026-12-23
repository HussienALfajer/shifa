// Slice A-04-07 part 3: «المواعيد» on «ملف المريض» as the owner approved `A04ChartCard` on
// 2026-11-30 — up to five upcoming rows that open the detail (date and time, status, doctor, type,
// branch), a colleague's restricted row «طبيب آخر» (not openable), another branch's read-only row,
// the past and cancelled counts with the last one, none, upcoming only, past only, the accountant
// without «موعد جديد», the error line; «موعد جديد» with the patient kept; «كل المواعيد» paged by 25
// (improvement 21). The card reads `GET /patients/:id/appointments`, never the chart again.
import { afterEach, describe, expect, it } from 'vitest';
import { ID, must } from './a03-support.ts';
import { buttonIn, textOf } from './a04-book-support.tsx';
import { chartApi, closePage, openPage } from './a04-detail-support.tsx';
import { QUEUE_DOCTOR, SLOT_DOCTOR } from './a04-support.ts';
import { BOOKED, chartRow, patientCard } from './a04-views.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const CHART = `/patients/${ID(43)}?tab=appointments`;
const CARD = `/api/patients/${ID(43)}/appointments`;

afterEach(closePage);

const card = () =>
  must(document.querySelector<HTMLElement>('[aria-labelledby="appointments-card"]'), 'card');

describe('the card', () => {
  it('lists the upcoming rows, a colleague’s restricted one and another branch’s read-only one', async () => {
    const api = chartApi();
    await openPage(api, CHART);
    const text = textOf(card());
    expect(text).toContain('المواعيد');
    expect(text).toContain('3 مواعيد قادمة، الأقرب أولًا');
    expect(text).toContain('الخميس 3 كانون الأول · 10:15');
    expect(text).toContain('محجوز');
    expect(text).toContain(SLOT_DOCTOR.name);
    expect(text).toContain('طبيب آخر');
    expect(text).toContain(`مع ${QUEUE_DOCTOR.name}`);
    expect(text).toContain('فرع العزيزية · للقراءة');
    expect(text).toContain('5 مواعيد سابقة · 2 ملغاة · آخرها 12/11/2026 مع');
    buttonIn(card(), 'موعد جديد');
    buttonIn(card(), 'كل المواعيد');
    expect(api.calls.filter((c) => c === `GET /api/patients/${ID(43)}`)).toHaveLength(1);
  });

  it('a row opens the detail; the restricted one does not', async () => {
    const api = chartApi();
    await openPage(api, CHART);
    const links = [...card().querySelectorAll('a')];
    expect(links.some((a) => a.textContent.includes('طبيب آخر'))).toBe(false);
    await click(must(links[0], 'row'));
    await flush(120);
    expect(api.calls).toContain(`GET /api/appointments/${BOOKED.id}`);
  });

  it('«موعد جديد» opens the booking with the patient kept', async () => {
    await openPage(chartApi(), CHART);
    await click(buttonIn(card(), 'موعد جديد'));
    await flush(150);
    const book = must(document.querySelector<HTMLElement>('[data-testid="book-form"]'), 'book');
    expect(book.textContent).not.toContain('ابحث عن المريض');
  });

  it('upcoming only, past only and none', async () => {
    await openPage(
      chartApi(
        'receptionist',
        patientCard({ pastCount: 0, cancelledCount: 0, lastPast: null, upcoming: [chartRow()] }),
      ),
      CHART,
    );
    expect(textOf(card())).toContain('موعد قادم واحد');
    expect(textOf(card())).not.toContain('سابق');
    await closePage();
    await openPage(chartApi('receptionist', patientCard({ upcoming: [] })), CHART);
    expect(textOf(card())).toContain('لا موعد قادمًا');
    expect(textOf(card())).toContain('آخر موعد كان في 12/11/2026');
    await closePage();
    await openPage(
      chartApi(
        'receptionist',
        patientCard({ upcoming: [], pastCount: 0, cancelledCount: 0, lastPast: null }),
      ),
      CHART,
    );
    expect(textOf(card())).toContain('لا مواعيد له بعد');
  });

  it('the accountant has no «موعد جديد»; an error is the card’s line', async () => {
    await openPage(chartApi('accountant', patientCard({ allowed: { book: false } })), CHART);
    expect(textOf(card())).not.toContain('موعد جديد');
    await closePage();
    const api = chartApi();
    api.answers[CARD] = () => errorAnswer(500, 'internal_error');
    await openPage(api, CHART);
    expect(textOf(card())).toContain('تعذّر تحميل المواعيد.');
  });
});

describe('«كل المواعيد» (improvement 21)', () => {
  it('pages the history by 25, newest first, with cancelled reasons', async () => {
    const api = chartApi();
    await openPage(api, CHART);
    await click(buttonIn(card(), 'كل المواعيد'));
    await flush(120);
    const panel = must(
      document.querySelector<HTMLElement>('[data-testid="appointments-history"]'),
      'panel',
    );
    expect(panel.textContent).toContain('كل المواعيد');
    expect(panel.textContent).toContain('السبب: طلب المريض');
    expect(api.requested.some((u) => u.endsWith('/appointments/history?page=1'))).toBe(true);
    const next = must(
      panel.querySelector<HTMLElement>('[aria-label="الصفحة التالية"], [aria-label="التالي"]'),
      'next',
    );
    api.answers[`${CARD}/history`] = () => json(200, { items: [], total: 30, page: 2 });
    await click(next);
    await flush(80);
    expect(api.requested.some((u) => u.endsWith('/appointments/history?page=2'))).toBe(true);
  });
});
