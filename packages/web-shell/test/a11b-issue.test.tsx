// «تظهر في تطبيق المريض» at the issue and in the document's window (slice A-11b-06; `A11bIssue`;
// spec A-11b criteria 22, 24, 55): the tick starts as the owner's kinds say, what is sent is what is
// ticked, who may not decide sends nothing, and the choice is still there after the issue.
import { IssuePrescriptionRequest, IssueReportRequest } from '@shifa/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
} from './a05d-support.ts';
import { until } from './a06o-support.ts';
import { VISIT_API, VISIT_PAGE } from './a07-visit-support.ts';
import {
  boxNamed,
  documentApi,
  documentRow,
  documentView,
  HEAD,
  ISSUE_API,
  PREVIEW_API,
  preview,
  printer,
} from './a08-documents-support.ts';
import { open, part } from './a08-prescription-page.ts';
import { issued, prescription, rxServer, rxVisit } from './a08-prescription-support.ts';
import {
  openReport,
  REPORT_HEAD,
  REPORT_ISSUE_API,
  report,
  reportPage,
  reportServer,
  shownBy,
  wordsOf,
} from './a08-reports-support.ts';
import { release } from './a11b-clinic-support.ts';
import { click } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

const TICK = 'تظهر في تطبيق المريض';
const RELEASE_API = `${documentApi()}/release`;
const said = () => one('[data-testid="issue-app"]').textContent;
const shown = release({ state: 'shown', how: 'by_itself', version: 1, allowed: ['hide'] });
const hidden = release({ state: 'hidden', how: 'by_doctor', version: 2, allowed: ['show'] });

let press: ReturnType<typeof printer>;
beforeEach(() => {
  press = printer();
});
afterEach(async () => {
  await closePage();
  press.restore();
});

function mayRelease(api: FakeApi) {
  if (api.session === null) throw new Error('signed out');
  api.session = {
    ...api.session,
    permissions: [...api.session.permissions, 'clinical.release'],
  };
}

async function askIssue(offer: Parameters<typeof preview>[0] = {}, may = true) {
  const server = rxServer();
  const { api } = server;
  if (may) mayRelease(api);
  api.answers[PREVIEW_API] = () => json(200, preview(offer));
  api.answers[ISSUE_API] = () => json(200, issued());
  await open(server);
  await click(buttonNamed(part('bar'), 'معاينة وإصدار'));
  await until(() => !noDialog(), 'the dialog');
  await until(() => !buttonNamed(dialog(), 'إصدار فقط').disabled, 'the paper');
  return api;
}
const issueIt = async (api: FakeApi) => {
  await click(buttonNamed(dialog(), 'إصدار فقط'));
  await until(() => document.querySelector('[data-testid="issued-app"]') !== null, 'the issue');
  const [body] = bodiesOf(api, ISSUE_API.slice(4));
  expect(() => IssuePrescriptionRequest.parse(body)).not.toThrow();
  return body as Record<string, unknown>;
};

describe('issuing a prescription', () => {
  it('is ticked as the owner’s kinds say, and sends it', async () => {
    const api = await askIssue({ account: 'linked' });
    expect(boxNamed(dialog(), TICK).getAttribute('aria-checked')).toBe('true');
    expect(said()).toContain('حين تصدر');
    api.answers[ISSUE_API] = () => json(200, issued({ release: shown }));
    expect(await issueIt(api)).toMatchObject({ showInApp: true });
    expect(one('[data-testid="issued-app"]').textContent).toContain('الآن');
  });

  it('unticked, it stays out of the app and says the paper stays with the patient', async () => {
    const api = await askIssue({ account: 'linked' });
    await click(boxNamed(dialog(), TICK));
    expect(said()).toContain('الورقة المطبوعة تبقى');
    api.answers[ISSUE_API] = () => json(200, issued({ release: hidden }));
    expect(await issueIt(api)).toMatchObject({ showInApp: false });
    expect(one('[data-testid="issued-app"]').textContent).toContain('من نافذة الوثيقة');
  });

  it('a kind the owner switched off starts unticked; without an account it waits', async () => {
    const api = await askIssue({ appDefault: false });
    expect(boxNamed(dialog(), TICK).getAttribute('aria-checked')).toBe('false');
    expect(said()).toContain('لا يظهر هذا النوع بنفسه');
    await click(boxNamed(dialog(), TICK));
    expect(said()).toContain('حسابًا بعد');
    expect(await issueIt(api)).toMatchObject({ showInApp: true });
  });

  it('who may not decide is not asked, and says nothing of it', async () => {
    const api = await askIssue({}, false);
    expect(dialog().textContent).not.toContain(TICK);
    expect(await issueIt(api)).not.toHaveProperty('showInApp');
  });
});

describe('issuing a report', () => {
  it('has the same tick, and says after it what the patient sees', async () => {
    const server = reportServer(report('sick_leave', { leave_days: '3' }));
    mayRelease(server.api);
    server.api.answers[REPORT_ISSUE_API] = () =>
      json(200, REPORT_HEAD('sick_leave', { release: hidden }));
    await openReport(server);
    await click(boxNamed(reportPage(), TICK));
    await click(buttonNamed(reportPage(), 'إصدار وطباعة'));
    await until(() => shownBy('issued'), 'the issue');
    const [body] = server.issues();
    expect(() => IssueReportRequest.parse(body)).not.toThrow();
    expect(body).toMatchObject({ showInApp: false });
    expect(wordsOf('issued-app')).toContain('من نافذة الوثيقة');
  });
});

describe('the document’s window', () => {
  const box = () => one('[data-testid="viewer-release"]');
  async function openDocument(now = shown) {
    const { api } = rxServer(prescription([]));
    api.answers[VISIT_API] = () => json(200, rxVisit({ prescriptions: [documentRow(HEAD)] }));
    api.answers[documentApi()] = () => json(200, documentView(HEAD, { release: now }));
    await openPage(api, VISIT_PAGE);
    await click(buttonNamed(document, `افتح وصفة \u2066${HEAD.number}\u2069`));
    await until(() => document.querySelector('[data-testid="viewer-release"]') !== null, 'it');
    return api;
  }

  it('hides it after asking, and shows it again', async () => {
    const api = await openDocument();
    api.answers[RELEASE_API] = () => json(200, hidden);
    await click(buttonNamed(box(), 'إخفاء'));
    expect(bodiesOf(api, RELEASE_API.slice(4))).toEqual([]);
    const asked = [
      ...document.querySelectorAll<HTMLElement>('[role="dialog"],[role="alertdialog"]'),
    ];
    const last = asked.at(-1);
    if (!last) throw new Error('no question');
    const send = [...last.querySelectorAll('button')].find((b) => b.textContent === 'أخفها');
    if (!send) throw new Error('no button');
    await click(send);
    await until(() => hasButton(box(), 'إظهار'), 'hidden');
    expect(bodiesOf(api, RELEASE_API.slice(4))).toMatchObject([{ shown: false }]);
    api.answers[RELEASE_API] = () => json(200, { ...shown, version: 3 });
    await click(buttonNamed(box(), 'إظهار'));
    await until(() => hasButton(box(), 'إخفاء'), 'shown');
  });

  it('another doctor’s is only read, and a refusal is said', async () => {
    await openDocument({ ...shown, allowed: [] });
    expect(box().querySelectorAll('button')).toHaveLength(0);
    await closePage();
    const api = await openDocument(hidden);
    api.answers[RELEASE_API] = () => errorAnswer(409, 'already_cancelled');
    await click(buttonNamed(box(), 'إظهار'));
    await until(() => box().querySelector('[role="alert"]') !== null, 'the refusal');
  });
});
