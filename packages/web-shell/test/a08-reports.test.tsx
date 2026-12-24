// Slice A-08-07: «تقرير جديد» and a report being written (`A08Report`; spec A-08 criteria 19–21, 33, 47,
// 48): the three kinds and who may write one, each form with what the record gives it, the days of a
// leave in words with their warnings, a draft changed elsewhere, and the pages of a draft that is
// not there. Issuing is in a08-report-issue.test.tsx.
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { AID } from './a04-support.ts';
import {
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  one,
  openPage,
  routerOf,
} from './a05d-support.ts';
import { until } from './a06o-support.ts';
import { a07Api, callsTo, VISIT_API, VISIT_ID, VISIT_PAGE, visit } from './a07-visit-support.ts';
import { boxNamed, documentApi, documentView, printer } from './a08-documents-support.ts';
import {
  type Draft,
  NEW_PAGE,
  openReport,
  REPORT_ALERTS_API,
  REPORT_API,
  REPORT_HEAD,
  REPORT_ID,
  REPORT_PAGE,
  report,
  reportPage,
  reportRead,
  reportServer,
  START_REPORT_API,
  savedReport,
  saveStateOf,
  shownBy,
  wordsOf,
} from './a08-reports-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

let press: ReturnType<typeof printer>;
beforeEach(() => {
  press = printer();
});
afterEach(async () => {
  onlineManager.setOnline(true);
  await closePage();
  press.restore();
});

const area = (name: string) => field(reportPage(), name);
const paperNow = () => (one('[data-testid="paper"]') as HTMLIFrameElement).srcdoc;
const path = () => routerOf().state.location.pathname;
const chip = (name: string) => buttonNamed(reportPage(), name);

describe('«تقرير جديد»', () => {
  function newApi(role: Parameters<typeof a07Api>[0] = 'doctor') {
    const api = a07Api(role);
    api.answers[REPORT_ALERTS_API] = () =>
      json(200, { patient: visit().patient, alerts: visit().alerts });
    api.answers[START_REPORT_API] = () => json(200, report('sick_leave'));
    api.answers[REPORT_API] = () => json(200, reportRead(report('sick_leave')));
    return api;
  }
  const kinds = async (api: FakeApi, search = '') => {
    await openPage(api, `${NEW_PAGE}${search}`);
    await until(() => shownBy('report-kinds'), 'the kinds');
  };
  const pick = (word: string) => {
    const all = [...one('[data-testid="report-kinds"]').querySelectorAll('button')];
    return must(
      all.find((b) => b.textContent.startsWith(word)),
      word,
    );
  };

  it('begins the one picked from the visit it came from, and opens it', async () => {
    const api = newApi();
    await kinds(api, `?visit=${VISIT_ID}`);
    await click(pick('إجازة مرضية'));
    await until(() => shownBy('report'), 'the report');
    expect(api.bodies[START_REPORT_API]).toMatchObject([{ kind: 'sick_leave', visitId: VISIT_ID }]);
    expect(path()).toBe(REPORT_PAGE);
  });

  it('from the chart names no visit; the same command after a lost answer', async () => {
    const api = newApi();
    api.answers[START_REPORT_API] = () => Promise.reject(new TypeError('Failed to fetch'));
    await kinds(api);
    await click(pick('رسالة إحالة'));
    await until(
      () => wordsOf('report-kinds').includes('لم تُفتح المسودة. أعد المحاولة.'),
      'the failure',
    );
    api.answers[START_REPORT_API] = () => errorAnswer(409, 'patient_archived');
    await click(pick('رسالة إحالة'));
    await until(() => wordsOf('report-kinds').includes('الملف مؤرشف أو مدموج'), 'the refusal');
    const sent = api.bodies[START_REPORT_API] as { commandId: string; visitId?: string }[];
    expect(sent[0]?.visitId).toBeUndefined();
    expect(sent[1]).toEqual(sent[0]);
  });

  it('is for doctors: another member reads why, and nothing is asked of the chart', async () => {
    const api = newApi('assistant');
    await openPage(api, NEW_PAGE);
    await until(() => document.body.textContent.includes('كتابة التقارير للأطباء'), 'why not');
    expect(callsTo(api, `GET ${REPORT_ALERTS_API}`)).toBe(0);
  });

  it('is reached from the visit by who writes notes, and only by them', async () => {
    await openPage(newApi(), VISIT_PAGE);
    await until(() => shownBy('visit-reports'), 'the card');
    expect(one('[data-testid="visit-reports"] a').getAttribute('href')).toBe(
      `${NEW_PAGE}?visit=${VISIT_ID}`,
    );
    await closePage();
    const api = newApi('assistant');
    api.answers[VISIT_API] = () => json(200, visit({ own: false, allowed: [] }));
    await openPage(api, VISIT_PAGE);
    await until(() => shownBy('visit'), 'the visit');
    expect(shownBy('visit-reports')).toBe(false);
  });
});

