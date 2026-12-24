// Slice A-08-07: issuing a report from its page (`A08Report`; spec A-08 criteria 12, 19, 21, 24, 25, 47):
// what is typed is saved first, the print goes with the issue or later, a lost answer issues
// nothing twice, and a referral letter never goes out over an allergy its doctor has not read. Then
// an issued report cancelled in the viewer, whose replacement opens here.
import { CancelDocumentRequest, IssueReportRequest } from '@shifa/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { radioNamed } from './a04-book-support.tsx';
import { buttonNamed, closePage, hasButton, one, openPage, routerOf } from './a05d-support.ts';
import { until } from './a06o-support.ts';
import { CHART_PAGE, recordApi, TIMELINE_API, timeline } from './a07-chart-support.ts';
import { VISIT_PAGE } from './a07-visit-support.ts';
import { documentApi, documentItem, documentView, printer } from './a08-documents-support.ts';
import {
  ASPIRIN_ITEM,
  type Draft,
  openReport,
  PENICILLIN_ITEM,
  prefill,
  REPORT_API,
  REPORT_HEAD,
  REPORT_ID,
  REPORT_ISSUE_API,
  report,
  reportPage,
  reportServer,
  shownBy,
  wordsOf,
} from './a08-reports-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let press: ReturnType<typeof printer>;
beforeEach(() => {
  press = printer();
});
afterEach(async () => {
  await closePage();
  press.restore();
});

const area = (name: string) => field(reportPage(), name);
const chip = (name: string) => buttonNamed(reportPage(), name);
const issued = () => until(() => shownBy('issued'), 'the issue');
const READY = { leave_days: '3' };

describe('the issue', () => {
  it('saves what was typed, issues that version, prints it once and goes back to the visit', async () => {
    const server = await openReport(reportServer(report('sick_leave')));
    await click(chip('3 أيام'));
    await click(chip('إصدار وطباعة'));
    await issued();
    const [body] = server.issues();
    expect(() => IssueReportRequest.parse(body)).not.toThrow();
    expect(body).toMatchObject({ expectVersion: 3, signing: 'hand' });
    expect(body?.seen).toBeUndefined();
    await until(() => press.papers.length === 1, 'the print');
    expect(press.papers[0]).toContain('2026-000200');
    await until(() => wordsOf('issued').includes('هل خرجت الورقة؟'), 'the question');
    expect(wordsOf('issued')).toContain('صدرت الإجازة \u20662026-000200\u2069');
    await click(chip('نعم، أنهِ'));
    await until(() => routerOf().state.location.pathname === VISIT_PAGE, 'the visit');
  });

  it('alone prints nothing until it is asked to', async () => {
    const server = await openReport(reportServer(report('sick_leave', READY)));
    await click(radioNamed(reportPage(), 'توقيع وختم بالصورة'));
    await click(chip('إصدار فقط'));
    await issued();
    expect(server.issues()[0]?.signing).toBe('image');
    expect(press.papers).toHaveLength(0);
    expect(wordsOf('issued')).toContain('لم تخرج ورقة بعد');
    await click(chip('اطبع الأصل الآن'));
    await until(() => press.papers.length === 1, 'the print');
  });

  it('without an answer goes again as the very same request', async () => {
    const server = await openReport(reportServer(report('sick_leave', READY)));
    const real = server.api.answers[REPORT_ISSUE_API];
    server.api.answers[REPORT_ISSUE_API] = () => Promise.reject(new TypeError('Failed to fetch'));
    await click(chip('إصدار فقط'));
    await until(() => shownBy('issue-lost'), 'the lost answer');
    if (real) server.api.answers[REPORT_ISSUE_API] = real;
    await click(chip('إصدار فقط'));
    await issued();
    expect(server.issues()[1]).toEqual(server.issues()[0]);
  });

  it('without an answer keeps the signing it was asked with', async () => {
    const server = await openReport(reportServer(report('sick_leave', READY)));
    server.api.answers[REPORT_ISSUE_API] = () => Promise.reject(new TypeError('Failed to fetch'));
    await click(chip('إصدار فقط'));
    await until(() => shownBy('issue-lost'), 'the lost answer');
    await click(radioNamed(reportPage(), 'توقيع وختم بالصورة'));
    await click(chip('إصدار فقط'));
    await until(() => server.issues().length === 2, 'the second');
    expect(server.issues()[1]).toEqual(server.issues()[0]);
  });

  it('issued elsewhere as another version says so, and never shows these words as it', async () => {
    const server = await openReport(reportServer(report('sick_leave', READY)));
    const head = REPORT_HEAD('sick_leave');
    server.api.answers[REPORT_ISSUE_API] = () =>
      errorAnswer(409, 'document_issued', { documentId: head.id });
    server.api.answers[documentApi(head.id)] = () => json(200, documentView(head));
    await click(chip('إصدار فقط'));
    await until(() => shownBy('report-closed'), 'why');
    expect(shownBy('issued')).toBe(false);
    await click(chip('افتح المستند'));
    await until(() => shownBy('document-viewer'), 'the document');
  });

  it('refused says why, and that nothing was issued', async () => {
    const server = await openReport(reportServer(report('sick_leave', READY)));
    server.api.answers[REPORT_ISSUE_API] = () => errorAnswer(409, 'patient_archived');
    await click(chip('إصدار فقط'));
    await until(() => shownBy('issue-problem'), 'why');
    expect(wordsOf('issue-problem')).toContain('لم يصدر شيء');
    expect(wordsOf('issue-problem')).toContain('مؤرشف');
  });

  it('does not go out over words that were not saved', async () => {
    const server = await openReport(reportServer(report('sick_leave', READY)));
    server.api.answers[REPORT_API] = () => errorAnswer(500, 'internal_error');
    await click(chip('5 أيام'));
    await click(chip('إصدار فقط'));
    await flush(100);
    expect(server.issues()).toHaveLength(0);
  });
});

