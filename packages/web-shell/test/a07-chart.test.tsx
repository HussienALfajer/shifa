// Slice A-07-13: «السجل السريري» (`A07Chart`; spec A-07 criteria 13, 15, 16, 28, 33, 46–48): the tabs
// and who opens on which, the chips over them, the timeline with its filters, its pages and a visit
// read in its row, the cards beside it, a merged chart from both sides, and who reads none of it.
import { ResolveProblemRequest } from '@shifa/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import { ID, must } from './a03-support.ts';
import { chooseOption, radioNamed } from './a04-book-support.tsx';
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
import {
  ALERTS_API,
  alerts,
  BRIEF,
  CHART_PAGE,
  CHIP,
  chartVisit,
  clinicalCalls,
  DOCTORS_HERE,
  HISTORY_API,
  NOT_RECORDED,
  OLD_VISIT,
  PENICILLIN,
  paperItem,
  recordApi,
  SIGNED,
  SUMMARY_API,
  summary,
  TIMELINE_API,
  timeline,
  visitItem,
} from './a07-chart-support.ts';
import { PROBLEM } from './a07-diagnosis-support.ts';
import { callsTo } from './a07-visit-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

afterEach(closePage);

const tabs = () => [...document.querySelectorAll<HTMLElement>('[role="tab"]')];
const tab = (name: string) =>
  must(
    tabs().find((t) => t.textContent === name),
    `tab ${name}`,
  );
const openTab = () => tabs().find((t) => t.getAttribute('aria-selected') === 'true')?.textContent;
const go = async (name: string) => {
  await click(tab(name));
  await flush(80);
};
const card = (name: string) => one(`[data-testid="${name}"]`);
const words = (name: string) => card(name).textContent;
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-testid="timeline-row"]')];
const open = (api: FakeApi, search = '') => openPage(api, `${CHART_PAGE}${search}`);

describe('the tabs', () => {
  it('a doctor and an assistant open on the record, the rest on the data', async () => {
    await open(recordApi());
    expect(openTab()).toBe('السجل السريري');
    await closePage();
    await open(recordApi('assistant'));
    expect(openTab()).toBe('السجل السريري');
    await closePage();
    await open(recordApi('receptionist'));
    expect(openTab()).toBe('البيانات');
    expect(document.body.textContent).toContain('الأطباء المعالجون');
  });

  it('the address names the tab, and an unknown one is the first', async () => {
    await open(recordApi(), '?tab=history');
    expect(openTab()).toBe('التاريخ المرضي');
    await go('البيانات');
    expect(routerOf().state.location.search).toEqual({ tab: 'data' });
    await closePage();
    await open(recordApi(), '?tab=nothing');
    expect(openTab()).toBe('السجل السريري');
  });

  it('reads each part when its tab is first shown, and no part twice', async () => {
    const api = recordApi();
    await open(api, '?tab=data');
    expect(clinicalCalls(api)).toEqual([`GET ${ALERTS_API}`]);
    await go('السجل السريري');
    await go('التاريخ المرضي');
    await go('البيانات');
    await go('السجل السريري');
    await go('التاريخ المرضي');
    expect(clinicalCalls(api).sort()).toEqual(
      [ALERTS_API, HISTORY_API, SUMMARY_API, TIMELINE_API].map((path) => `GET ${path}`),
    );
  });

  it('a doctor who does not see the account is told so', async () => {
    const api = recordApi();
    const session = must(api.session, 'session');
    api.session = { ...session, permissions: [...session.permissions, 'billing.view'] };
    api.answers[`/api/billing/patients/${ID(43)}/balance`] = () => errorAnswer(404, 'not_found');
    await open(api, '?tab=billing');
    expect(document.body.textContent).toContain('لا يظهر لك حساب هذا المريض');
  });
});

describe('the alert chips', () => {
  it('stand over every tab, and lead to their item', async () => {
    await open(recordApi(), '?tab=data');
    expect(words('chart-alerts')).toContain('بنسلين');
    await click(must(card('chart-alerts').querySelector('button'), 'chip'));
    await flush(100);
    expect(openTab()).toBe('التاريخ المرضي');
    expect(document.activeElement?.getAttribute('data-item')).toBe(PENICILLIN.id);
  });

  it('an allergy never asked about leads to the allergies', async () => {
    const api = recordApi();
    api.answers[ALERTS_API] = () => json(200, alerts([NOT_RECORDED]));
    await open(api);
    await click(must(card('chart-alerts').querySelector('button'), 'chip'));
    await flush(100);
    expect(document.activeElement?.contains(card('history-allergy'))).toBe(true);
  });

  it('a failed read never looks like no alerts', async () => {
    const api = recordApi();
    api.answers[ALERTS_API] = () => errorAnswer(500, 'internal_error');
    await open(api);
    expect(words('chart-alerts')).toContain('لا يعني ذلك أنه بلا حساسية');
    api.answers[ALERTS_API] = () => json(200, alerts([CHIP]));
    await click(buttonNamed(card('chart-alerts'), 'إعادة المحاولة'));
    await flush(60);
    expect(words('chart-alerts')).toContain('بنسلين');
    expect(words('chart-alerts')).not.toContain('تعذّر');
  });
});

