// Slice A-08-08, «أوراق اليوم» and «ورقة وصفة فارغة» (drawing `A08Today`; spec A-08 criteria 26, 27, 43, 55,
// 56; OD-261): the papers by patient, a print that asks whether paper came out, a patient's papers
// together, one cancelled after it was printed, the filters, an outage, and who has the page.
import { TodayDocument } from '@shifa/contracts';
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chooseOption } from './a04-book-support.tsx';
import { AID } from './a04-support.ts';
import { at, DIMA } from './a05-board-support.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  openPage,
} from './a05d-support.ts';
import { printer } from './a08-documents-support.ts';
import {
  BLANK_API,
  PAPERS_PAGE,
  type PapersBench,
  papersBench,
  TODAY_API,
  todayPaper,
  typeNumber,
} from './a08-printing-support.ts';
import { click, field, flush, type as typeInto } from './render.tsx';
import { errorAnswer } from './support.ts';

let paperTray: ReturnType<typeof printer>;
beforeEach(() => {
  // The day of the papers: another day's say their date.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(at('11:04')) });
  paperTray = printer();
});
afterEach(async () => {
  await closePage();
  vi.useRealTimers();
  paperTray.restore();
  onlineManager.setOnline(true);
});

const KHALED = { displayName: 'خالد يوسف السيد', fileNumber: 10418 };
const MUNA = { displayName: 'منى سليم المصري', fileNumber: 10077 };
const RX = todayPaper(1);
const LEAVE = todayPaper(2, { kind: 'sick_leave', number: '2026-000123' });
const PRINTED = todayPaper(3, { patient: MUNA, printed: true, doctorName: DIMA.name });
const VOID = todayPaper(4, { patient: KHALED, cancelledAt: at('09:50') });
const TAKEN = todayPaper(5, {
  patient: KHALED,
  printed: true,
  cancelledAt: at('10:47'),
  cancelledAfterPrint: true,
});

const open = async (bench: PapersBench) => {
  await openPage(bench.api, PAPERS_PAGE);
  await flush(100);
  return bench;
};
const press = async (name: string, root: ParentNode = document) => {
  await click(buttonNamed(root, name));
  await flush(120);
};
const shown = () => document.body.textContent;
const LRI = '\u2066';
const PDI = '\u2069';
const named = (action: string, noun: string, { number }: TodayDocument) =>
  `${action}: ${noun} ${LRI}${number}${PDI}`;
const row = ({ number }: TodayDocument) => {
  const found = [...document.querySelectorAll<HTMLElement>('[data-testid="paper-row"]')].find((r) =>
    r.textContent.includes(number),
  );
  if (!found) throw new Error(`no row ${number}`);
  return found;
};
const rows = () => document.querySelectorAll('[data-testid="paper-row"]').length;
const prints = (bench: PapersBench, { id }: TodayDocument) =>
  bodiesOf(bench.api, `/clinical/documents/${id}/prints`);
const line = async (on: boolean) => {
  act(() => {
    onlineManager.setOnline(on);
  });
  await flush(60);
};

