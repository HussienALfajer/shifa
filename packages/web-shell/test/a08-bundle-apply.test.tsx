// Slice A-08-07: «باقة» in a visit and in its prescription (`A08ApplyBundle`; spec A-08 criteria 17, 18,
// 46): what is ticked is sent, a drug that meets an allergy only when ticked itself, everything or
// nothing, what changed meanwhile read again, and the way back.
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
  toasts,
} from './a05d-support.ts';
import { until } from './a06o-support.ts';
import { callsTo, signedVisit, VISIT_API, VISIT_ID, VISIT_PAGE } from './a07-visit-support.ts';
import {
  AMOXICILLIN,
  line,
  MATCH,
  PARACETAMOL,
  prescription,
  RX_ID,
  RX_PAGE,
  rxServer,
  rxVisit,
} from './a08-prescription-support.ts';
import {
  APPLIED_ID,
  APPLY_API,
  BUNDLES_API,
  bundle,
  bundlesApi,
  PART,
  PREVIEW_API,
  plan,
  preview,
  withBundle,
} from './a08-templates-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

afterEach(closePage);

const step = () => one('[data-testid="bundle-dialog"]').dataset['step'];
const applied = () => one('[data-testid="bundle-applied"]').textContent;
const press = async (name: string, root: ParentNode = document) => {
  await click(buttonNamed(root, name));
  await flush(80);
};
const tick = async (word: string) => {
  const label = must(
    [...dialog().querySelectorAll<HTMLElement>('label')].find((l) => l.textContent.includes(word)),
    `tick ${word}`,
  );
  await click(must(label.querySelector('[role="checkbox"]') ?? label));
  await flush(30);
};
const pick = async (name = bundle().name) => {
  await press('باقة');
  await until(() => hasButton(dialog(), `اختر «${name}»`), 'the bundles');
  await press(`اختر «${name}»`, dialog());
};
const open = async (api: FakeApi = bundlesApi()) => {
  await openPage(api, VISIT_PAGE);
  await until(() => hasButton(document, 'باقة'), 'the visit');
  return api;
};
const sent = (api: FakeApi) =>
  bodiesOf(api, `/clinical/visits/${VISIT_ID}/bundles`) as {
    commandId: string;
    expectVersion: number;
    parts: string[];
  }[];
/** Applying answers, and the visit is as it is after it. */
const takes = (api: FakeApi, extra: Parameters<typeof withBundle>[0] = {}) => {
  api.answers[APPLY_API] = () => {
    api.answers[VISIT_API] = () => json(200, withBundle(extra));
    return json(200, plan());
  };
};