describe('the timeline', () => {
  it('newest first by month: visits and files with what each says', async () => {
    await open(recordApi());
    expect([...card('chart-timeline').querySelectorAll('h3')].map((h) => h.textContent)).toEqual([
      'كانون الأول 2026',
      'أيلول 2026',
    ]);
    const [draft, signed, paper, old] = rows().map((r) => r.textContent);
    expect(draft).toContain('كشفية');
    expect(draft).toContain('مسودة');
    expect(signed).toContain('وتشخيصان آخران');
    expect(signed).toContain('عليها ملحق');
    expect(signed).toContain('16/12 10:40');
    expect(paper).toContain('cbc.pdf');
    expect(paper).toContain('تاريخ الورقة 28/11/2026');
    expect(paper).toContain('أُضيف بعد التوقيع');
    expect(old).toContain(OLD_VISIT.doctorName);
    const link = must(rows()[1]?.querySelector('a'), 'link');
    expect(link.getAttribute('href')).toBe(`/visits/${SIGNED.visitId}`);
  });

  it('filters by type and doctor, and says when nothing matches', async () => {
    const api = recordApi();
    // Of the timeline: the live channel asks for its token in its own time.
    const lastRead = () => api.requested.filter((url) => url.includes('/timeline?')).at(-1);
    await open(api);
    api.answers[TIMELINE_API] = () => json(200, timeline({ items: [] }));
    await click(radioNamed(card('chart-timeline'), 'الملفات'));
    await flush(60);
    expect(lastRead()).toContain('/timeline?type=files');
    expect(words('chart-timeline')).toContain('لا شيء بهذا المرشّح');
    await chooseOption(card('chart-timeline'), 'الطبيب', must(DOCTORS_HERE[1], 'doctor').name);
    expect(lastRead()).toContain(`doctorId=${ID(52)}`);
    api.answers[TIMELINE_API] = () => json(200, timeline());
    await click(buttonNamed(card('chart-timeline'), 'أزل المرشّح'));
    await flush(60);
    expect(rows()).toHaveLength(4);
    expect(lastRead()).toMatch(/\/timeline\?type=all$/);
    // One read a choice, and the cards not again.
    expect(callsTo(api, `GET ${TIMELINE_API}`)).toBe(4);
    expect(callsTo(api, `GET ${SUMMARY_API}`)).toBe(1);
  });

  it('a page at a time; a failed one keeps what is there', async () => {
    const api = recordApi();
    const next = `${OLD_VISIT.at}_${OLD_VISIT.visitId}`;
    api.answers[TIMELINE_API] = (_, url) => {
      if (!url.searchParams.has('before')) return json(200, timeline({ next }));
      return errorAnswer(500, 'internal_error');
    };
    await open(api);
    await click(buttonNamed(document, 'عرض الأقدم'));
    await flush(60);
    expect(words('chart-timeline')).toContain('تعذّر تحميل الأقدم');
    expect(rows()).toHaveLength(4);
    api.answers[TIMELINE_API] = (_, url) => {
      expect(url.searchParams.get('before')).toBe(next);
      const items = [visitItem(chartVisit(9, { at: '2026-01-10T08:00:00.000Z' }))];
      return json(200, timeline({ items }));
    };
    await click(buttonNamed(document, 'عرض الأقدم'));
    await flush(60);
    expect(rows()).toHaveLength(5);
    expect(hasButton(document, 'عرض الأقدم')).toBe(false);
  });

  it('reads a visit in its row only when asked, and once', async () => {
    const api = recordApi();
    const brief = `/api/clinical/visits/${SIGNED.visitId}/brief`;
    api.answers[brief] = () => errorAnswer(500, 'internal_error');
    await open(api);
    expect(callsTo(api, `GET ${brief}`)).toBe(0);
    const row = must(rows()[1], 'row');
    const toggle = () => must(row.querySelector<HTMLElement>('button[aria-expanded]'), 'toggle');
    expect(toggle().getAttribute('aria-label')).toContain('اقرأ هنا');
    await click(toggle());
    await flush(60);
    expect(row.textContent).toContain('تعذّرت قراءة الزيارة هنا');
    api.answers[brief] = () => json(200, BRIEF);
    await click(buttonNamed(row, 'إعادة المحاولة'));
    await flush(60);
    expect(row.textContent).toContain('ألم في الحلق');
    expect(row.textContent).toContain('التهاب البلعوم الحاد، حمّى');
    await click(toggle());
    expect(row.textContent).not.toContain('ألم في الحلق');
    await click(toggle());
    expect(row.textContent).toContain('ألم في الحلق');
    expect(callsTo(api, `GET ${brief}`)).toBe(2);
  });

  it('a chart without a visit says when the first opens', async () => {
    const api = recordApi();
    api.answers[TIMELINE_API] = () => json(200, timeline({ items: [], doctors: [] }));
    api.answers[SUMMARY_API] = () =>
      json(200, summary({ problems: [], medications: [], lastVisits: [], vitalsTrend: [] }));
    await open(api);
    expect(words('chart-timeline')).toContain('لا زيارات بعد');
    expect(words('chart-timeline')).toContain('لا شيء بعد');
    expect(card('chart-timeline').querySelector('[role="radiogroup"]')).toBeNull();
    expect(words('chart-problems')).toContain('لا مشكلات نشطة.');
    expect(words('chart-medications')).toContain('لم تُسجَّل أدوية.');
    expect(words('chart-trend')).toContain('يظهر الاتجاه بعد قياسين.');
  });
});

