// The rows behind a figure, the export and «ملفاتي» (slice A-12-05; drawings `A12Report`, states `rows`,
// `export`, `exportBig`, `tooMany`, and `A12Files`; spec A-12 criteria 5, 12, 27–30, 51, 52): the rows
// are asked for with the page's own query, a file with the same one, and a download says nothing of
// the clinic.
import { onlineManager } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chooseOption } from './a04-book-support.tsx';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
  routerOf,
} from './a05d-support.ts';
import { printer } from './a08-documents-support.ts';
import { asked, file, type Member, ROWS, reportsApi } from './a12-reporting-api.ts';
import { at, DOC_A, DOCTOR_A, ID, INSTALLMENTS, NOW, PATIENT_1 } from './a12-reporting-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

const FILES = '/reports/files';
let paperTray: ReturnType<typeof printer>;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(NOW) });
  paperTray = printer();
});
afterEach(async () => {
  await closePage();
  localStorage.clear();
  paperTray.restore();
  onlineManager.setOnline(true);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const page = () => document.body.textContent;
const rows = () =>
  one('[data-testid="report-rows"]').textContent.replaceAll(/[\u2066-\u2069]/g, '');
const opened = async (api: FakeApi, name: string) => {
  const found = [...document.querySelectorAll<HTMLElement>('main button')].find((b) =>
    [b.textContent, b.getAttribute('aria-label')].some((t) => t?.includes(name) === true),
  );
  await click(found as Element);
  await flush(100);
  return api;
};

describe('the rows behind a figure', () => {
  const open = async (member: Member = 'owner', api = reportsApi(member)) => {
    await openPage(api, '/reports/revenue');
    return api;
  };

  it('are asked for with the page’s query and carry the server’s count and total', async () => {
    const api = await opened(await open(), '12,345.67');
    expect(asked(api, '/reports/revenue/rows')).toEqual([
      { period: 'last_month', groupBy: 'doctor', rowsKey: 'issued' },
    ]);
    // Two rows of 25.00 and −15.00 are here; the total is not worked out from them.
    expect(rows()).toContain('مجموع 57 صفًا12,345.67 دولار');
    expect(rows()).toContain('من 01/11/2026 إلى 30/11/2026');
    expect(rows()).toContain('فاتورة 2026-00001 · 05/11/2026');
    expect(rows()).toContain('-15.00 دولار325,000.00 ل.س');
    expect(rows()).toContain('الاسترداد يظهر بالسالب.');
  });

  it('come a page at a time', async () => {
    const api = await opened(await open(), '12,345.67');
    await click(buttonNamed(document, 'أظهر 50 أخرى من 55'));
    await flush(60);
    expect(asked(api, '/reports/revenue/rows').at(-1)).toMatchObject({ cursor: 'next' });
    expect(rows()).toContain('2026-00003');
  });

  it('a cell of the table opens its own', async () => {
    const api = await opened(await open(), '4,000.00');
    expect(asked(api, '/reports/revenue/rows')).toMatchObject([{ rowsKey: `issued:${DOC_A}` }]);
    expect(document.querySelector('[role="dialog"] h2')?.textContent).toBe(`الإيراد · ${DOCTOR_A}`);
  });

  it('a row the reader may open is a control, the others are text', async () => {
    await opened(await open(), '12,345.67');
    const names = [
      ...one('[data-testid="report-rows"]').querySelectorAll<HTMLElement>('li button'),
    ].map((b) => b.textContent);
    expect(names).toEqual([PATIENT_1]);
    expect(ROWS.items).toHaveLength(2);
  });

  it('no answer, then one', async () => {
    const api = reportsApi();
    api.answers['/api/reports/revenue/rows'] = () => errorAnswer(500, 'internal');
    await opened(await open('owner', api), '12,345.67');
    expect(page()).toContain('تعذّر فتح الصفوف');
    api.answers['/api/reports/revenue/rows'] = () => json(200, ROWS);
    await click(buttonNamed(document, 'أعد المحاولة'));
    await flush(80);
    expect(rows()).toContain(PATIENT_1);
  });
});

describe('«تصدير»', () => {
  const ask = async (api = reportsApi()) => {
    await openPage(api, '/reports/revenue');
    await chooseOption(document.body, 'الطبيب', DOCTOR_A);
    await click(buttonNamed(document, 'تصدير'));
    await flush(60);
    return api;
  };
  const go = async () => {
    await click(buttonNamed(dialog(), 'جهّز الملف'));
    await flush(80);
  };
  const refusing = (status: number, code: string, extra: Record<string, unknown> = {}) => {
    const api = reportsApi();
    const list = api.answers['/api/reports/files'];
    api.answers['/api/reports/files'] = (body, url) =>
      body === undefined && list ? list(body, url) : errorAnswer(status, code, extra);
    return api;
  };

  it('asks for the file with what the page shows, once', async () => {
    const api = reportsApi();
    let answers = 0;
    api.answers['/api/reports/files'] = (body) => {
      if (body === undefined) return json(200, { items: [] });
      answers += 1;
      return answers === 1
        ? errorAnswer(503, 'service_unavailable')
        : json(202, file(1, { state: 'preparing' }));
    };
    await ask(api);
    expect(dialog().textContent).toContain('حتى 50,000 صف');
    await go();
    expect(dialog().textContent).toContain('لم يصل الطلب إلى الخادم');
    await go();
    expect(noDialog()).toBe(true);
    const sent = bodiesOf(api, FILES) as { commandId: string }[];
    expect(sent).toHaveLength(2);
    expect(sent[0]).toEqual(sent[1]);
    expect(sent[0]).toMatchObject({
      reportKey: 'revenue',
      format: 'xlsx',
      filters: { period: 'last_month', memberIds: DOC_A, groupBy: 'doctor' },
    });
    expect(page()).toContain('يصير جاهزًا في ملفاتي');
  });

  it('a report too long is refused with its size, and another kind may be asked for', async () => {
    await ask(refusing(409, 'too_many_rows', { limit: 50_000, rows: 61_200 }));
    await go();
    expect(dialog().textContent).toContain('61,200');
    expect(dialog().textContent).toContain('الحد 50,000 في الملف الواحد');
    expect(buttonNamed(dialog(), 'جهّز الملف').disabled).toBe(true);
    const pdf = [...dialog().querySelectorAll<HTMLElement>('[role="radio"]')][1];
    await click(pdf as Element);
    expect(buttonNamed(dialog(), 'جهّز الملف').disabled).toBe(false);
  });

  it('where no PDF is made the browser prints the page', async () => {
    const api = refusing(409, 'pdf_unavailable');
    await ask(api);
    await go();
    const before = asked(api, '/reports/revenue').length;
    await click(buttonNamed(dialog(), 'اطبع من المتصفح'));
    await flush(100);
    expect(paperTray.papers).toHaveLength(1);
    expect(paperTray.papers[0]).toContain('12,345.67');
    expect(paperTray.papers[0]).toContain(DOCTOR_A);
    // What is printed is what is on the page.
    expect(asked(api, '/reports/revenue')).toHaveLength(before);
  });

  it.each([
    [503, 'storage_unavailable', 'تجهيز الملفات متوقف الآن'],
    [429, 'rate_limited', 'ما زالت ملفاتك السابقة تُجهَّز'],
    [403, 'forbidden', 'لم يُقبل الطلب'],
  ])('%i %s', async (status, code, words) => {
    await ask(refusing(status, code));
    await go();
    expect(dialog().textContent).toContain(words);
  });

  it('is not for whoever has no right to it', async () => {
    await openPage(reportsApi('receptionist'), '/reports/receivables');
    expect(hasButton(document, 'تصدير')).toBe(false);
  });
});

describe('«ملفاتي»', () => {
  const open = async (items: ReturnType<typeof file>[], api = reportsApi()) => {
    api.answers['/api/reports/files'] = (body) =>
      body === undefined ? json(200, { items }) : json(202, file(9, { state: 'preparing' }));
    await openPage(api, FILES);
    return api;
  };
  const line = (state: string) =>
    one(`[data-testid="report-file-${state}"]`).textContent.replaceAll(/[\u2066-\u2069]/g, '');

  it('each with what it holds and what became of it', async () => {
    await open([
      file(1),
      file(2, { state: 'preparing', bytes: null, expiresAt: null }),
      file(3, { state: 'failed', format: 'pdf', bytes: null, expiresAt: null }),
      file(4, { state: 'expired', createdAt: at('08:00', '2026-12-01'), expiresAt: at('08:01') }),
    ]);
    expect(line('ready')).toContain('ملف Excel · من 01/11/2026 إلى 30/11/2026 · كل الفروع');
    expect(line('ready')).toContain('طُلب اليوم 10:30 · 57 صفًا · 180 كيلوبايت');
    expect(line('ready')).toContain('يُحذف غدًا الساعة 10:31');
    expect(line('failed')).toContain('اطبع من المتصفح');
    expect(line('expired')).toContain('طُلب أمس 08:00');
    expect(line('expired')).toContain('جهّزه ثانية');
  });

  it('a download has a name of codes and days, through a link that is not kept', async () => {
    const api = reportsApi();
    api.answers[`/api/reports/files/${ID(21)}/link`] = () =>
      json(200, { url: '/api/files/content/tok_1', expiresAt: at('10:45') });
    api.answers['/api/files/content/tok_1'] = () => new Response('xlsx');
    const saved: string[] = [];
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:file');
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });
    await open([file(1)], api);
    await click(buttonNamed(document, 'نزّل ملف الإيراد والتحصيل'));
    await flush(80);
    expect(saved).toEqual(['revenue-2026-11-01-2026-11-30.xlsx']);
    expect(JSON.stringify(Object.entries(localStorage))).not.toContain('tok_1');
  });

  it('one deleted meanwhile says so and the list is read again', async () => {
    const api = reportsApi();
    api.answers[`/api/reports/files/${ID(21)}/link`] = () => errorAnswer(410, 'expired');
    await open([file(1)], api);
    await click(buttonNamed(document, 'نزّل ملف الإيراد والتحصيل'));
    await flush(80);
    expect(page()).toContain('حُذف هذا الملف');
    expect(asked(api, FILES)).toHaveLength(2);
  });

  it('is asked for again with the days it had', async () => {
    const api = await open([
      file(1, { state: 'expired', reportKey: 'revenue' }),
      file(2, { state: 'failed', reportKey: 'installments', filters: INSTALLMENTS.filters }),
    ]);
    await click(buttonNamed(document, 'جهّزه ثانية: الإيراد والتحصيل'));
    await flush(60);
    await click(buttonNamed(document, 'جهّزه ثانية: الأقساط'));
    await flush(60);
    const sent = bodiesOf(api, FILES) as { filters: Record<string, string> }[];
    expect(sent[0]?.filters).toMatchObject({
      period: 'custom',
      from: '2026-11-01',
      to: '2026-11-30',
    });
    expect(sent[1]?.filters).toMatchObject({ basis: 'overdue' });
    expect(sent[1]?.filters).not.toHaveProperty('from');
  });

  it('a late PDF may be printed from the browser', async () => {
    const api = await open([
      file(1, {
        state: 'preparing',
        format: 'pdf',
        bytes: null,
        expiresAt: null,
        createdAt: at('10:20'),
      }),
    ]);
    expect(page()).toContain('ملفات PDF تتأخر');
    await click(buttonNamed(document, 'اطبع من المتصفح: الإيراد والتحصيل'));
    await flush(120);
    expect(paperTray.papers).toHaveLength(1);
    expect(asked(api, '/reports/revenue')).toMatchObject([{ period: 'custom' }]);
  });

  it('none yet, no storage, and no answer', async () => {
    await open([]);
    expect(page()).toContain('لا ملفات الآن');
    await closePage();
    const api = reportsApi();
    api.answers['/api/reports/files'] = () => errorAnswer(503, 'storage_unavailable');
    await openPage(api, FILES);
    expect(page()).toContain('التنزيل متوقف الآن');
    expect(hasButton(document, 'أعد المحاولة')).toBe(true);
  });

  it('is only for whoever may export', async () => {
    for (const member of ['receptionist', 'support'] as const) {
      await openPage(reportsApi(member), FILES);
      expect(routerOf().state.location.pathname).toBe('/reports');
      await closePage();
    }
  });
});
