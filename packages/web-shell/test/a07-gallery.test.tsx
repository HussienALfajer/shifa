// Slice A-07-14: «الملفات» and the viewer as the owner approved `A07Gallery` (2026-12-16; spec A-07
// criteria 24, 25, 53–55; gaps 23, 24; improvements 19, 20): the list by type, opening a file by a
// link of its own, the next one, hiding with a reason and taking it back, the owner and the hidden
// ones, correcting a file's data, and the member who reads no clinical content.
import 'fake-indexeddb/auto';
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { chooseOption, radioNamed } from './a04-book-support.tsx';
import { bodiesOf, buttonNamed, dialog, hasButton, noDialog, one, toasts } from './a05d-support.ts';
import {
  CONTEXT_API,
  closeFiles,
  type FilesBench,
  fileApi,
  filesBench,
  LIST_API,
  openFiles,
} from './a07-files-page.tsx';
import { attachment, hiddenAttachment, pdfAttachment } from './a07-files-support.ts';
import { VISIT_ID } from './a07-visit-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closeFiles);

const panel = () => one('[data-testid="files-panel"]');
const cards = () => [...panel().querySelectorAll<HTMLElement>('ul li button')];
const viewer = () => one('[data-testid="file-viewer"]');
const count = (bench: FilesBench, call: string) => bench.api.calls.filter((c) => c === call).length;
const open = async (at: number) => {
  const card = cards()[at];
  if (!card) throw new Error(`no card ${String(at)}`);
  await click(card);
  await flush(60);
};
/** The dialog on top of the viewer. */
const top = () => {
  const all = [...document.querySelectorAll<HTMLElement>('[role="dialog"]')];
  return all.at(-1) ?? dialog();
};

const three = () => [
  pdfAttachment(1),
  attachment(2),
  attachment(3, { type: 'photo', afterSigning: true, visitId: VISIT_ID }),
];

describe('the gallery', () => {
  it('shows every file, newest first, and one type when asked, by one read', async () => {
    const bench = filesBench('doctor', three());
    await openFiles(bench);
    expect(panel().textContent).toContain('الملفات · 3');
    expect(panel().textContent).toContain('كل فتح مسجّل');
    expect(cards()).toHaveLength(3);
    expect(cards()[0]?.textContent).toContain('PDF · 3');
    expect(cards()[2]?.textContent).toContain('أُضيف بعد التوقيع');
    await chooseOption(panel(), 'النوع', 'نتيجة');
    expect(cards()).toHaveLength(2);
    await chooseOption(panel(), 'النوع', 'تقرير');
    expect(panel().textContent).toContain('لا ملفات من هذا النوع');
    expect(count(bench, `GET ${LIST_API}`)).toBe(1);
    // A picture's small one is asked for; a PDF has none.
    expect(count(bench, `GET ${fileApi(three()[0]?.id ?? '', '/thumbnail')}`)).toBe(0);
    expect(count(bench, `GET ${fileApi(three()[1]?.id ?? '', '/thumbnail')}`)).toBe(1);
  });

  it('says that there is none, with the way to attach one', async () => {
    await openFiles(filesBench('doctor'));
    expect(panel().textContent).toContain('لا ملفات بعد');
    await click(buttonNamed(panel(), 'إرفاق ملف'));
    expect(dialog().textContent).toContain('إرفاق ملف:');
  });

  it('says that the list did not come, and reads it again', async () => {
    const bench = filesBench('doctor', three());
    const answer = bench.api.answers[LIST_API];
    bench.api.answers[LIST_API] = () => errorAnswer(500, 'internal');
    await openFiles(bench);
    expect(panel().textContent).toContain('تعذّر تحميل الملفات');
    if (answer) bench.api.answers[LIST_API] = answer;
    await click(buttonNamed(panel(), 'إعادة المحاولة'));
    await flush(60);
    expect(cards()).toHaveLength(3);
  });

  it('offline: says why nothing opens, then reads again when the connection is back', async () => {
    const bench = filesBench('doctor', three());
    await openFiles(bench);
    await act(async () => {
      onlineManager.setOnline(false);
      await Promise.resolve();
    });
    expect(panel().textContent).toContain('لا تُعرض دون اتصال');
    await act(async () => {
      onlineManager.setOnline(true);
      await Promise.resolve();
    });
    await flush(500);
    expect(panel().textContent).not.toContain('لا تُعرض دون اتصال');
    expect(count(bench, `GET ${LIST_API}`)).toBe(2);
  });
});

