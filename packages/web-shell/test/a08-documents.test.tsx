// Slice A-08-06: an issued prescription in the visit, the chart and the viewer (`A08Documents`; spec A-08
// criteria 12, 21, 25, 34–38, 49, 50, 55): read once however it is opened, its paper, what the print
// button gives, cancelling with and without a replacement, copying its drugs to a new draft, and
// what a member who may do none of it sees.
import { CancelDocumentRequest } from '@shifa/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { radioNamed } from './a04-book-support.tsx';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  one,
  openPage,
  routerOf,
} from './a05d-support.ts';
import { until } from './a06o-support.ts';
import {
  CHART_PAGE,
  chartVisit,
  recordApi,
  SUMMARY_API,
  summary,
  TIMELINE_API,
  timeline,
} from './a07-chart-support.ts';
import { callsTo, VISIT_API, VISIT_ID, VISIT_PAGE } from './a07-visit-support.ts';
import {
  boxNamed,
  CANCELLED,
  documentApi,
  documentItem,
  documentRow,
  documentView,
  HEAD,
  printed,
  printer,
  REPLACEMENT,
} from './a08-documents-support.ts';
import { lineCount, savedNow } from './a08-prescription-page.ts';
import { prescription, RX_ID, RX_PAGE, rxServer, rxVisit } from './a08-prescription-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

type View = ReturnType<typeof documentView>;
let press: ReturnType<typeof printer>;
beforeEach(() => {
  press = printer();
});
afterEach(async () => {
  await closePage();
  press.restore();
});

const NAME = '\u20662026-000123\u2069';
const viewer = () => one('[data-testid="document-viewer"]');
const cancelBox = () => [...document.querySelectorAll('[role="dialog"]')].at(-1) as HTMLElement;
const CANCEL = `${documentApi()}/cancel`;
const PRINTS = `${documentApi()}/prints`;
const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();

const opened = () => until(() => viewer().querySelector('aside') !== null, 'the document');

/** From the visit it was written in. */
async function fromVisit(shown: View = documentView(), visit = rxVisit()) {
  const { api, held } = rxServer(prescription([]));
  const visits = { shown: { ...visit, prescriptions: [documentRow(shown.document)] } };
  api.answers[VISIT_API] = () => json(200, visits.shown);
  api.answers[documentApi(shown.document.id)] = () => json(200, shown);
  await openPage(api, VISIT_PAGE);
  await click(buttonNamed(document, `افتح وصفة ${NAME}`));
  await opened();
  return { api, held, visits };
}