describe('the cards beside it', () => {
  it('the medications, what the patient said marked, lead to the history', async () => {
    await open(recordApi());
    expect(words('chart-medications')).toContain('وارفارين · حبة مساءً');
    expect(words('chart-medications')).toContain('مضاد تخثر');
    expect(words('chart-medications')).toContain('ذكره المريض');
    await click(buttonNamed(document, 'تعديل الأدوية في التاريخ المرضي'));
    await flush(60);
    expect(openTab()).toBe('التاريخ المرضي');
    expect(document.activeElement?.contains(card('history-medication'))).toBe(true);
    expect(document.activeElement?.contains(card('history-allergy'))).toBe(false);
  });

  it('the trend: its last reading, all of them for a screen reader, and one vital at a time', async () => {
    await open(recordApi());
    expect(words('chart-trend')).toContain('آخر 3 قياسات');
    expect(words('chart-trend')).toContain('131/84 mmHg');
    expect(words('chart-trend')).toContain('أعلى المجال: 129 للانقباضي و84 للانبساطي');
    expect(card('trend').getAttribute('aria-label')).toContain('05/10/2026 142/91');
    expect(words('chart-trend')).toContain(
      'خارج المجال: 142/91 (05/10/2026)، 131/84 (05/11/2026).',
    );
    await click(radioNamed(card('chart-trend'), 'الوزن'));
    expect(words('chart-trend')).not.toContain('خارج المجال');
    expect(words('chart-trend')).toContain('64.0 kg');
    expect(words('chart-trend')).toContain('يظهر الاتجاه بعد قياسين.');
    expect(document.querySelector('[data-testid="trend"]')).toBeNull();
  });

  it('a doctor resolves a problem; only the cards are read again', async () => {
    const api = recordApi();
    const resolve = `/clinical/problems/${PROBLEM.id}/resolve`;
    api.answers[`/api${resolve}`] = () => json(200, PROBLEM);
    await open(api);
    await click(buttonNamed(document, 'حُلّت: التهاب المعدة'));
    await flush(60);
    api.answers[SUMMARY_API] = () => json(200, summary({ problems: [] }));
    await click(buttonNamed(dialog(), 'حُلّت'));
    await flush(120);
    expect(noDialog()).toBe(true);
    expect(ResolveProblemRequest.safeParse(bodiesOf(api, resolve)[0]).success).toBe(true);
    expect(words('chart-problems')).toContain('لا مشكلات نشطة.');
    expect(callsTo(api, `GET ${TIMELINE_API}`)).toBe(1);
  });

  it('who may not resolve or edit is offered neither', async () => {
    const api = recordApi('assistant');
    api.answers[SUMMARY_API] = () => json(200, summary({ allowed: [] }));
    await open(api);
    expect(hasButton(document, 'حُلّت: التهاب المعدة')).toBe(false);
    expect(hasButton(document, 'تعديل الأدوية في التاريخ المرضي')).toBe(false);
  });
});