describe('in the visit', () => {
  it('adds all but the drug that meets an allergy, and says so', async () => {
    const api = await open();
    takes(api);
    await pick();
    expect(step()).toBe('ready');
    expect(one('[data-testid="bundle-allergy"]').textContent).toContain('بنسلين');
    await press('أضف ما عدا دواء الحساسية', dialog());
    expect(sent(api)).toEqual([
      expect.objectContaining({
        bundleId: bundle().id,
        bundleVersion: 2,
        expectVersion: 3,
        parts: [PART.diagnosis, PART.paracetamol, 'advice', 'follow_up'],
      }),
    ]);
    expect(noDialog()).toBe(true);
    expect(applied()).toContain('أُضيفت باقة «التهاب بلعوم بسيط»');
    expect(applied()).toContain('لدى المريضة حساسية مسجّلة: بنسلين (شديدة)');
    expect(document.querySelector(`a[href$="/prescriptions/${RX_ID}"]`)).not.toBeNull();
  });

  it('adds it over the allergy when it is ticked itself, its reason still owed', async () => {
    const api = await open();
    api.answers[APPLY_API] = () => {
      api.answers[VISIT_API] = () => json(200, withBundle());
      const lines = [line(1, PARACETAMOL), { ...line(2, AMOXICILLIN), safety: MATCH }];
      return json(200, plan({ prescription: prescription(lines) }));
    };
    await pick();
    await tick('مع ذلك');
    await tick('نصائح في قسم الخطة');
    await press('أضف 3 أجزاء', dialog());
    expect(sent(api)[0]?.parts).toEqual([
      PART.diagnosis,
      PART.paracetamol,
      PART.amoxicillin,
      'follow_up',
    ]);
    expect(applied()).toContain('ينتظر سبب المتابعة في الوصفة');
  });

  it('strikes out what the visit has already', async () => {
    const api = bundlesApi();
    const shown = preview();
    api.answers[PREVIEW_API] = () =>
      json(
        200,
        preview({
          diagnoses: shown.diagnoses.map((d) => ({ ...d, already: true })),
          advice: { text: 'راحة.', already: true, fits: true },
        }),
      );
    await open(api);
    await pick();
    expect(dialog().textContent).toContain('موجود في الزيارة');
    expect(dialog().textContent).toContain('موجودة في الخطة');
    expect(hasButton(dialog(), 'أضف جزأين')).toBe(true);
  });

  it('changed on another device: read again, nothing added, a new command', async () => {
    const api = await open();
    api.answers[APPLY_API] = () =>
      errorAnswer(409, 'stale', {
        stale: { updatedAt: '2026-12-01T08:52:00.000Z', updatedByName: null },
      });
    await pick();
    api.answers[PREVIEW_API] = () => json(200, preview({ visitVersion: 5 }));
    await press('أضف ما عدا دواء الحساسية', dialog());
    expect(one('[data-testid="bundle-problem"]').textContent).toContain('لم يُضف شيء بعد');
    takes(api);
    await press('أضف ما عدا دواء الحساسية', dialog());
    expect(sent(api).map((s) => s.expectVersion)).toEqual([3, 5]);
    expect(sent(api)[0]?.commandId).not.toBe(sent(api)[1]?.commandId);
    expect(noDialog()).toBe(true);
  });

  it('an answer that is lost: the same command again', async () => {
    const api = await open();
    api.answers[APPLY_API] = () => Promise.reject(new Error('cut'));
    await pick();
    await press('أضف ما عدا دواء الحساسية', dialog());
    expect(one('[data-testid="bundle-problem"]').textContent).toContain('لا يُضاف شيء مرتين');
    takes(api);
    await press('أضف ما عدا دواء الحساسية', dialog());
    expect(new Set(sent(api).map((s) => s.commandId)).size).toBe(1);
    expect(applied()).toContain('أُضيف:');
  });

  it('says what it met: a bundle gone, a visit signed, no room', async () => {
    const api = await open();
    await pick();
    for (const [answer, words] of [
      [() => errorAnswer(409, 'diagnosis_limit'), 'بلغت الزيارة حد التشخيصات'],
      [
        () =>
          errorAnswer(400, 'validation_failed', {
            details: [{ path: 'parts', code: 'custom', reason: 'section_too_long' }],
          }),
        'لا يتسع قسم الخطة',
      ],
      [() => errorAnswer(403, 'forbidden'), 'والزيارة كما كانت'],
    ] as const) {
      api.answers[APPLY_API] = answer;
      await press('أضف ما عدا دواء الحساسية', dialog());
      expect(one('[data-testid="bundle-problem"]').textContent).toContain(words);
    }
    api.answers[APPLY_API] = () => errorAnswer(409, 'visit_signed');
    await press('أضف ما عدا دواء الحساسية', dialog());
    expect(step()).toBe('signed');
    await press('إغلاق', dialog());
    api.answers[PREVIEW_API] = () => errorAnswer(404, 'not_found');
    await pick();
    expect(dialog().textContent).toContain('لم تعد هذه الباقة متاحة');
  });

  it('takes it all back, or says that something of it was changed', async () => {
    const api = await open(bundlesApi(withBundle()));
    expect(applied()).toContain('تستطيع التراجع عنها كلها');
    const path = `${APPLY_API}/${APPLIED_ID}`;
    api.answers[path] = () => {
      api.answers[VISIT_API] = () => json(200, rxVisit());
      return json(200, plan({ prescription: null, followUp: null }));
    };
    await press(`تراجع عن باقة «${bundle().name}»`);
    expect(toasts()).toContain('أُزيل ما أضافته باقة');
    expect(document.querySelector('[data-testid="bundle-applied"]')).toBeNull();
    await closePage();

    const again = await open(bundlesApi(withBundle()));
    again.answers[path] = () => errorAnswer(409, 'changed_since');
    await press(`تراجع عن باقة «${bundle().name}»`);
    expect(one('[data-testid="bundle-undo-refused"]').textContent).toContain('احذف ما لا تريده');
  });

  it('keeps the visit’s plan as a bundle by its name alone', async () => {
    const api = await open();
    await press('باقة');
    await until(() => hasButton(dialog(), 'احفظ خطة هذه الزيارة'), 'the bundles');
    await press('احفظ خطة هذه الزيارة', dialog());
    await press('احفظ', dialog());
    expect(dialog().textContent).toContain('اكتب اسمًا قبل الحفظ.');
    await type(field(dialog(), 'الاسم'), 'التهاب حلق');
    // Before the others read it: free text may name the patient.
    await tick('شاركها');
    expect(one('[data-testid="share-warning"]').textContent).toContain('لا تذكر اسم المريض');
    await tick('شاركها');
    const list = must(api.answers[BUNDLES_API]);
    api.answers[BUNDLES_API] = (body, url) =>
      body === undefined
        ? list(body, url)
        : errorAnswer(400, 'validation_failed', {
            details: [{ path: 'fromVisitId', code: 'custom', reason: 'empty_bundle' }],
          });
    await press('احفظ', dialog());
    expect(dialog().textContent).toContain('ليس في الزيارة ما يُحفظ باقةً');
    api.answers[BUNDLES_API] = list;
    await press('احفظ', dialog());
    expect(bodiesOf(api, '/clinical/bundles').at(-1)).toEqual({
      commandId: expect.any(String) as string,
      name: 'التهاب حلق',
      shared: false,
      fromVisitId: VISIT_ID,
    });
    expect(toasts()).toContain('حُفظت باقة «التهاب حلق»');
  });

  it('is not offered on a signed visit', async () => {
    const api = bundlesApi(signedVisit());
    await openPage(api, VISIT_PAGE);
    await flush(80);
    expect(hasButton(document, 'باقة')).toBe(false);
    expect(callsTo(api, `GET ${BUNDLES_API}`)).toBe(0);
  });
});

describe('in the prescription', () => {
  it('adds from its own bar, and offers no way to where one is', async () => {
    // The draft's page has an allergy recorded since the visit was read.
    const [first] = rxVisit().alerts;
    const alerts = [{ ...must(first), label: 'أسبرين' }];
    const server = rxServer(undefined, { alerts });
    const { api } = server;
    const routes = bundlesApi().answers;
    for (const path of [BUNDLES_API, PREVIEW_API]) api.answers[path] = must(routes[path]);
    takes(api);
    await openPage(api, RX_PAGE);
    await until(() => hasButton(document, 'باقة'), 'the prescription');
    await pick();
    expect(one('[aria-label="تنبيهات المريض"]', dialog()).textContent).toContain('أسبرين');
    await press('أضف ما عدا دواء الحساسية', dialog());
    expect(sent(api)).toHaveLength(1);
    expect(applied()).toContain('أُضيفت باقة');
    expect(applied()).not.toContain('افتح الوصفة');
  });
});