describe('a referral and the chart’s allergies', () => {
  const LETTER = { addressee: 'قسم الأذنية', reason: 'تقييم اللوزتين' };
  const two = prefill({ allergies: [PENICILLIN_ITEM, ASPIRIN_ITEM] });

  it('goes out with the allergies its doctor read', async () => {
    const server = await openReport(reportServer(report('referral', LETTER)));
    await click(chip('إصدار فقط'));
    await issued();
    expect(() => IssueReportRequest.parse(server.issues()[0])).not.toThrow();
    expect(server.issues()[0]?.seen).toEqual({
      state: 'recorded',
      allergies: [{ historyItemId: PENICILLIN_ITEM.historyItemId, revision: 1 }],
    });
  });

  it('warns of one it leaves out, and puts it back by a press', async () => {
    await openReport(reportServer(report('referral', LETTER)));
    await type(area('الحساسية'), 'لا شيء');
    await until(() => shownBy('allergy-omitted'), 'the warning');
    expect(wordsOf('allergy-omitted')).toContain('الرسالة لا تذكر الحساسية: بنسلين');
    await click(buttonNamed(one('[data-testid="allergy-omitted"]'), 'أعدها من الملف'));
    expect(area('الحساسية').value).toBe('بنسلين: طفح (شديدة)');
    expect(shownBy('allergy-omitted')).toBe(false);
  });

  /** The chart gains an allergy that only the issue finds. */
  async function changed() {
    const server = reportServer(report('referral', LETTER));
    const { api, held } = server;
    const real = api.answers[REPORT_ISSUE_API];
    api.answers[REPORT_ISSUE_API] = (body, url) => {
      const { seen } = IssueReportRequest.parse(body);
      if (seen?.allergies.length !== 2) {
        held.report = report('referral', LETTER, { prefill: two });
        held.alerts = held.alerts.flatMap((a) => [
          a,
          { ...a, label: ASPIRIN_ITEM.agent, historyItemId: ASPIRIN_ITEM.historyItemId },
        ]);
        return errorAnswer(409, 'stale', { reportDraft: held.report });
      }
      return real ? real(body, url) : json(200, {});
    };
    await openReport(server);
    await click(chip('إصدار فقط'));
    await until(() => shownBy('allergy-changed'), 'the change');
    return server;
  }

  it('one recorded since is read first: nothing was issued, and nothing is until then', async () => {
    const server = await changed();
    expect(wordsOf('allergy-changed')).toContain('أسبرين: ضيق تنفس (شديدة)');
    expect(wordsOf('allergy-changed')).toContain('لم يصدر شيء');
    // Over the letter too, among the chart's alerts.
    const alerts = () => one('[aria-label="تنبيهات المريض"]').textContent;
    await until(() => alerts().includes('أسبرين'), 'the new alert');
    expect(chip('إصدار فقط').disabled).toBe(true);
    await click(chip('خذها من الملف'));
    expect(area('الحساسية').value).toContain('أسبرين');
    expect(shownBy('allergy-changed')).toBe(false);
    await click(chip('إصدار فقط'));
    await issued();
    const [first, second] = server.issues();
    expect(second?.commandId).not.toBe(first?.commandId);
    expect(second?.seen?.allergies).toHaveLength(2);
    expect(second?.expectVersion).toBe(3);
  });

  it('may be left out on purpose, and the letter says so until it goes', async () => {
    const server = await changed();
    await click(chip('راجعتها، أبقِ ما كتبته'));
    expect(wordsOf('allergy-omitted')).toContain('أسبرين');
    await click(chip('إصدار فقط'));
    await issued();
    expect(server.issues()).toHaveLength(2);
  });

  it('found by the save before the issue stops it to be read', async () => {
    const server = await openReport(reportServer(report('referral', LETTER)));
    server.held.report = { ...server.held.report, prefill: two } satisfies Draft;
    await type(area('ملخص الحالة'), 'التهاب متكرر');
    await click(chip('إصدار فقط'));
    await until(() => shownBy('allergy-changed'), 'the change');
    expect(server.issues()).toHaveLength(0);
  });
});