describe('the papers', () => {
  it('are by patient, each with what it is and where it stands, and nothing of what it says', async () => {
    for (const paper of [RX, LEAVE, PRINTED, VOID, TAKEN]) TodayDocument.parse(paper);
    const bench = await open(papersBench([RX, LEAVE, PRINTED, VOID]));
    expect(bodiesOf(bench.api, '/clinical/documents/today')).toEqual([
      { query: null, doctorId: null, state: null },
    ]);
    expect(document.querySelectorAll('[data-testid="paper-group"]')).toHaveLength(3);
    expect(row(RX).textContent).toContain('لم تُطبع');
    expect(row(RX).textContent).toContain('صدرت 10:52');
    expect(row(LEAVE).textContent).toContain('إجازة مرضية');
    expect(row(PRINTED).textContent).toContain('طُبعت');
    expect(row(PRINTED).textContent).toContain('اطبع نسخة');
    expect(row(VOID).textContent).toContain('ملغاة 09:50');
    expect(row(VOID).textContent).toContain('اطبع وعليها «ملغاة»');
    expect(shown()).toContain('الوصفات والتقارير الصادرة اليوم في فرع الشهباء');
    expect(document.querySelector('nav [aria-current="page"]')?.textContent).toBe('أوراق اليوم');
  });

  it('prints one, asks whether it came out, and claims nothing before the answer', async () => {
    const bench = await open(papersBench([RX, PRINTED]));
    await press(named('اطبع', 'وصفة', RX));
    expect(prints(bench, RX)).toHaveLength(1);
    expect(paperTray.papers).toHaveLength(1);
    expect(paperTray.papers[0]).toContain(RX.number);
    expect(row(RX).textContent).toContain('هل خرجت؟');
    expect(row(RX).textContent).toContain('أُرسلت إلى الطابعة 11:04');
    expect(shown()).not.toContain('طُبعت كل أوراق اليوم');
    // It stays under the chip it was found under until somebody answers.
    await press('لم تُطبع 1');
    expect(rows()).toBe(1);
    await press(named('نعم', 'وصفة', RX));
    expect(rows()).toBe(0);
    await press('الكل 2');
    expect(row(RX).textContent).toContain('اطبع ثانية');
    expect(shown()).toContain('طُبعت كل أوراق اليوم');
  });

  it('prints a patient’s papers in one press, then says that all came out', async () => {
    const bench = await open(papersBench([RX, LEAVE, PRINTED]));
    await press('اطبع الورقتين');
    expect(prints(bench, RX)).toHaveLength(1);
    expect(prints(bench, LEAVE)).toHaveLength(1);
    expect(paperTray.papers).toHaveLength(1);
    expect(paperTray.papers[0]).toContain(RX.number);
    expect(paperTray.papers[0]).toContain(LEAVE.number);
    expect(hasButton(document, 'اطبع الورقتين')).toBe(false);
    await press('خرجت كلها');
    expect(shown()).not.toContain('هل خرجت؟');
  });

  it('repeats a print whose answer was lost with the same command', async () => {
    const bench = await open(papersBench([RX]));
    const path = `/api/clinical/documents/${RX.id}/prints`;
    const { [path]: answer } = bench.api.answers;
    bench.api.answers[path] = () => errorAnswer(503, 'unavailable');
    await press(named('اطبع', 'وصفة', RX));
    expect(shown()).toContain('لم يصل الرد من الخادم. أعد المحاولة.');
    expect(paperTray.papers).toHaveLength(0);
    if (answer) bench.api.answers[path] = answer;
    await press(named('اطبع', 'وصفة', RX));
    const [first, second] = prints(bench, RX);
    expect(first).toEqual(second);
    expect(paperTray.papers).toHaveLength(1);
    // Another press is another print.
    await press(named('اطبع ثانية', 'وصفة', RX));
    expect(prints(bench, RX)[2]).not.toEqual(second);
  });

  it('asks about one whose printer’s window did not open, and never says that all are printed', async () => {
    await open(papersBench([RX]));
    paperTray.shut = true;
    await press(named('اطبع', 'وصفة', RX));
    expect(paperTray.papers).toHaveLength(0);
    expect(row(RX).textContent).toContain('هل خرجت؟');
    expect(hasButton(document, named('اطبع ثانية', 'وصفة', RX))).toBe(true);
    expect(shown()).not.toContain('طُبعت كل أوراق اليوم');
  });

  it('prints nothing once its member signed out', async () => {
    const bench = await open(papersBench([RX]));
    const path = `/api/clinical/documents/${RX.id}/prints`;
    const { [path]: answer } = bench.api.answers;
    let give: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      give = resolve;
    });
    bench.api.answers[path] = async (body, url) => {
      await held;
      if (!answer) throw new Error('no answer');
      return answer(body, url);
    };
    await press(named('اطبع', 'وصفة', RX));
    await press('خروج');
    await flush(100);
    expect(bench.api.calls).toContain('POST /api/auth/sign-out');
    give();
    await flush(200);
    expect(paperTray.papers).toHaveLength(0);
  });

  it('prints nothing when its member signs out while the paper is laid out', async () => {
    paperTray.ready = false;
    const bench = await open(papersBench([RX]));
    await press(named('اطبع', 'وصفة', RX));
    await flush(100);
    expect(prints(bench, RX)).toHaveLength(1);
    await press('خروج');
    await flush(100);
    expect(bench.api.calls).toContain('POST /api/auth/sign-out');
    paperTray.ready = true;
    await flush(200);
    expect(paperTray.papers).toHaveLength(0);
  });
});