describe('«إجازة مرضية»', () => {
  it('its days are said with the first day after them, saved, and drawn on the paper', async () => {
    const { held } = await openReport(reportServer(report('sick_leave')));
    expect(wordsOf('report-missing')).toContain('عدد الأيام');
    await click(chip('3 أيام'));
    expect(wordsOf('leave-span')).toBe(
      'من 03/12/2026 إلى 05/12/2026 ضمنًا. أول يوم بعدها 06/12/2026.',
    );
    expect(shownBy('report-missing')).toBe(false);
    await savedReport();
    expect(held.report.leave).toMatchObject({ days: 3, to: '2026-12-05' });
    await until(() => paperNow().includes('05/12/2026'), 'the paper');
  });

  it('prints the diagnosis only once it is ticked', async () => {
    const { held } = await openReport(reportServer(report('sick_leave', { leave_days: '2' })));
    const box = () => boxNamed(reportPage(), 'اطبع التشخيص: التهاب البلعوم الحاد');
    expect(box().getAttribute('aria-checked')).toBe('false');
    expect(paperNow()).not.toContain('التهاب البلعوم الحاد');
    await click(box());
    await savedReport();
    expect(held.report.answers).toContainEqual({
      linkId: 'diagnosis',
      text: 'التهاب البلعوم الحاد',
    });
    await until(() => paperNow().includes('التهاب البلعوم الحاد'), 'it on the paper');
    await click(box());
    await savedReport();
    expect(held.report.answers.some((a) => a.linkId === 'diagnosis')).toBe(false);
  });

  it('warns of days before the issue and of a leave they meet, and stops for neither', async () => {
    const overlaps: Draft['overlaps'] = [
      {
        documentId: AID(930),
        number: '2026-000150',
        doctorName: 'د. ديمة الأحمد',
        from: '2026-11-30',
        to: '2026-12-01',
      },
    ];
    const said = { leave_start: '2026-12-01', leave_days: '3' };
    await openReport(reportServer(report('sick_leave', said, { overlaps })));
    expect(wordsOf('leave-backdated')).toContain('تبدأ قبل يوم إصدارها');
    expect(wordsOf('leave-backdated')).toContain('03/12/2026');
    expect(wordsOf('leave-overlap')).toContain('لها إجازة سابقة تتداخل مع هذه');
    expect(wordsOf('leave-overlap')).toContain('\u20662026-000150\u2069');
    expect(wordsOf('leave-overlap')).toContain('د. ديمة الأحمد');
    expect(chip('إصدار وطباعة').disabled).toBe(false);
  });
});

describe('«تقرير طبي»', () => {
  it('takes what the visit has by a press, and gives it back by another', async () => {
    const { held } = await openReport(reportServer(report('medical_report')));
    expect(wordsOf('report-missing')).toContain('قسم واحد على الأقل');
    await type(area('القصة المرضية'), 'مريضة تراجعنا.');
    await click(chip('القصة'));
    expect(area('القصة المرضية').value).toBe('مريضة تراجعنا.\nألم في الحلق منذ يومين.');
    await click(chip('الفحص'));
    await savedReport();
    expect(held.report.answers).toContainEqual({ linkId: 'findings', text: 'احتقان في البلعوم.' });
    await click(chip('القصة'));
    expect(area('القصة المرضية').value).toBe('مريضة تراجعنا.');
    expect(shownBy('report-missing')).toBe(false);
  });

  it('offers to whom one wrote last, and Shifa’s wording once its list is live', async () => {
    const server = reportServer(report('medical_report'));
    server.api.answers['/api/clinical/report-wording'] = () =>
      json(200, {
        items: [{ id: 'w-1', field: 'closing', text: 'أُعطي بناءً على طلب المريض.' }],
        listState: { state: 'live', version: '2026.1' },
      });
    await openReport(server);
    await until(() => hasButton(reportPage(), 'د. ريم الأحمد'), 'the last ones');
    await click(chip('د. ريم الأحمد'));
    expect(area('موجّه إلى').value).toBe('د. ريم الأحمد');
    expect(hasButton(reportPage(), 'عبارات جاهزة لحقل القصة المرضية')).toBe(false);
    await click(chip('عبارات جاهزة لحقل عبارة الختام (اختياري)'));
    await flush(40);
    await click(one('[role="menuitem"]'));
    await flush(60);
    expect(area('عبارة الختام (اختياري)').value).toBe('أُعطي بناءً على طلب المريض.');
  });
});

