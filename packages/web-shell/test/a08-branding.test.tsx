// Slice A-08-08, «هوية العيادة والطباعة» (drawing `A08Branding`; spec A-08 criteria 28, 29, 32, 51, 52;
// gaps 12, 13, 15; improvements 14, 15): a sample that follows what is typed, the logo and why one is
// refused, paper printed beforehand, a branch's own words, a save and one saved meanwhile, and who
// may do what.
import { PRINT_RULES, PrintSettings, SavePrintSettingsRequest } from '@shifa/contracts';
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
import { until } from './a07-files-page.tsx';
import { fileOf } from './a07-files-support.ts';
import { printer } from './a08-documents-support.ts';
import {
  BRANDING_API,
  BRANDING_PAGE,
  type BrandingBench,
  brandingBench,
  LOGO_API,
  PNG_URL,
  pickPicture,
  pngFile,
  printSettings,
  SECOND_BRANCH,
  sampleHtml,
  typeNumber,
} from './a08-printing-support.ts';
import { click, field, flush, type as typeInto } from './render.tsx';
import { errorAnswer } from './support.ts';

let paperTray: ReturnType<typeof printer>;
beforeEach(() => {
  paperTray = printer();
});
afterEach(async () => {
  await closePage();
  paperTray.restore();
  onlineManager.setOnline(true);
});