describe('cancelled after it was printed', () => {
  it('says whom to take the paper back from, until it is back', async () => {
    const bench = await open(papersBench([TAKEN, RX]));
    expect(shown()).toContain('أُلغيت بعد طباعتها');
    expect(shown()).toContain(KHALED.displayName);
    expect(row(TAKEN).textContent).toContain('استردّ الورقة من المريض');
    await press(named('استُردّت', 'وصفة', TAKEN));
    expect(bodiesOf(bench.api, `/clinical/documents/${TAKEN.id}/recovered`)).toHaveLength(1);
    expect(row(TAKEN).textContent).toContain('استُردّت الورقة');
    expect(shown()).not.toContain('أُلغيت بعد طباعتها');
  });

  it('counts them when there are more', async () => {
    await open(papersBench([TAKEN, { ...TAKEN, id: AID(889), number: '2026-000777' }]));
    expect(shown()).toContain('أُلغيت ورقتان بعد طباعتهما');
  });

  // Audit PAT-06: the paper of an earlier day stays until it is back.
  it('names the day of a paper issued before today, and prints it no more', async () => {
    const old = { ...TAKEN, issuedAt: '2026-11-30T09:12:00.000Z' };
    const bench = await open(papersBench([old, RX]));
    expect(row(old).textContent).toContain('صدرت 30/11/2026 12:12');
    expect(row(old).textContent).toContain('ملغاة 10:47');
    expect(row(RX).textContent).toContain('صدرت 10:52');
    // The server prints today's papers only.
    expect(hasButton(row(old), named('اطبع وعليها «ملغاة»', 'وصفة', old))).toBe(false);
    await press(named('استُردّت', 'وصفة', old));
    expect(bodiesOf(bench.api, `/clinical/documents/${old.id}/recovered`)).toHaveLength(1);
  });
});

describe('finding one', () => {
  it('by name, file number, state and doctor, with no word typed ever sent', async () => {
    const bench = await open(papersBench([RX, LEAVE, PRINTED, VOID]));
    const search = field(document.body, 'ابحث باسم المريض أو رقم ملفه');
    await typeInto(search, 'خالد');
    await flush();
    expect(rows()).toBe(1);
    expect(hasButton(document, 'ملغاة 1')).toBe(true);
    await typeInto(search, '10077');
    await flush();
    expect(rows()).toBe(1);
    await press('ملغاة 0');
    expect(shown()).toContain('لا أوراق بهذا الاختيار');
    await typeInto(search, '');
    await press('الكل 4');
    await chooseOption(document.body, 'الطبيب', DIMA.name);
    await flush(100);
    expect(rows()).toBe(1);
    const asked = bodiesOf(bench.api, '/clinical/documents/today');
    expect(asked.at(-1)).toEqual({ query: null, doctorId: DIMA.memberId, state: null });
    expect(JSON.stringify(asked)).not.toContain('خالد');
  });

  it('says so when there is nothing yet, and that one just came', async () => {
    const bench = papersBench([RX]);
    bench.papers = [];
    await open(bench);
    expect(shown()).toContain('لا أوراق بعد');
    bench.papers = [RX];
    await line(false);
    await line(true);
    await flush(100);
    expect(row(RX).textContent).toContain('وصلت الآن');
    // Printed, it is news no more.
    await press(named('اطبع', 'وصفة', RX));
    expect(row(RX).textContent).not.toContain('وصلت الآن');
  });
});

describe('without a line', () => {
  it('keeps the list as it last came, prints none of it, and still prints blank sheets', async () => {
    await open(papersBench([RX, TAKEN]));
    await line(false);
    expect(shown()).toContain('القائمة كما وصلت آخر مرة');
    expect(buttonNamed(document, named('اطبع', 'وصفة', RX)).disabled).toBe(true);
    expect(buttonNamed(document, named('استُردّت', 'وصفة', TAKEN)).disabled).toBe(true);
    await press('ورقة وصفة فارغة');
    await flush(100);
    await press('اطبع', dialog());
    expect(noDialog()).toBe(true);
    expect(paperTray.papers).toHaveLength(1);
    expect(shown()).toContain('أُرسلت أوراق فارغة إلى الطابعة: 5');
  });

  it('a first read that fails can be tried again', async () => {
    const bench = papersBench([RX]);
    const { [TODAY_API]: answer } = bench.api.answers;
    bench.api.answers[TODAY_API] = () => errorAnswer(503, 'unavailable');
    await open(bench);
    expect(shown()).toContain('تعذّر فتح أوراق اليوم');
    if (answer) bench.api.answers[TODAY_API] = answer;
    await press('إعادة المحاولة');
    expect(rows()).toBe(1);
  });
});