describe('the viewer', () => {
  it('opens a file by its own link, enlarges it, and goes to the next', async () => {
    const files = three();
    const bench = filesBench('doctor', files);
    await openFiles(bench);
    await open(1);
    expect(dialog().textContent).toContain('نتيجة تحليل · 01/12/2026');
    expect(viewer().textContent).toContain('2 من 3');
    expect(viewer().querySelector('img')?.src).toMatch(/^blob:/);
    expect(viewer().textContent).toContain('ملاءمة');
    await click(buttonNamed(viewer(), 'تكبير'));
    expect(viewer().textContent).toContain('130%');
    await click(buttonNamed(viewer(), 'الملف التالي'));
    await flush(60);
    expect(viewer().textContent).toContain('3 من 3');
    // Another file is fitted again.
    expect(viewer().textContent).toContain('ملاءمة');
    expect(buttonNamed(viewer(), 'الملف التالي').disabled).toBe(true);
    for (const id of [files[1]?.id, files[2]?.id])
      expect(count(bench, `POST ${fileApi(id ?? '', '/link')}`)).toBe(1);
  });

  it('goes by the arrow keys as Arabic reads: left is next', async () => {
    await openFiles(filesBench('doctor', three()));
    await open(0);
    const press = async (key: string) => {
      await act(async () => {
        buttonNamed(viewer(), 'الملف التالي').dispatchEvent(
          new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
        );
        await Promise.resolve();
      });
      await flush(40);
    };
    await press('ArrowLeft');
    expect(viewer().textContent).toContain('2 من 3');
    await press('ArrowRight');
    expect(viewer().textContent).toContain('1 من 3');
  });

  it('shows a PDF through the browser, a page at a time', async () => {
    await openFiles(filesBench('doctor', three()));
    await open(0);
    const frame = () => viewer().querySelector('iframe')?.getAttribute('src') ?? '';
    expect(viewer().textContent).toContain('صفحة 1 من 3');
    expect(frame()).toMatch(/^blob:.*page=1/);
    await click(buttonNamed(viewer(), 'الصفحة التالية'));
    expect(viewer().textContent).toContain('صفحة 2 من 3');
    expect(frame()).toContain('page=2');
    // A window of its own would outlive the session: only where there is no reader.
    expect(hasButton(viewer(), 'افتح في نافذة جديدة')).toBe(false);
    // A link inside the paper would take the whole tab: the browser asks first, while it is open.
    const leave = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(leave()).toBe(true);
    await click(buttonNamed(dialog(), 'إغلاق العارض'));
    expect(leave()).toBe(false);
  });

  it('a link that failed: a new one at the next try', async () => {
    const files = three();
    const bench = filesBench('doctor', files);
    await openFiles(bench);
    const link = fileApi(files[1]?.id ?? '', '/link');
    const answer = bench.api.answers[link];
    bench.api.answers[link] = () => errorAnswer(503, 'service_unavailable');
    await open(1);
    expect(viewer().textContent).toContain('تعذّر فتح الملف');
    if (answer) bench.api.answers[link] = answer;
    await click(buttonNamed(viewer(), 'إعادة المحاولة'));
    await flush(60);
    expect(viewer().querySelector('img')).not.toBeNull();
    expect(count(bench, `POST ${link}`)).toBe(2);
  });

  it('says a file is no longer there to see, with nothing to try', async () => {
    const files = three();
    const bench = filesBench('doctor', files);
    await openFiles(bench);
    bench.api.answers[fileApi(files[1]?.id ?? '', '/link')] = () => errorAnswer(404, 'not_found');
    await open(1);
    expect(viewer().textContent).toContain('لم يعد هذا الملف متاحًا لك');
    expect(hasButton(viewer(), 'إعادة المحاولة')).toBe(false);
  });

  it('names the visit only by asking when the file has one', async () => {
    const bench = filesBench('doctor', three());
    bench.context.visits = [
      { id: VISIT_ID, startedAt: '2026-11-02T07:00:00.000Z', doctorName: 'د. سامر' },
    ];
    await openFiles(bench);
    await open(1);
    expect(viewer().textContent).toContain('بلا زيارة');
    expect(count(bench, `GET ${CONTEXT_API}`)).toBe(0);
    await click(buttonNamed(viewer(), 'الملف التالي'));
    await flush(60);
    expect(viewer().textContent).toContain('02/11/2026 · د. سامر');
    expect(count(bench, `GET ${CONTEXT_API}`)).toBe(1);
  });
});

