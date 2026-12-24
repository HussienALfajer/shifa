// Slice A-08-08, «طباعتي» (drawing `A08MyPrint`; spec A-08 criteria 30, 31, 53; OD-262; gap 14; improvement
// 16): how a doctor's name is printed, their signature and stamp as they come out, what a document
// starts with, and that nobody but them has the page, the owner least of all.
import { PrintProfile, SavePrintProfileRequest, UploadedFile } from '@shifa/contracts';
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AID } from './a04-support.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  openPage,
} from './a05d-support.ts';
import { until } from './a07-files-page.tsx';
import { printer } from './a08-documents-support.ts';
import {
  CLEANED_URL,
  PNG_URL,
  PROFILE_API,
  PROFILE_PAGE,
  type ProfileBench,
  pickPicture,
  pngFile,
  printProfile,
  profileBench,
  sampleHtml,
  signingApi,
} from './a08-printing-support.ts';
import { click, field, flush, type as typeInto } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let paperTray: ReturnType<typeof printer>;
beforeEach(() => {
  paperTray = printer();
});
afterEach(async () => {
  await closePage();
  paperTray.restore();
  onlineManager.setOnline(true);
});

const open = async (bench: ProfileBench = profileBench()) => {
  await openPage(bench.api, PROFILE_PAGE);
  await flush(350);
  return bench;
};
const press = async (name: string, root: ParentNode = document) => {
  await click(buttonNamed(root, name));
  await flush(60);
};
const typeIn = async (label: string, value: string) => {
  await typeInto(field(document.body, label), value);
  await flush(350);
};
const shown = () => document.body.textContent;
const saves = (bench: ProfileBench) =>
  bodiesOf(bench.api, '/me/print-profile').map((b) => SavePrintProfileRequest.parse(b));
const choice = (label: string) => {
  const found = [...document.querySelectorAll<HTMLElement>('[role="radio"]')].find(
    (r) => (r.closest('label') ?? r).textContent.trim() === label,
  );
  if (!found) throw new Error(`no choice ${label}`);
  return found;
};
const off = (radio: HTMLElement) =>
  radio.hasAttribute('data-disabled') || radio.getAttribute('aria-disabled') === 'true';
const SIGNED = printProfile({
  signature: { fileId: AID(890), clean: true },
  defaultSigning: 'image',
});

describe('the name and the number', () => {
  it('prints what is typed, and saves it', async () => {
    PrintProfile.parse(printProfile());
    const bench = await open();
    expect(sampleHtml()).toContain('سامر حداد');
    await typeIn('الاختصاص المطبوع', 'طب الأطفال');
    await typeIn('رقم الترخيص (اختياري)', '4417');
    expect(sampleHtml()).toContain('طب الأطفال');
    expect(sampleHtml()).toContain('4417');
    await press('احفظ');
    expect(saves(bench)).toEqual([
      {
        expectVersion: 2,
        title: 'dr',
        specialty: 'طب الأطفال',
        licenceKind: 'licence',
        licence: '4417',
        defaultSigning: 'hand',
      },
    ]);
    expect(shown()).toContain('تسري على ما تصدره من الآن.');
  });

  it('does not save without a specialty', async () => {
    await open();
    await typeIn('الاختصاص المطبوع', '');
    expect(shown()).toContain('اكتب اختصاصك كما يُطبع.');
    expect(buttonNamed(document, 'احفظ').disabled).toBe(true);
  });
});