describe('a merged chart', () => {
  it('the kept one marks what came from the other', async () => {
    const api = recordApi();
    const items = [
      visitItem(chartVisit(1)),
      visitItem(chartVisit(3, { fromFileNumber: 1043 })),
      paperItem({ fromFileNumber: 1043 }),
    ];
    api.answers[TIMELINE_API] = () => json(200, timeline({ items }));
    await open(api);
    expect(document.body.textContent).toContain('دُمج فيه الملف 1043:');
    expect(rows().map((r) => r.textContent.includes('من 1043'))).toEqual([false, true, true]);
  });

  it('the other leads to the kept one and reads nothing of it', async () => {
    const api = recordApi('doctor', { mergedInto: { id: ID(44), fileNumber: 1044 } });
    await open(api, '?tab=history');
    expect(words('record-merged')).toContain('انتقل السجل إلى الملف 1044');
    expect(clinicalCalls(api)).toEqual([]);
    await click(buttonNamed(document, 'فتح الملف 1044'));
    await flush(60);
    expect(routerOf().state.location.pathname).toBe(`/patients/${ID(44)}`);
    expect(routerOf().state.location.search).toEqual({ tab: 'history' });
  });
});

describe('who reads none of it', () => {
  it('the receptionist: told whose it is, and nothing is asked for', async () => {
    const api = recordApi('receptionist');
    await open(api, '?tab=clinical');
    expect(words('record-denied')).toContain('السجل السريري للطبيب والمساعدة');
    await go('التاريخ المرضي');
    expect(words('record-denied')).toContain('السجل السريري للطبيب والمساعدة');
    expect(document.querySelector('[data-testid="chart-alerts"]')).toBeNull();
    expect(clinicalCalls(api)).toEqual([]);
  });

  it('the owner whose switch is off is told where it opens, before and after asking', async () => {
    await open(recordApi('owner'), '?tab=clinical');
    expect(words('record-denied')).toContain('السجل السريري مغلق للمالك');
    expect(card('record-denied').querySelector('a')?.getAttribute('href')).toBe('/team');
    await closePage();
    // Switched off while the session still names the key: the server says it.
    const api = recordApi();
    for (const path of [ALERTS_API, SUMMARY_API, TIMELINE_API])
      api.answers[path] = () =>
        errorAnswer(403, 'forbidden', { accessReason: 'clinical_toggle_off' });
    await open(api);
    expect(words('record-denied')).toContain('السجل السريري مغلق للمالك');
    expect(document.querySelector('[data-testid="chart-alerts"]')).toBeNull();
  });

  it('a doctor whose patient it is not is told so, with nothing to retry', async () => {
    const api = recordApi();
    for (const path of [ALERTS_API, SUMMARY_API, TIMELINE_API, HISTORY_API])
      api.answers[path] = () => errorAnswer(404, 'not_found');
    await open(api);
    expect(words('record-denied')).toContain('ليس هذا المريض من مرضاك');
    expect(hasButton(document, 'إعادة المحاولة')).toBe(false);
    expect(document.querySelector('[data-testid="chart-alerts"]')).toBeNull();
  });

  it('support reads it, and changes nothing', async () => {
    const api = recordApi('support');
    api.answers[SUMMARY_API] = () => json(200, summary({ allowed: [] }));
    await open(api, '?tab=clinical');
    expect(rows()).toHaveLength(4);
    expect(hasButton(document, 'حُلّت: التهاب المعدة')).toBe(false);
  });
});

describe('without an answer', () => {
  it('says so beside the data that still reads, and tries again', async () => {
    const api = recordApi();
    api.answers[SUMMARY_API] = () => errorAnswer(503, 'unavailable');
    await open(api);
    expect(words('record-failed')).toContain('تعذّر تحميل السجل السريري');
    api.answers[SUMMARY_API] = () => json(200, summary());
    await click(buttonNamed(document, 'إعادة المحاولة'));
    await flush(60);
    expect(rows()).toHaveLength(4);
  });

  it('a timeline that failed leaves the cards', async () => {
    const api = recordApi();
    api.answers[TIMELINE_API] = () => errorAnswer(503, 'unavailable');
    await open(api);
    expect(words('chart-timeline')).toContain('تعذّر تحميل الزيارات والملفات.');
    expect(words('chart-problems')).toContain('التهاب المعدة');
  });
});