describe('a file attached by mistake', () => {
  const hideAnswers = (bench: FilesBench) => {
    const [first] = bench.files;
    if (!first) throw new Error('no file');
    bench.api.answers[fileApi(first.id, '/hide')] = () => {
      const hidden = { ...hiddenAttachment(1), id: first.id, version: 2 };
      bench.files = [hidden, ...bench.files.slice(1)];
      return json(200, hidden);
    };
    bench.api.answers[fileApi(first.id, '/restore')] = () => {
      bench.files = [{ ...first, version: 3 }, ...bench.files.slice(1)];
      return json(200, bench.files[0]);
    };
    return first;
  };

  it('is hidden with its reason, and «تراجع» brings it back', async () => {
    const bench = filesBench('doctor', three());
    const first = hideAnswers(bench);
    await openFiles(bench);
    await open(0);
    await click(buttonNamed(viewer(), 'أُرفق خطأً…'));
    expect(top().textContent).toContain('يختفي من ملف المريض ولا يُحذف');
    await click(radioNamed(top(), 'مكرر'));
    await click(buttonNamed(top(), 'أخفِه'));
    await flush(60);
    expect(bodiesOf(bench.api, `/clinical/attachments/${first.id}/hide`)).toEqual([
      { reason: 'duplicate' },
    ]);
    expect(noDialog()).toBe(true);
    expect(cards()).toHaveLength(2);
    expect(toasts()).toContain('أُخفي الملف');
    await click(buttonNamed(document, 'تراجع'));
    await flush(500);
    expect(cards()).toHaveLength(3);
    expect(count(bench, `POST ${fileApi(first.id, '/restore')}`)).toBe(1);
  });

  it('asks what another reason is before it sends', async () => {
    const bench = filesBench('doctor', three());
    const first = hideAnswers(bench);
    await openFiles(bench);
    await open(0);
    await click(buttonNamed(viewer(), 'أُرفق خطأً…'));
    await click(radioNamed(top(), 'سبب آخر'));
    await click(buttonNamed(top(), 'أخفِه'));
    expect(top().textContent).toContain('اكتب السبب');
    expect(bodiesOf(bench.api, `/clinical/attachments/${first.id}/hide`)).toEqual([]);
    await type(field(top(), 'ما السبب؟'), 'ورقة قديمة');
    await click(buttonNamed(top(), 'أخفِه'));
    await flush(60);
    expect(bodiesOf(bench.api, `/clinical/attachments/${first.id}/hide`)).toEqual([
      { reason: 'other', note: 'ورقة قديمة' },
    ]);
  });

  it('after a day says who can hide it', async () => {
    const files = three();
    const bench = filesBench('doctor', files);
    bench.api.answers[fileApi(files[0]?.id ?? '', '/hide')] = () =>
      errorAnswer(403, 'forbidden', { accessReason: 'hide_window_passed' });
    await openFiles(bench);
    await open(0);
    await click(buttonNamed(viewer(), 'أُرفق خطأً…'));
    await click(buttonNamed(top(), 'أخفِه'));
    await flush(60);
    expect(top().textContent).toContain('مضت 24 ساعة على إرفاقه');
    expect(cards()).toHaveLength(3);
  });

  it('is seen by the owner alone, who brings it back', async () => {
    const files = [...three(), hiddenAttachment(4)];
    const bench = filesBench('owner', files);
    bench.api.answers[fileApi(files[3]?.id ?? '', '/restore')] = () => {
      const back = attachment(4, { version: 2 });
      bench.files = [...three(), back];
      return json(200, back);
    };
    await openFiles(bench);
    expect(cards()).toHaveLength(3);
    await click(radioNamed(panel(), 'مع المخفية · 1'));
    await flush(60);
    expect(cards()).toHaveLength(4);
    expect(cards()[3]?.textContent).toContain('ورقة مريض آخر');
    await open(3);
    expect(dialog().textContent).toContain('مخفي: أُرفق خطأً');
    expect(hasButton(viewer(), 'أُرفق خطأً…')).toBe(false);
    await click(buttonNamed(viewer(), 'أعِده'));
    await flush(500);
    expect(hasButton(viewer(), 'أعِده')).toBe(false);
    expect(toasts()).toContain('عاد الملف');
  });

  it('is no choice for a member without the right', async () => {
    await openFiles(filesBench('doctor', [attachment(1, { allowed: [] })]));
    expect(panel().querySelector('[role="radiogroup"]')).toBeNull();
    await open(0);
    expect(hasButton(viewer(), 'أُرفق خطأً…')).toBe(false);
    expect(hasButton(viewer(), 'تعديل البيانات')).toBe(false);
  });
});

