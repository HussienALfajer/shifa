// Slice A-08-06: «معاينة وإصدار» (`A08Issue`; spec A-08 criteria 9, 12, 14, 21, 24, 30): the paper as it
// would be printed at each choice, the issue and its print, a lost answer that issues nothing
// twice, each refusal in words, and the draft deleted or issued elsewhere.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { radioNamed } from './a04-book-support.tsx';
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
import { until } from './a06o-support.ts';
import { VISIT_PAGE, visit } from './a07-visit-support.ts';
import {
  boxNamed,
  documentApi,
  documentView,
  HEAD,
  ISSUE_API,
  PREVIEW_API,
  preview,
  printed,
  printer,
} from './a08-documents-support.ts';
import { ADVICE, bar, lineAt, open, part } from './a08-prescription-page.ts';
import {
  AMOXICILLIN,
  freeLineOf,
  line,
  MATCH,
  PARACETAMOL,
  PENICILLIN,
  prescription,
  RX_API,
  RX_PAGE,
  type RxServer,
  rxServer,
  unchecked,
} from './a08-prescription-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

let press: ReturnType<typeof printer>;
beforeEach(() => {
  press = printer();
});
afterEach(async () => {
  await closePage();
  press.restore();
});

type Issue = { commandId: string } & Record<string, unknown>;
const issues = (api: FakeApi) => bodiesOf(api, ISSUE_API.slice(4)) as Issue[];
const previews = (api: FakeApi) => bodiesOf(api, PREVIEW_API.slice(4));
const box = () => one('[data-testid="issue-dialog"]');
const phase = () => box().dataset['phase'];

/** The dialog open over `server`'s draft, which answers as the real one does. */
async function ask(server: RxServer = rxServer()) {
  const { api } = server;
  api.answers[PREVIEW_API] = () => json(200, preview());
  api.answers[ISSUE_API] = () => json(200, HEAD);
  api.answers[`${documentApi()}/prints`] = () => json(200, printed());
  await open(server);
  await click(buttonNamed(part('bar'), 'معاينة وإصدار'));
  await until(() => !noDialog(), 'the dialog');
  await until(
    () => one('[data-testid="paper"]', dialog()).dataset['ready'] === 'true',
    'the paper',
  );
  return server;
}

describe('the dialog', () => {
  it('shows the paper and asks for it again at each choice; nothing is chosen beforehand', async () => {
    const { api } = await ask();
    expect(dialog().textContent).toContain('معاينة كما ستُطبع · ليست أصلًا');
    expect(dialog().textContent).toContain('A5 · ترويسة مطبوعة من النظام');
    expect(previews(api)).toEqual([{ signing: 'hand', diagnosis: false }]);
    await click(boxNamed(dialog(), 'اطبع التشخيص: التهاب البلعوم الحاد'));
    await click(radioNamed(dialog(), 'توقيع وختم بالصورة'));
    await until(() => previews(api).length === 3, 'the paper of the choices');
    expect(previews(api).at(-1)).toEqual({ signing: 'image', diagnosis: true });
    await click(boxNamed(dialog(), 'Paracetamol 500 mg'));
    await click(buttonNamed(dialog(), 'إصدار فقط'));
    await until(() => phase() === 'issued', 'the issue');
    expect(issues(api)).toMatchObject([
      {
        expectVersion: 2,
        signing: 'image',
        diagnosis: true,
        medicationLineIds: [line(1, PARACETAMOL).id],
      },
    ]);
  });

  it('saves what was typed first, and issues that version', async () => {
    const server = rxServer();
    server.api.answers[PREVIEW_API] = () => json(200, preview());
    server.api.answers[ISSUE_API] = () => json(200, HEAD);
    await open(server);
    await type(field(part('advice'), ADVICE), 'راحة');
    await click(buttonNamed(part('bar'), 'معاينة وإصدار'));
    await until(() => !noDialog(), 'the dialog');
    expect(server.held.rx.advice).toBe('راحة');
    await until(() => !buttonNamed(dialog(), 'إصدار فقط').disabled, 'the paper');
    await click(buttonNamed(dialog(), 'إصدار فقط'));
    await until(() => phase() === 'issued', 'the issue');
    expect(issues(server.api)[0]?.['expectVersion']).toBe(3);
  });

  it('does not open over a draft that was not saved', async () => {
    const server = rxServer();
    await open(server);
    server.api.answers[RX_API] = () => errorAnswer(500, 'internal_error');
    await type(field(part('advice'), ADVICE), 'راحة');
    await click(buttonNamed(part('bar'), 'معاينة وإصدار'));
    await flush(100);
    expect(noDialog()).toBe(true);
    expect(bar()).toContain('لم تُحفظ');
  });

  it('says again which lines went on over a warning or were not checked', async () => {
    const acknowledgement = { reason: 'لا بديل مناسب', at: '2026-12-03T07:47:00.000Z' };
    const lines = [
      line(1, AMOXICILLIN, { safety: { ...MATCH, acknowledgement } }),
      freeLineOf(2, 'شاي بابونج', 'كوب مساءً'),
    ];
    await ask(rxServer(prescription(lines)));
    const points = one('[data-testid="issue-points"]').textContent;
    expect(points).toContain('السطر 1: تنبيه حساسية أقررتَ به. السبب: لا بديل مناسب');
    expect(points).toContain('السطر 2: لم تُفحص الحساسية تلقائيًا');
  });

  // The line was compared with the known agent only: it has no mark, so the agent is named here.
  it('names an allergy no list knows, though its line was compared with the others', async () => {
    const safety = { ...unchecked('unknown_agent') };
    const shown = prescription([line(1, PARACETAMOL, { safety })]);
    const [known] = visit().alerts;
    const other = { ...must(known, 'alert'), label: 'غبار الطلع', historyItemId: null };
    const alerts = [must(known, 'alert'), other];
    await ask(
      rxServer(
        { ...shown, safety: { ...shown.safety, agentsUnknown: ['غبار الطلع'] } },
        { alerts },
      ),
    );
    expect(one('[data-testid="issue-points"]').textContent).toContain(
      'حساسية «غبار الطلع»: لم يتعرّف شفاء على كل كلماتها',
    );
  });

  it('a doctor without a picture of a signature signs by hand', async () => {
    const server = rxServer();
    await ask(server);
    await click(buttonNamed(dialog(), 'رجوع إلى التعديل'));
    server.api.answers[PREVIEW_API] = () =>
      json(200, preview({ signing: { default: 'hand', imageAvailable: false } }));
    await click(buttonNamed(part('bar'), 'معاينة وإصدار'));
    await until(() => dialog().textContent.includes('لم ترفع صورة توقيعك بعد'), 'the paper');
  });
});