const open = async (bench: BrandingBench = brandingBench()) => {
  await openPage(bench.api, BRANDING_PAGE);
  await flush(300);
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
const bar = () => document.querySelector('[data-testid="save-bar"]');
const saves = (bench: BrandingBench) =>
  bodiesOf(bench.api, '/clinic/print-settings').map((b) => SavePrintSettingsRequest.parse(b));
const segment = async (label: string) => {
  const found = [...document.querySelectorAll<HTMLElement>('[role="radio"]')].find(
    (r) => (r.closest('label') ?? r).textContent.trim() === label,
  );
  if (!found) throw new Error(`no choice ${label}`);
  await click(found);
  await flush(350);
};

describe('the sample and a save', () => {
  it('starts from the clinic as it is, prints it without a logo, and follows what is typed', async () => {
    PrintSettings.parse(printSettings());
    const bench = await open();
    expect(shown()).toContain('تستطيع الطباعة من الآن');
    expect(sampleHtml()).toContain('عيادة تجريبية');
    expect(bar()).toBeNull();
    await typeIn('السطر الثاني', 'طب الأسرة والأطفال');
    expect(sampleHtml()).toContain('طب الأسرة والأطفال');
    expect(bar()).not.toBeNull();
    // A test print is what is on the screen, and says that it is not saved.
    await press('طباعة تجريبية');
    await flush(100);
    expect(paperTray.papers).toHaveLength(1);
    expect(paperTray.papers[0]).toContain('طب الأسرة والأطفال');
    expect(shown()).toContain('قبل الحفظ');
    await press('احفظ');
    expect(saves(bench)).toMatchObject([
      { expectVersion: 3, branding: { secondLine: 'طب الأسرة والأطفال', logo: null } },
    ]);
    expect(shown()).toContain('كل ما يصدر من الآن يُطبع بهذا الشكل.');
    expect(bar()).toBeNull();
  });

  it('takes back what was typed, and asks before leaving with it', async () => {
    const bench = await open();
    await typeIn('السطر الثاني', 'تجربة');
    await press('تجاهل');
    expect(field(document.body, 'السطر الثاني').value).toBe('');
    expect(bar()).toBeNull();
    await typeIn('السطر الثاني', 'تجربة');
    await act(async () => {
      void routerOf().navigate({ to: '/settings' });
      await Promise.resolve();
    });
    await flush(60);
    expect(dialog().textContent).toContain('إن غادرت الآن تضيع.');
    expect(saves(bench)).toHaveLength(0);
  });

  it('does not save without a printed name', async () => {
    await open();
    await typeIn('اسم العيادة المطبوع', '  ');
    expect(shown()).toContain('اكتب اسم العيادة كما يُطبع.');
    expect(buttonNamed(document, 'احفظ').disabled).toBe(true);
  });

  it('keeps what was typed when no answer came', async () => {
    const bench = await open();
    const { [BRANDING_API]: answer } = bench.api.answers;
    await typeIn('السطر الثاني', 'تجربة');
    bench.api.answers[BRANDING_API] = () => errorAnswer(503, 'unavailable');
    await press('احفظ');
    expect(shown()).toContain('لم يصل الرد من الخادم. تغييراتك باقية هنا');
    expect(field(document.body, 'السطر الثاني').value).toBe('تجربة');
    if (answer) bench.api.answers[BRANDING_API] = answer;
    await press('احفظ');
    expect(shown()).toContain('حُفظت');
  });
});

describe('the logo', () => {
  it('sends a picture at once, shows it on the sample, and saves it with the page', async () => {
    const bench = await open();
    await pickPicture('الشعار', pngFile());
    await until(() => hasButton(document, 'بدّله: الشعار'), 'the logo is there');
    await flush(350);
    expect(bench.files.calls[0]).toBe('POST /files/uploads');
    const [upload] = [...bench.files.uploads.values()];
    expect(upload?.body).toMatchObject({ purpose: 'logo', declaredMime: 'image/png' });
    // The name a person gave the file stays on the device.
    expect(upload?.body).not.toHaveProperty('fileName');
    expect(sampleHtml()).toContain(PNG_URL);
    await press('احفظ');
    const [fileId] = [...bench.files.uploads.keys()];
    expect(saves(bench)[0]?.branding.logo).toEqual({ fileId });
  });

  it('says why a file is refused before a byte is sent, and keeps the logo there was', async () => {
    const settings = printSettings();
    settings.branding.logo = { fileId: SECOND_BRANCH, width: 400, height: 200 };
    const bench = await open(brandingBench('owner', settings));
    await pickPicture('الشعار', new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' }));
    expect(shown()).toContain('الملف SVG، ولا نقبله.');
    await pickPicture('الشعار', fileOf('photo.jpg', 'image/jpeg', 6 * 1024 * 1024));
    expect(shown()).toContain('الصورة 6 م.ب، والحد');
    await pickPicture('الشعار', fileOf('phone.heic', 'heic'));
    expect(shown()).toContain('احفظه JPEG');
    expect(bench.files.calls).toEqual([]);
    expect(sampleHtml()).toContain('data:image/png;base64,');
    expect(bar()).toBeNull();
    await press('أزله: الشعار');
    await flush(350);
    expect(sampleHtml()).not.toContain('data:image/png;base64,');
    await press('احفظ');
    expect(saves(bench)[0]?.branding.logo).toBeNull();
  });

  it('one that is saved and cannot be read is not taken for none', async () => {
    const settings = printSettings();
    settings.branding.logo = { fileId: SECOND_BRANCH, width: 400, height: 200 };
    const bench = brandingBench('owner', settings);
    bench.api.answers[LOGO_API] = () => errorAnswer(503, 'unavailable');
    await open(bench);
    expect(shown()).toContain('تعذّر عرض الصورة المحفوظة.');
    expect(shown()).not.toContain('تستطيع الطباعة من الآن');
  });
});

describe('the address and the phone', () => {
  it('say so when they are to be printed and the branch has none', async () => {
    await open();
    expect(shown()).toContain('لا عنوان محفوظ لهذا الفرع');
    expect(shown()).toContain('لا هاتف محفوظ لهذا الفرع');
    await click(one('[role="checkbox"]'));
    await flush(60);
    expect(shown()).not.toContain('لا عنوان محفوظ لهذا الفرع');
  });
});

describe('the papers', () => {
  it('leaves room on paper printed beforehand, within limits, with a measuring sheet', async () => {
    const bench = await open();
    await press('ورقة الوصفة');
    await segment('ورقي مطبوع مسبقًا');
    const top = () => field(document.body, 'اترك أعلى الورقة');
    await typeNumber(top(), '500');
    expect(Number(top().value)).toBe(PRINT_RULES.topMax);
    await typeNumber(top(), '');
    expect(shown()).toMatch(/من \d+ إلى \d+ مم\./);
    expect(buttonNamed(document, 'احفظ').disabled).toBe(true);
    await typeNumber(top(), '45');
    await press('ورقة قياس');
    await flush(350);
    await press('اطبع ورقة القياس');
    await flush(100);
    expect(paperTray.papers).toHaveLength(1);
    await press('احفظ');
    expect(saves(bench)[0]?.layouts).toMatchObject({
      prescription: { header: 'preprinted', topMm: 45 },
      report: { header: 'system', paper: 'a4' },
    });
  });

  it('names the spaces it leaves on the screen, and prints them empty', async () => {
    await open();
    await press('ورقة الوصفة');
    await segment('ورقي مطبوع مسبقًا');
    expect(sampleHtml()).toContain('مساحة ترويسة ورق العيادة المطبوع · 35 مم');
    await press('طباعة تجريبية');
    await flush(100);
    expect(paperTray.papers).toHaveLength(1);
    expect(paperTray.papers[0]).not.toContain('مساحة ترويسة');
  });

  it('a number left wrong stops the save only while it counts, and is named from elsewhere', async () => {
    const bench = await open();
    await press('ورقة الوصفة');
    await segment('ورقي مطبوع مسبقًا');
    await typeNumber(field(document.body, 'اترك أعلى الورقة'), '');
    await press('الشعار والنصوص');
    expect(bar()?.textContent).toContain('صحّح ما في «ورقة الوصفة» أولًا');
    expect(buttonNamed(document, 'احفظ').disabled).toBe(true);
    await press('ورقة الوصفة');
    await segment('تُطبع من النظام');
    expect(buttonNamed(document, 'احفظ').disabled).toBe(false);
    await press('احفظ');
    expect(saves(bench)[0]?.layouts.prescription).toMatchObject({ header: 'system', topMm: 35 });
  });

  it('the sample is of the paper being set', async () => {
    await open();
    await press('ورقة الوصفة');
    await flush(350);
    expect(sampleHtml()).toContain('Paracetamol');
    await press('أوراق التقارير');
    await flush(350);
    expect(sampleHtml()).toContain('أول يوم بعد الإجازة');
    expect(sampleHtml()).not.toContain('Paracetamol');
  });

  it('a branch prints its own words, and the clinic’s where it has none', async () => {
    const bench = await open();
    await press('الفروع');
    expect(field(document.body, 'نص أسفل الورقة').placeholder).toBe('الدوام من السبت إلى الخميس');
    await press('فرع الجميلية');
    await typeIn('نص أسفل الورقة', 'مغلق يوم الثلاثاء');
    expect(sampleHtml()).toContain('مغلق يوم الثلاثاء');
    await press('احفظ');
    expect(saves(bench)[0]?.branches).toContainEqual({
      id: SECOND_BRANCH,
      secondLine: null,
      footer: 'مغلق يوم الثلاثاء',
    });
  });
});

describe('saved by someone else meanwhile', () => {
  async function meanwhile(theirs: Partial<PrintSettings['branding']>, changedFields: string[]) {
    const bench = await open();
    await typeIn('السطر الثاني', 'ما كتبته أنا');
    const now = printSettings({ version: 4 });
    now.branding = { ...now.branding, ...theirs };
    const { [BRANDING_API]: answer } = bench.api.answers;
    let first = true;
    bench.api.answers[BRANDING_API] = (body, url) => {
      if (body !== undefined && first) {
        first = false;
        bench.settings = now;
        return errorAnswer(409, 'stale', {
          printSettings: now,
          stale: { updatedAt: '2026-12-24T08:12:00.000Z', updatedByName: 'ديمة تجريبية' },
          changedFields,
        });
      }
      if (!answer) throw new Error('no answer');
      return answer(body, url);
    };
    await press('احفظ');
    return bench;
  }

  it('asks field by field about what both changed', async () => {
    const bench = await meanwhile({ secondLine: 'ما كتبه غيري' }, ['branding.secondLine']);
    const conflict = one('[data-testid="conflict"]');
    expect(conflict.textContent).toContain('ديمة تجريبية');
    expect(conflict.textContent).toContain('ما كتبه غيري');
    expect(conflict.textContent).toContain('ما كتبته أنا');
    expect(buttonNamed(document, 'احفظ').disabled).toBe(true);
    await press('أبقِ تعديلي: السطر الثاني');
    await press('احفظ');
    expect(saves(bench).at(-1)).toMatchObject({
      expectVersion: 4,
      branding: { secondLine: 'ما كتبته أنا' },
    });
  });

  it('takes the other’s value when told so', async () => {
    await meanwhile({ secondLine: 'ما كتبه غيري' }, ['branding.secondLine']);
    await press('خذ تعديله: السطر الثاني');
    expect(field(document.body, 'السطر الثاني').value).toBe('ما كتبه غيري');
    expect(bar()).toBeNull();
  });

  it('asks nothing when the two changed different fields', async () => {
    const bench = await meanwhile({ footer: 'تذييل غيري' }, ['branding.footer']);
    expect(document.querySelector('[data-testid="conflict"]')).toBeNull();
    expect(field(document.body, 'نص أسفل الورقة (اختياري)').value).toBe('تذييل غيري');
    await press('احفظ');
    expect(saves(bench).at(-1)?.branding).toMatchObject({
      secondLine: 'ما كتبته أنا',
      footer: 'تذييل غيري',
    });
  });
});

describe('who and when', () => {
  it('is the owner’s: another member is told, and nothing is read', async () => {
    const bench = await open(brandingBench('reception'));
    expect(shown()).toContain('هوية العيادة للمالك');
    expect(bench.api.calls).not.toContain(`GET ${BRANDING_API}`);
  });

  it('support reads it and changes nothing', async () => {
    await open(brandingBench('support'));
    expect(shown()).toContain('ولا يُحفظ أي تغيير');
    expect(field(document.body, 'السطر الثاني').disabled).toBe(true);
  });

  it('offline it is read and not changed; a failed read can be tried again', async () => {
    const bench = await open();
    act(() => {
      onlineManager.setOnline(false);
    });
    await flush(30);
    expect(shown()).toContain('التعديل والحفظ يحتاجان اتصالًا.');
    expect(field(document.body, 'السطر الثاني').disabled).toBe(true);
    await closePage();
    const { [BRANDING_API]: answer } = bench.api.answers;
    bench.api.answers[BRANDING_API] = () => errorAnswer(503, 'unavailable');
    await open(bench);
    expect(shown()).toContain('تعذّر فتح الإعدادات');
    if (answer) bench.api.answers[BRANDING_API] = answer;
    await press('إعادة المحاولة');
    expect(field(document.body, 'اسم العيادة المطبوع').value).toBe('عيادة تجريبية');
  });
});