describe('«رسالة إحالة»', () => {
  it('starts with the chart’s medications and allergies, and says what the chart has beside a change', async () => {
    const { held } = await openReport(reportServer(report('referral')));
    expect(area('الحساسية').value).toBe('بنسلين: طفح (شديدة)');
    await type(area('الأدوية الحالية'), 'لا شيء');
    expect(reportPage().textContent).toContain('في الملف الآن: وارفارين: حبة مساءً');
    await click(chip('خذها من الملف'));
    expect(area('الأدوية الحالية').value).toBe('وارفارين: حبة مساءً');
    await type(area('سبب الإحالة'), 'تقييم اللوزتين');
    await type(area('إلى من'), 'قسم الأذنية');
    await savedReport();
    expect(held.report.missing).toEqual([]);
    expect(shownBy('report-missing')).toBe(false);
  });

  it('says that no allergy was recorded, where none was', async () => {
    const offered = {
      ...report('referral').prefill,
      allergies: [],
      allergyState: 'not_recorded' as const,
      allergiesText: 'لم تُسجَّل',
    };
    await openReport(
      reportServer(report('referral', { allergies: 'لم تُسجَّل' }, { prefill: offered })),
    );
    expect(wordsOf('allergy-unknown')).toContain('لم تُسجَّل الحساسية في ملفها');
  });
});