describe('«إصدار وطباعة»', () => {
  it('issues once, prints the original, and asks if the paper came out', async () => {
    const { api } = await ask();
    await click(buttonNamed(dialog(), 'إصدار وطباعة'));
    await until(() => press.papers.length === 1, 'the print');
    expect(press.papers[0]).toContain(HEAD.number);
    await until(() => box().textContent.includes('هل خرجت الورقة؟'), 'the question');
    await click(buttonNamed(dialog(), 'لا، اطبع ثانية'));
    await until(() => press.papers.length === 2, 'the second print');
    expect(issues(api)).toHaveLength(1);
    const prints = bodiesOf(api, `${documentApi().slice(4)}/prints`) as Issue[];
    expect(new Set(prints.map((p) => p.commandId)).size).toBe(2);
    await until(() => !buttonNamed(dialog(), 'نعم، أنهِ').disabled, 'the print to end');
    await click(buttonNamed(dialog(), 'نعم، أنهِ'));
    await until(() => routerOf().state.location.pathname === VISIT_PAGE, 'the visit');
  });

  it('a print without an answer leaves it issued and printable, by the same command', async () => {
    const { api } = await ask();
    api.answers[`${documentApi()}/prints`] = () => errorAnswer(500, 'internal_error');
    await click(buttonNamed(dialog(), 'إصدار وطباعة'));
    await until(() => box().textContent.includes('لم تُطبع'), 'the failure');
    expect(phase()).toBe('issued');
    api.answers[`${documentApi()}/prints`] = () => json(200, printed());
    await click(buttonNamed(dialog(), 'اطبع الأصل الآن'));
    await until(() => press.papers.length === 1, 'the print');
    const prints = bodiesOf(api, `${documentApi().slice(4)}/prints`) as Issue[];
    expect(new Set(prints.map((p) => p.commandId)).size).toBe(1);
  });

  it('closing after an issue goes to the visit, never back to a draft that is gone', async () => {
    await ask();
    await click(buttonNamed(dialog(), 'إصدار فقط'));
    await until(() => phase() === 'issued', 'the issue');
    expect(box().textContent).toContain('لم تُطبع بعد');
    await click(buttonNamed(dialog(), 'إغلاق'));
    await until(() => routerOf().state.location.pathname === VISIT_PAGE, 'the visit');
  });
});