describe('an issued one, from the chart', () => {
  it('is said by its kind, and cancelled with a replacement that opens its editor', async () => {
    const api = recordApi();
    const head = REPORT_HEAD('medical_report');
    const cancelled = {
      ...head,
      state: 'cancelled' as const,
      cancelled: { at: head.issuedAt, reasonKey: 'wrong_content' as const, note: null },
      allowed: ['print_document' as const],
    };
    api.answers[TIMELINE_API] = () => json(200, timeline({ items: [documentItem(head, [])] }));
    api.answers[documentApi(head.id)] = () => json(200, documentView(head));
    api.answers[`${documentApi(head.id)}/cancel`] = () =>
      json(200, { document: cancelled, draftId: REPORT_ID });
    await openPage(api, CHART_PAGE);
    const name = 'افتح تقرير طبي \u20662026-000200\u2069';
    await until(() => hasButton(document, name), 'the timeline');
    expect(one('[data-testid="timeline-row"]').textContent).toContain('صادر');
    expect(one('[data-testid="timeline-row"]').textContent).not.toContain('صادرة');
    expect(one('[data-testid="chart-timeline"] a[href$="/reports/new"]')).not.toBeNull();
    await click(buttonNamed(document, name));
    const viewer = () => one('[data-testid="document-viewer"]');
    await until(() => hasButton(viewer(), 'ألغِه'), 'the document');
    await click(buttonNamed(viewer(), 'ألغِه'));
    const box = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].at(-1);
    const question = () => box() ?? viewer();
    expect(hasButton(question(), 'خطأ في الجرعة')).toBe(false);
    expect(question().textContent).toContain('يبقى في الملف وعليه «ملغى»');
    await click(buttonNamed(question(), 'خطأ في المحتوى'));
    await click(buttonNamed(question(), 'ألغِ وأصدر بديلًا'));
    await until(() => viewer().textContent.includes('أُلغي الآن'), 'the cancelling');
    const [body] = api.bodies[`${documentApi(head.id)}/cancel`] ?? [];
    expect(() => CancelDocumentRequest.parse(body)).not.toThrow();
    expect(body).toMatchObject({ reasonKey: 'wrong_content', replace: true });
    expect(one('a', viewer()).getAttribute('href')).toMatch(new RegExp(`/reports/${REPORT_ID}$`));
  });
});