describe('the blank sheet', () => {
  it('is for a doctor of the branch, from one to fifty, and asks for no patient', async () => {
    const bench = await open(papersBench([]));
    await press('ورقة وصفة فارغة');
    await chooseOption(dialog(), 'باسم الطبيب', DIMA.name);
    await flush(60);
    expect(bench.api.requested).toContain(`${BLANK_API}?doctorId=${DIMA.memberId}`);
    await typeNumber(field(dialog(), 'عدد الأوراق'), '');
    expect(dialog().textContent).toContain('من 1 إلى 50 ورقة.');
    expect(buttonNamed(dialog(), 'اطبع').disabled).toBe(true);
    // Held within its limits: never fifty-one papers.
    await typeNumber(field(dialog(), 'عدد الأوراق'), '51');
    await press('اطبع', dialog());
    expect(shown()).toContain('أُرسلت أوراق فارغة إلى الطابعة: 50');
  });

  it('says why when its shape did not come', async () => {
    const bench = papersBench([]);
    bench.api.answers[BLANK_API] = () => errorAnswer(503, 'unavailable');
    await open(bench);
    await press('ورقة وصفة فارغة');
    expect(dialog().textContent).toContain('لم يصل شكل الورقة من الخادم.');
    expect(buttonNamed(dialog(), 'اطبع').disabled).toBe(true);
  });

  it('is read ahead for each doctor, so another’s prints without a line too', async () => {
    const bench = await open(papersBench([]));
    expect(bench.api.requested).toContain(`${BLANK_API}?doctorId=${DIMA.memberId}`);
    await line(false);
    bench.api.answers[BLANK_API] = () => errorAnswer(503, 'unavailable');
    await press('ورقة وصفة فارغة');
    await chooseOption(dialog(), 'باسم الطبيب', DIMA.name);
    await flush(60);
    await press('اطبع', dialog());
    expect(paperTray.papers).toHaveLength(1);
  });

  it('does not take doctors that did not come for a branch without any', async () => {
    const bench = papersBench([]);
    const path = '/api/scheduling/doctors';
    const { [path]: answer } = bench.api.answers;
    bench.api.answers[path] = () => errorAnswer(503, 'unavailable');
    await open(bench);
    await press('ورقة وصفة فارغة');
    expect(dialog().textContent).toContain('لم تصل أسماء أطباء الفرع من الخادم.');
    expect(dialog().textContent).not.toContain('لا طبيب في هذا الفرع بعد');
    if (answer) bench.api.answers[path] = answer;
    await press('إعادة المحاولة', dialog());
    expect(buttonNamed(dialog(), 'اطبع').disabled).toBe(false);
  });
});

describe('whose it is', () => {
  it('the names go when the right is taken away meanwhile', async () => {
    const bench = await open(papersBench([RX]));
    expect(rows()).toBe(1);
    bench.api.answers[TODAY_API] = () => errorAnswer(403, 'forbidden');
    await line(false);
    await line(true);
    await flush(100);
    expect(shown()).toContain('طباعة الأوراق الطبية ليست مفعّلة لك');
    expect(shown()).not.toContain(RX.patient.displayName);
  });

  it('without the print key there is no item, no list and no sheet', async () => {
    const bench = await open(papersBench([RX], { holds: false }));
    expect(shown()).toContain('طباعة الأوراق الطبية ليست مفعّلة لك');
    expect(document.querySelector('nav')?.textContent).not.toContain('أوراق اليوم');
    expect(hasButton(document, 'ورقة وصفة فارغة')).toBe(false);
    expect(bench.api.calls).not.toContain(`POST ${TODAY_API}`);
  });

  it('nor for a support session', async () => {
    const bench = await open(papersBench([RX], { role: 'support' }));
    expect(shown()).toContain('أوراق اليوم لا تُفتح في دخول الدعم');
    expect(bench.api.calls).not.toContain(`POST ${TODAY_API}`);
  });
});