describe('the signature', () => {
  it('comes out cleaned, can be used as it is, and then a document may start with it', async () => {
    const bench = await open();
    expect(off(choice('توقيع وختم بالصورة'))).toBe(true);
    await pickPicture('صورة التوقيع', pngFile('sign.png'));
    await until(() => shown().includes('نظّفنا الصورة'), 'the cleaned picture');
    const [upload] = [...bench.files.uploads.values()];
    expect(upload?.body.purpose).toBe('signature');
    await press('استعمل الصورة كما هي: صورة التوقيع');
    expect(shown()).toContain('تُطبع بخلفيتها كما هي.');
    await click(choice('توقيع وختم بالصورة'));
    await flush(350);
    expect(sampleHtml()).toContain(PNG_URL);
    await press('استعمل الصورة المنظّفة: صورة التوقيع');
    await flush(350);
    expect(sampleHtml()).toContain(CLEANED_URL);
    await press('احفظ');
    const [fileId] = [...bench.files.uploads.keys()];
    expect(saves(bench)[0]).toMatchObject({
      defaultSigning: 'image',
      signature: { fileId, clean: true },
    });
    expect(saves(bench)[0]).not.toHaveProperty('stamp');
  });

  it('says that a faint one may not show, and takes it anyway', async () => {
    UploadedFile.shape.previews.parse({
      original: PNG_URL,
      cleaned: CLEANED_URL,
      contrast: 'faint',
    });
    await open(profileBench(printProfile(), { contrast: 'faint' }));
    await pickPicture('صورة التوقيع', pngFile('sign.png'));
    await until(() => shown().includes('التوقيع باهت'), 'the warning');
    expect(buttonNamed(document, 'احفظ').disabled).toBe(false);
  });

  it('is removed at once after asking, and the hand signs again', async () => {
    const bench = await open(profileBench(SIGNED));
    expect(sampleHtml()).toContain('data:image/png;base64,');
    await press('أزلها: صورة التوقيع');
    expect(dialog().textContent).toContain('توقيع وختم باليد');
    await press('أزل التوقيع', dialog());
    await until(noDialog, 'the dialog closes');
    await flush(350);
    expect(bench.api.requested).toContain(`${signingApi('signature')}?expectVersion=2`);
    expect(shown()).toContain('أُزيل توقيعك الآن');
    expect(sampleHtml()).not.toContain('data:image/png;base64,');
    expect(off(choice('توقيع وختم بالصورة'))).toBe(true);
  });

  it('stays, and says so, when no answer came', async () => {
    const bench = profileBench(SIGNED);
    const { [signingApi('signature')]: answer } = bench.api.answers;
    bench.api.answers[signingApi('signature')] = (body, url) => {
      if (url.searchParams.has('expectVersion')) return errorAnswer(503, 'unavailable');
      if (!answer) throw new Error('no answer');
      return answer(body, url);
    };
    await open(bench);
    await press('أزلها: صورة التوقيع');
    await press('أزل التوقيع', dialog());
    expect(dialog().textContent).toContain('لم تُزل الصورة.');
    await press('رجوع', dialog());
    expect(hasButton(document, 'أزلها: صورة التوقيع')).toBe(true);
  });
});

describe('saved on another device meanwhile', () => {
  it('reads it again, keeps what was typed, and saves over it', async () => {
    const bench = await open();
    await typeIn('الاختصاص المطبوع', 'طب الأطفال');
    bench.profile = printProfile({ version: 5, licence: '9001' });
    await press('احفظ');
    expect(shown()).toContain('تغيّرت طباعتك من جهاز آخر');
    expect(field(document.body, 'الاختصاص المطبوع').value).toBe('طب الأطفال');
    expect(field(document.body, 'رقم الترخيص (اختياري)').value).toBe('9001');
    await press('احفظ');
    expect(saves(bench).at(-1)).toMatchObject({ expectVersion: 5, licence: '9001' });
  });
});

describe('whose it is', () => {
  it('an owner who sees no patients has neither the page nor the card, and nothing is asked', async () => {
    const bench = profileBench(SIGNED, { doctor: false });
    await open(bench);
    expect(shown()).toContain('طباعتي للأطباء');
    await closePage();
    await openPage(bench.api, '/account');
    expect(shown()).not.toContain('افتح طباعتي');
    expect(bench.api.calls.some((c) => c.includes('print-profile'))).toBe(false);
  });

  it('a doctor opens it from «حسابي», and offline changes nothing', async () => {
    const bench = profileBench();
    await openPage(bench.api, '/account');
    expect(shown()).toContain('افتح طباعتي');
    await closePage();
    await open(bench);
    act(() => {
      onlineManager.setOnline(false);
    });
    await flush(30);
    expect(shown()).toContain('التعديل والرفع يحتاجان اتصالًا.');
    expect(field(document.body, 'الاختصاص المطبوع').disabled).toBe(true);
  });

  it('a failed read can be tried again', async () => {
    const bench = profileBench();
    bench.api.answers[PROFILE_API] = () => errorAnswer(503, 'unavailable');
    await open(bench);
    expect(shown()).toContain('تعذّر فتح طباعتي');
    bench.api.answers[PROFILE_API] = () => json(200, printProfile());
    await press('إعادة المحاولة');
    expect(field(document.body, 'الاختصاص المطبوع').value).toBe('طب الأسرة');
  });
});