describe('a file’s data', () => {
  it('sends only what changed, over the version read', async () => {
    const files = three();
    const bench = filesBench('doctor', files);
    const id = files[1]?.id ?? '';
    bench.api.answers[fileApi(id)] = () => {
      const next = attachment(2, { type: 'outside_report', version: 2 });
      bench.files = bench.files.map((f) => (f.id === id ? next : f));
      return json(200, next);
    };
    await openFiles(bench);
    await open(1);
    await click(buttonNamed(viewer(), 'تعديل البيانات'));
    await flush(60);
    expect(buttonNamed(top(), 'حفظ').disabled).toBe(true);
    await chooseOption(top(), 'النوع', 'تقرير');
    await click(buttonNamed(top(), 'حفظ'));
    await flush(500);
    expect(bodiesOf(bench.api, `/clinical/attachments/${id}`)).toEqual([
      { expectVersion: 1, type: 'outside_report' },
    ]);
    expect(viewer().textContent).toContain('تقرير من خارج العيادة');
    expect(toasts()).toContain('حُفظت بيانات الملف');
  });

  it('changed by someone else meanwhile: says so and reads it again', async () => {
    const files = three();
    const bench = filesBench('doctor', files);
    const id = files[1]?.id ?? '';
    bench.api.answers[fileApi(id)] = () => errorAnswer(409, 'stale');
    await openFiles(bench);
    await open(1);
    await click(buttonNamed(viewer(), 'تعديل البيانات'));
    await flush(60);
    await chooseOption(top(), 'النوع', 'أخرى');
    await click(buttonNamed(top(), 'حفظ'));
    await flush(60);
    expect(top().textContent).toContain('عدّله شخص آخر قبلك');
    const newer = { type: 'outside_report' as const, version: 2 };
    bench.files = files.map((f) => (f.id === id ? { ...f, ...newer } : f));
    await flush(500);
    expect(count(bench, `GET ${LIST_API}`)).toBe(2);
    // The form is of the newer version now, and still says why.
    expect(top().textContent).toContain('عدّله شخص آخر قبلك');
    expect(viewer().textContent).toContain('تقرير من خارج العيادة');
    expect(buttonNamed(top(), 'حفظ').disabled).toBe(true);
  });
});

describe('a member who reads no clinical content', () => {
  it('sees what they attached by name and details, and opens nothing', async () => {
    const files = [attachment(1), attachment(2)];
    const bench = filesBench('reception', files);
    await openFiles(bench);
    expect(panel().textContent).toContain('لا ترى محتوى الملفات بعد رفعها');
    expect(cards()[0]?.textContent).toContain('paper-1.jpg');
    await open(0);
    expect(one('[data-testid="file-details"]').textContent).toContain('paper-1.jpg');
    expect(document.querySelector('[data-testid="file-viewer"]')).toBeNull();
    expect(dialog().textContent).not.toContain('الزيارة');
    const asked = bench.api.calls.filter((c) => /thumbnail|link|attach-context/.test(c));
    expect(asked).toEqual([]);
  });
});