describe('the draft', () => {
  it('changed on another device waits for a choice', async () => {
    const { held, saves } = await openReport(reportServer(report('medical_report')));
    held.report = report('medical_report', { history: 'كُتبت هناك' }, { version: 5 });
    await type(area('القصة المرضية'), 'كُتبت هنا');
    await until(() => shownBy('report-stale'), 'the two versions');
    expect(area('القصة المرضية').disabled).toBe(true);
    expect(chip('إصدار وطباعة').disabled).toBe(true);
    await click(chip('احفظ نسختي'));
    await savedReport();
    expect(saves().at(-1)?.expectVersion).toBe(5);
    expect(held.report.answers).toContainEqual({ linkId: 'history', text: 'كُتبت هنا' });
  });

  it('issued elsewhere while typing: the words stay to be copied, and the document opens', async () => {
    const server = await openReport(reportServer(report('medical_report')));
    const head = REPORT_HEAD('medical_report');
    server.api.answers[REPORT_API] = () =>
      errorAnswer(409, 'document_issued', { documentId: head.id });
    server.api.answers[documentApi(head.id)] = () => json(200, documentView(head));
    await type(area('القصة المرضية'), 'كُتبت هنا');
    await until(() => shownBy('report-closed'), 'why');
    expect(wordsOf('report-unsaved')).toContain('كُتبت هنا');
    expect(wordsOf('report-unsaved')).not.toContain('من يهمّه الأمر');
    await click(chip('افتح المستند'));
    await until(() => shownBy('document-viewer'), 'the document');
    expect(wordsOf('document-viewer')).toContain('صدر');
  });

  it('the chart leaves the screen with the right to read it, and one’s own words stay', async () => {
    const { api } = await openReport(reportServer(report('medical_report')));
    api.answers[REPORT_API] = () => errorAnswer(403, 'forbidden');
    await type(area('القصة المرضية'), 'كُتبت هنا');
    await until(() => shownBy('report-unsaved'), 'why');
    expect(reportPage().textContent).toContain('كتابة التقارير للأطباء');
    expect(wordsOf('report-unsaved')).toContain('كُتبت هنا');
    expect(document.querySelector('[aria-label="تنبيهات المريض"]')).toBeNull();
    expect(shownBy('paper')).toBe(false);
    expect(reportPage().textContent).not.toContain(visit().patient.displayName);
  });

  it('of an archived chart is closed, and may still be deleted', async () => {
    const extra = { allowed: ['discard_report' as const] };
    await openReport(reportServer(report('sick_leave', { leave_days: '2' }, extra)));
    expect(wordsOf('report-locked')).toContain('الملف مؤرشف');
    expect(chip('3 أيام').disabled).toBe(true);
    expect(chip('إصدار فقط').disabled).toBe(true);
    expect(chip('احذف المسودة').disabled).toBe(false);
    await closePage();
    // Archived while it is written.
    const { api } = await openReport(reportServer(report('medical_report')));
    api.answers[REPORT_API] = () => errorAnswer(409, 'patient_archived');
    await type(area('القصة المرضية'), 'كُتبت هنا');
    await until(() => shownBy('report-closed'), 'why');
    expect(chip('احذف المسودة').disabled).toBe(false);
  });

  it('on a tablet or a phone shows the paper once it is asked for, over the issue', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('63.99rem'),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    try {
      await openReport(reportServer(report('sick_leave', { leave_days: '2' })));
      expect(shownBy('paper')).toBe(false);
      await click(chip('اعرض الورقة'));
      const order = one('[data-testid="paper"]').compareDocumentPosition(chip('إصدار وطباعة'));
      expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('is not issued without a connection, and goes when it is back', async () => {
    const server = await openReport(reportServer(report('sick_leave', { leave_days: '2' })));
    await act(async () => {
      onlineManager.setOnline(false);
      await Promise.resolve();
    });
    expect(reportPage().textContent).toContain('الإصدار يحتاج اتصالًا');
    expect(chip('إصدار وطباعة').disabled).toBe(true);
    await act(async () => {
      onlineManager.setOnline(true);
      await Promise.resolve();
    });
    expect(chip('إصدار وطباعة').disabled).toBe(false);
    expect(server.issues()).toHaveLength(0);
  });

  it('is deleted after a question, and the page left for the visit', async () => {
    const { api } = await openReport(reportServer(report('sick_leave')));
    api.answers[REPORT_API] = () => new Response(null, { status: 204 });
    await click(chip('احذف المسودة'));
    expect(dialog().textContent).toContain('حذف مسودة التقرير؟');
    await click(buttonNamed(dialog(), 'احذف المسودة'));
    await until(() => path() === VISIT_PAGE, 'the visit');
    expect(callsTo(api, `DELETE ${REPORT_API}`)).toBe(1);
    expect(api.requested.at(-1) !== undefined).toBe(true);
    expect(api.requested).toContain(`${REPORT_API}?expectVersion=2`);
  });

  it('left before it could be saved asks first', async () => {
    const { api } = await openReport(reportServer(report('sick_leave')));
    api.answers[REPORT_API] = () => errorAnswer(500, 'internal_error');
    await click(chip('5 أيام'));
    await click(chip('نوع آخر'));
    await until(() => document.querySelector('[role="alertdialog"]') !== null, 'the question');
    expect(dialog().textContent).toContain('مغادرة التقرير قبل حفظه؟');
    await click(buttonNamed(dialog(), 'غادر دون حفظ'));
    await until(() => path() === NEW_PAGE, 'the kinds');
  });

  it('in place of a cancelled one names it, and keeps its kind', async () => {
    const replaces = { documentId: AID(911), number: '2026-000199' };
    await openReport(reportServer(report('sick_leave', { leave_days: '3' }, { replaces })));
    expect(wordsOf('report-replacing')).toContain(
      'بديل عن الإجازة الملغاة \u20662026-000199\u2069',
    );
    expect(hasButton(reportPage(), 'نوع آخر')).toBe(false);
  });
});

describe('no draft to show', () => {
  const opened = async (answer: () => Response, words: string, role?: 'assistant') => {
    const { api } = reportServer(report('sick_leave'), {}, role);
    api.answers[REPORT_API] = answer;
    await openPage(api, REPORT_PAGE);
    await until(() => document.body.textContent.includes(words), words);
    return api;
  };

  it('not there, or another doctor’s', async () => {
    await opened(() => errorAnswer(404, 'not_found'), 'لا مسودة هنا');
  });

  it('of another patient than the address says', async () => {
    const other = reportRead(report('sick_leave', {}, { patientId: AID(999) }));
    await opened(() => json(200, other), 'لا مسودة هنا');
  });

  it('issued already: its document opens', async () => {
    const head = REPORT_HEAD('sick_leave');
    const api = await opened(
      () => errorAnswer(409, 'document_issued', { documentId: head.id }),
      'صدر هذا التقرير',
    );
    api.answers[documentApi(head.id)] = () => json(200, documentView(head));
    await click(buttonNamed(document, 'افتح المستند'));
    await until(() => shownBy('document-viewer'), 'the document');
  });

  it('no permission: the draft is not even asked for', async () => {
    const api = await opened(() => json(200, {}), 'كتابة التقارير للأطباء', 'assistant');
    expect(callsTo(api, `GET ${REPORT_API}`)).toBe(0);
  });

  it('no answer: asked again by a press', async () => {
    const { api } = reportServer(report('sick_leave'));
    const real = api.answers[REPORT_API];
    api.answers[REPORT_API] = () => errorAnswer(500, 'internal_error');
    await openPage(api, REPORT_PAGE);
    await until(() => document.body.textContent.includes('تعذّر فتح التقرير'), 'the failure');
    if (real) api.answers[REPORT_API] = real;
    await click(buttonNamed(document, 'إعادة المحاولة'));
    await until(() => shownBy('report'), 'the report');
    expect(saveStateOf()).toBe('saved');
    expect(REPORT_PAGE).toContain(REPORT_ID);
  });
});