describe('the viewer', () => {
  it('shows the paper, whose it is and its facts, and reads it once', async () => {
    const { api } = await fromVisit();
    expect(dialog().textContent).toContain(`الوصفة ${NAME}`);
    expect(dialog().textContent).toContain(documentView().page.patient.name);
    expect(viewer().textContent).toContain('كما صدرت');
    expect(viewer().textContent).toContain('لم تُطبع بعد');
    expect(viewer().textContent).toContain('باليد');
    const frame = one('[data-testid="paper"]', viewer()) as HTMLIFrameElement;
    expect(frame.srcdoc).toContain(HEAD.number);
    expect(callsTo(api, `GET ${documentApi()}`)).toBe(1);
  });

  it('the first print is the original, the next one within minutes too, then copies', async () => {
    const { api } = await fromVisit();
    api.answers[PRINTS] = () => json(200, printed());
    await click(buttonNamed(viewer(), 'اطبع الأصل'));
    await until(() => press.papers.length === 1, 'the print');
    await until(() => hasButton(viewer(), 'اطبع ثانية'), 'what the next one is');
    expect(viewer().textContent).toContain('مرة واحدة');
    // What this screen changed is not read again: each read is audited.
    expect(callsTo(api, `GET ${documentApi()}`)).toBe(1);
    await closePage();
    const old = { firstAt: minutesAgo(60), count: 2 };
    await fromVisit(documentView({ ...HEAD, printed: old }));
    expect(viewer().textContent).toContain('مرتان');
    expect(hasButton(viewer(), 'اطبع نسخة')).toBe(true);
  });

  it('a cancelled one says who, why and what took its place, and leads there and back', async () => {
    const earlier = { id: REPLACEMENT.document.id.replace(/.$/, 'f'), number: '2026-000099' };
    const replaced = { ...CANCELLED, replaces: earlier, replacedBy: REPLACEMENT.ref };
    const { api } = await fromVisit(documentView(replaced));
    // It took another's place itself: that one is not lost.
    expect(hasButton(viewer(), 'افتح الملغاة \u20662026-000099\u2069')).toBe(true);
    const other = { ...REPLACEMENT.document, replaces: { id: HEAD.id, number: HEAD.number } };
    api.answers[documentApi(other.id)] = () => json(200, documentView(other));
    expect(one('[data-testid="document-cancelled"]').textContent).toContain('خطأ في الجرعة');
    expect(hasButton(viewer(), 'اطبعها وعليها «ملغاة»')).toBe(true);
    expect(hasButton(viewer(), 'ألغِها')).toBe(false);
    expect(hasButton(viewer(), 'انسخ أدويتها إلى وصفة جديدة')).toBe(false);
    await click(buttonNamed(viewer(), 'افتح البديل \u20662026-000124\u2069'));
    await until(
      () => document.querySelector('aside')?.textContent.includes('بديل عن') === true,
      'the replacement',
    );
    expect(dialog().textContent).toContain('2026-000124');
    expect(hasButton(viewer(), `افتح الملغاة ${NAME}`)).toBe(true);
  });

  it('for a member who may do none of it: only what it is, and who can cancel it', async () => {
    await fromVisit(documentView({ ...HEAD, allowed: [] }), rxVisit({ own: false, allowed: [] }));
    expect(hasButton(viewer(), 'اطبع الأصل')).toBe(false);
    expect(viewer().textContent).toContain(`يلغيها ${HEAD.doctor.name} وحده`);
    await closePage();
    const gone = { ...HEAD, allowed: [], doctor: { ...HEAD.doctor, active: false } };
    await fromVisit(documentView(gone));
    expect(viewer().textContent).toContain('لم يعد في العيادة');
  });

  it('says a stored copy is late only when it is late', async () => {
    await fromVisit(documentView({ ...HEAD, storedCopy: 'pending', issuedAt: minutesAgo(1) }));
    expect(viewer().textContent).not.toContain('النسخة المحفوظة قيد الإنشاء');
    await closePage();
    await fromVisit(documentView({ ...HEAD, storedCopy: 'pending', issuedAt: minutesAgo(5) }));
    expect(viewer().textContent).toContain('النسخة المحفوظة قيد الإنشاء');
  });

  it('not there, or no answer: says which, and asks again only for the second', async () => {
    const { api } = rxServer();
    api.answers[VISIT_API] = () => json(200, rxVisit({ prescriptions: [documentRow(HEAD)] }));
    api.answers[documentApi()] = () => errorAnswer(500, 'internal_error');
    await openPage(api, VISIT_PAGE);
    await click(buttonNamed(document, `افتح وصفة ${NAME}`));
    await until(() => viewer().textContent.includes('تعذّر فتح المستند'), 'the failure');
    api.answers[documentApi()] = () => errorAnswer(404, 'not_found');
    await click(buttonNamed(viewer(), 'إعادة المحاولة'));
    await until(() => viewer().textContent.includes('لا مستند هنا'), 'what it is');
    expect(hasButton(viewer(), 'إعادة المحاولة')).toBe(false);
  });
});