describe('when it is not issued', () => {
  it('a lost answer sends the very same request again, its choices locked', async () => {
    const { api } = await ask();
    api.answers[ISSUE_API] = () => Promise.reject(new TypeError('Failed to fetch'));
    await click(buttonNamed(dialog(), 'إصدار فقط'));
    await until(() => phase() === 'lost', 'the lost answer');
    expect(box().textContent).toContain('ولن تصدر مرتين');
    expect('disabled' in boxNamed(dialog(), 'Paracetamol 500 mg').dataset).toBe(true);
    api.answers[ISSUE_API] = () => json(200, HEAD);
    await click(buttonNamed(dialog(), 'إصدار فقط'));
    await until(() => phase() === 'issued', 'the issue');
    expect(issues(api)[1]).toEqual(issues(api)[0]);
  });

  it('an allergy recorded since: which line and which allergy, and back to it', async () => {
    const { api } = await ask();
    const [first] = prescription().lines;
    api.answers[ISSUE_API] = () =>
      errorAnswer(409, 'allergy_unacknowledged', {
        lineIds: [must(first).id],
        lineAllergies: [{ lineId: must(first).id, state: 'match', allergies: [PENICILLIN] }],
      });
    await click(buttonNamed(dialog(), 'إصدار فقط'));
    await until(() => phase() === 'allergy', 'the refusal');
    const said = one('[data-testid="issue-allergy"]').textContent;
    expect(said).toContain('السطر 1 (\u2066Paracetamol 500 mg\u2069): يطابق حساسية «بنسلين»');
    expect(said).toContain('لم يُصدر شيء ولم يُستهلك رقم');
    await click(buttonNamed(dialog(), 'عُد إلى السطر'));
    expect(noDialog()).toBe(true);
    expect(lineAt(1)).toBeTruthy();
  });

  it('a draft changed elsewhere is shown as it is now', async () => {
    const { api, held } = await ask();
    const theirs = { ...held.rx, version: 7, advice: 'سوائل' };
    held.rx = theirs;
    api.answers[ISSUE_API] = () => errorAnswer(409, 'stale', { prescription: theirs });
    await click(buttonNamed(dialog(), 'إصدار فقط'));
    await until(() => phase() === 'stale', 'the refusal');
    await click(buttonNamed(dialog(), 'راجع الوصفة'));
    expect(noDialog()).toBe(true);
    expect(field(part('advice'), ADVICE).value).toBe('سوائل');
  });

  it('issued elsewhere from another version: its own page, never this paper with its number', async () => {
    const { api } = await ask();
    const gone = () => errorAnswer(409, 'document_issued', { documentId: HEAD.id });
    api.answers[ISSUE_API] = gone;
    api.answers[RX_API] = gone;
    await click(buttonNamed(dialog(), 'إصدار فقط'));
    await until(() => hasButton(document, 'افتح الوصفة'), 'the way to it');
    expect(noDialog()).toBe(true);
  });

  it.each([
    [409, 'patient_archived', undefined, 'الملف مؤرشف'],
    [409, 'visit_signed', undefined, 'وُقّعت الزيارة'],
    [400, 'validation_failed', 'history_full', 'بلغت «الأدوية الحالية»'],
    [400, 'validation_failed', 'no_signature_image', 'لا صورة توقيع لك'],
    [429, 'rate_limited', undefined, 'محاولات كثيرة'],
    [403, 'forbidden', undefined, 'لم يقبلها الخادم'],
  ])('%s %s says why, and the next press is a new command', async (status, code, reason, words) => {
    const { api } = await ask();
    const details =
      reason === undefined ? {} : { details: [{ path: 'signing', message: 'No', reason }] };
    api.answers[ISSUE_API] = () => errorAnswer(status, code, details);
    await click(buttonNamed(dialog(), 'إصدار فقط'));
    await until(() => box().textContent.includes(words), words);
    api.answers[ISSUE_API] = () => json(200, HEAD);
    await click(buttonNamed(dialog(), 'إصدار فقط'));
    await until(() => phase() === 'issued', 'the issue');
    expect(new Set(issues(api).map((i) => i.commandId)).size).toBe(2);
  });
});

describe('the draft', () => {
  it('is deleted from the bar, after a question, and leads back to the visit', async () => {
    const { api } = await open();
    await click(buttonNamed(part('bar'), 'احذف المسودة'));
    expect(dialog().textContent).toContain('حذف مسودة الوصفة؟');
    const before = must(api.answers[RX_API]);
    api.answers[RX_API] = (...sent) =>
      api.calls.at(-1) === `DELETE ${RX_API}`
        ? new Response(null, { status: 204 })
        : before(...sent);
    await click(buttonNamed(dialog(), 'احذف المسودة'));
    await until(() => routerOf().state.location.pathname === VISIT_PAGE, 'the visit');
    expect(api.requested).toContain(`${RX_API}?expectVersion=2`);
  });

  it('issued elsewhere: its document is one press away', async () => {
    const server = rxServer();
    server.api.answers[RX_API] = () => errorAnswer(409, 'document_issued', { documentId: HEAD.id });
    server.api.answers[documentApi()] = () => json(200, documentView());
    await openPage(server.api, RX_PAGE);
    await until(() => hasButton(document, 'افتح الوصفة'), 'the way to it');
    await click(buttonNamed(document, 'افتح الوصفة'));
    await until(() => document.querySelector('[data-testid="document-viewer"]') !== null, 'it');
  });
});