describe('«ألغِها»', () => {
  const ask = async (shown: View = documentView()) => {
    const all = await fromVisit(shown);
    await click(buttonNamed(viewer(), 'ألغِها'));
    await until(() => cancelBox().textContent.includes('إلغاء الوصفة'), 'the question');
    return all;
  };
  const sent = (api: FakeApi) => bodiesOf(api, CANCEL.slice(4));

  it('needs a reason, and with a replacement leads to its draft', async () => {
    const { api } = await ask(
      documentView(HEAD, { medicationsAdded: ['Omeprazole 20 mg', 'شاي'] }),
    );
    api.answers[CANCEL] = () => json(200, { document: CANCELLED, draftId: RX_ID });
    await click(buttonNamed(cancelBox(), 'ألغِ وأصدر بديلًا'));
    expect(cancelBox().textContent).toContain('اكتب سبب الإلغاء');
    expect(sent(api)).toHaveLength(0);
    await click(buttonNamed(cancelBox(), 'خطأ في الجرعة'));
    await click(boxNamed(cancelBox(), 'أنهِ \u2066Omeprazole 20 mg\u2069، شاي من «الأدوية'));
    await click(buttonNamed(cancelBox(), 'ألغِ وأصدر بديلًا'));
    await until(() => viewer().textContent.includes('أُلغيت الآن'), 'the cancelling');
    const [body] = sent(api);
    expect(() => CancelDocumentRequest.parse(body)).not.toThrow();
    expect(body).toMatchObject({
      reasonKey: 'wrong_content',
      note: 'خطأ في الجرعة',
      endMedications: true,
      replace: true,
    });
    const frame = one('[data-testid="paper"]', viewer()) as HTMLIFrameElement;
    expect(frame.srcdoc).toContain('ملغاة');
    expect(callsTo(api, `GET ${documentApi()}`)).toBe(1);
    await until(() => callsTo(api, `GET ${VISIT_API}`) === 2, 'the visit read again');
    expect(one('a', viewer()).getAttribute('href')).toBe(RX_PAGE);
  });

  it('written for another person: no replacement, and no word of the note', async () => {
    const { api } = await ask();
    api.answers[CANCEL] = () => json(200, { document: CANCELLED, draftId: null });
    await click(buttonNamed(cancelBox(), 'مريض آخر'));
    expect(cancelBox().textContent).toContain('فلا يُنسخ منها بديل');
    expect(buttonNamed(cancelBox(), 'ألغِ وأصدر بديلًا').disabled).toBe(true);
    await click(buttonNamed(cancelBox(), 'ألغِ فقط'));
    await until(() => sent(api).length === 1, 'the cancelling');
    expect(sent(api)[0]).toMatchObject({ reasonKey: 'wrong_patient', note: null, replace: false });
    expect(() => CancelDocumentRequest.parse(sent(api)[0])).not.toThrow();
  });

  it('a lost answer sends the same command again; one cancelled elsewhere is read again', async () => {
    const { api } = await ask();
    api.answers[CANCEL] = () => Promise.reject(new TypeError('Failed to fetch'));
    await type(field(cancelBox(), 'سبب الإلغاء'), 'طلبها المريض');
    await click(buttonNamed(cancelBox(), 'ألغِ فقط'));
    await until(() => cancelBox().textContent.includes('لن تُلغى مرتين'), 'the lost answer');
    api.answers[CANCEL] = () => errorAnswer(409, 'already_cancelled');
    api.answers[documentApi()] = () => json(200, documentView(CANCELLED));
    await click(buttonNamed(cancelBox(), 'ألغِ فقط'));
    await until(
      () => document.querySelector('[data-testid="document-cancelled"]') !== null,
      'it as it is now',
    );
    expect(sent(api)[1]).toEqual(sent(api)[0]);
    expect(sent(api)[0]).toMatchObject({ reasonKey: 'other', note: 'طلبها المريض' });
  });
});

const COPY = 'انسخ أدويتها إلى وصفة جديدة';

describe('its drugs to a new prescription', () => {
  it('from its own open visit: a draft that holds them, to be reviewed', async () => {
    const { api, held } = await fromVisit();
    api.answers[`${VISIT_API}/prescriptions`] = () => json(200, held.rx);
    await click(buttonNamed(viewer(), COPY));
    await until(() => routerOf().state.location.pathname === RX_PAGE, 'the draft');
    await until(() => lineCount() === 1, 'its lines');
    expect(document.body.textContent).toContain('منسوخ من');
    await savedNow();
    expect(held.rx.lines).toHaveLength(1);
  });

  it('from the chart: the first open visit that is one’s own; without one, says so', async () => {
    const api = recordApi();
    const theirs = chartVisit(1, { state: 'draft' });
    const mine = chartVisit(2, { state: 'draft', visitId: VISIT_ID });
    api.answers[SUMMARY_API] = () => json(200, summary({ lastVisits: [theirs, mine] }));
    api.answers[TIMELINE_API] = () => json(200, timeline({ items: [documentItem(HEAD)] }));
    api.answers[documentApi()] = () => json(200, documentView());
    const add = (id: string) => `/api/clinical/visits/${id}/prescriptions`;
    api.answers[add(theirs.visitId)] = () => errorAnswer(403, 'forbidden');
    api.answers[add(mine.visitId)] = () => errorAnswer(409, 'visit_signed');
    await openPage(api, CHART_PAGE);
    await until(() => hasButton(document, `افتح وصفة ${NAME}`), 'the timeline');
    await click(buttonNamed(document, `افتح وصفة ${NAME}`));
    await opened();
    await click(buttonNamed(viewer(), COPY));
    await until(() => viewer().textContent.includes('تُنسخ إلى زيارة مفتوحة لك'), 'why not');
    api.answers[add(mine.visitId)] = () => json(200, prescription([]));
    await click(buttonNamed(viewer(), COPY));
    await until(() => routerOf().state.location.pathname === RX_PAGE, 'the draft');
  });
});

describe('the chart', () => {
  const row = () => one('[data-testid="timeline-row"]');
  const chart = async (items = [documentItem(HEAD)]) => {
    const api = recordApi();
    api.answers[TIMELINE_API] = () => json(200, timeline({ items }));
    await openPage(api, CHART_PAGE);
    await until(() => document.querySelector('[data-testid="chart-timeline"]') !== null, 'it');
    await flush(60);
    return api;
  };

  it('lists a document by its number, its drugs and what it replaced', async () => {
    const replaces = { id: HEAD.id, number: HEAD.number };
    await chart([documentItem({ ...REPLACEMENT.document, replaces }, ['Paracetamol 500 mg'])]);
    expect(row().textContent).toContain('وصفة \u20662026-000124\u2069');
    expect(row().textContent).toContain('\u2066Paracetamol 500 mg\u2069');
    expect(row().textContent).toContain('صادرة');
    expect(row().textContent).toContain(`بديل عن ${NAME}`);
  });

  it('is asked for the prescriptions alone, and says when there is none', async () => {
    const api = await chart();
    api.answers[TIMELINE_API] = () => json(200, timeline({ items: [] }));
    await click(radioNamed(one('[data-testid="chart-timeline"]'), 'الوصفات'));
    await until(
      () => one('[data-testid="chart-timeline"]').textContent.includes('لا وصفات ولا تقارير بعد'),
      'the empty list',
    );
    expect(api.requested.some((r) => r.includes('type=prescriptions'))).toBe(true);
  });

  it('a current medication opens the prescription that added it; a merged chart says so', async () => {
    const api = recordApi();
    const [first] = summary().medications;
    api.answers[SUMMARY_API] = () =>
      json(200, summary({ medications: first ? [{ ...first, documentId: HEAD.id }] : [] }));
    const shown = documentView();
    const page = { ...shown.page, patient: { ...shown.page.patient, fileNumber: 999 } };
    api.answers[documentApi()] = () => json(200, { ...shown, page });
    await openPage(api, CHART_PAGE);
    await until(() => hasButton(document, 'افتح الوصفة وارفارين'), 'the medication');
    await click(buttonNamed(document, 'افتح الوصفة وارفارين'));
    await opened();
    expect(viewer().textContent).toContain('بقي عليها رقم الملف 999');
  });
});
