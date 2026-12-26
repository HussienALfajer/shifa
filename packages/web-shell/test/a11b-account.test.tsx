// «حساب المريض» in the chart (slice A-11b-06; `A11bAccount`; spec A-11b criteria 10 to 12, 64 to 66,
// 74): who follows it, an adult's consent asked with nothing ticked, closing the file, ending the
// link, linking after the failed tries, and what a member without the key and support see.
import { afterEach, describe, expect, it } from 'vitest';
import {
  bornYearsAgo,
  chart,
  form,
  HOLDER,
  ID,
  must,
  national,
  open,
  patientsApi,
  REEM,
  SECOND_PHONE,
  textOf,
} from './a03-support.ts';
import { buttonNamed, dialog, noDialog } from './a05d-support.ts';
import {
  ACCOUNT_API,
  account,
  attempt,
  DAUGHTER,
  link,
  linksOf,
  SELF,
} from './a11b-clinic-support.ts';
import { click, flush, type Rendered } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

const API = `/api${ACCOUNT_API}`;
const reception = () => patientsApi('receptionist');
async function openWith(answer: unknown, api = reception(), who = chart()) {
  api.answers[API] = () => json(200, answer);
  api.answers[`/api/patients/${ID(43)}`] = () => json(200, who);
  shown = await open(api, `/patients/${ID(43)}`);
  return api;
}
const card = () => must(document.querySelector<HTMLElement>('[data-testid="app-account"]'));
const warned = (of: Element) => textOf(of).replaceAll('\u00a0', ' ');
const otherPhone = () => must(document.querySelector('[data-testid="other-phone"]'));
const labelled = (words: string) =>
  must(card().querySelector<HTMLButtonElement>(`button[aria-label^="${words}"]`), words);
const send = (name: string) => buttonNamed(dialog(), name);
const tick = async (words: string) => {
  const box = [...dialog().querySelectorAll<HTMLElement>('[role="checkbox"], [role="radio"]')].find(
    (b) => (b.closest('label')?.textContent ?? '').includes(words),
  );
  await click(must(box, words));
};
const ADULT = chart({ sex: 'female' });

describe('who follows the chart', () => {
  it('says the holder, the relation, how it was linked and what it sees', async () => {
    await openWith(linksOf([SELF]));
    const text = textOf(card());
    expect(text).toContain('صاحبة الملف');
    expect(text).toContain('هاتف ينتهي بـ');
    expect(text).toContain('رُبط من التطبيق يوم 12/10/2026');
    expect(text).toContain('يرى الملف الطبي');
    expect(text).not.toContain('سجّل موافقة');
  });

  it('offers the app’s code when nobody follows, once the app is out', async () => {
    await openWith(account({ items: [], appQr: 'https://app.shifa.test/get' }));
    expect(textOf(card())).toContain('لا أحد يتابع');
    expect(card().querySelector('[data-slot="qr-code"]')).not.toBeNull();
  });

  it('draws no code while the app is not out', async () => {
    await openWith(account({ items: [] }));
    expect(card().querySelector('[data-slot="qr-code"]')).toBeNull();
  });

  it('tells a member without the key only that somebody follows', async () => {
    await openWith({ linked: true, count: null, card: null });
    expect(textOf(card())).toContain('يدير الربط الاستقبال');
    expect(card().querySelectorAll('button')).toHaveLength(0);
  });

  it('says nothing to that member when nobody does', async () => {
    await openWith({ linked: false, count: null, card: null });
    expect(document.querySelector('[data-testid="app-account"]')).toBeNull();
  });

  it('tells support how many, and no more', async () => {
    await openWith({ linked: true, count: 2, card: null }, patientsApi('support'));
    expect(textOf(card())).toContain('حسابان مرتبطان');
    expect(textOf(card())).toContain('لا يظهر لدعم شفاء من هو');
  });

  it('says the number the holder proved, and opens the form to change the chart’s', async () => {
    await openWith(account({ items: [SELF], provenPhone: SECOND_PHONE }));
    expect(warned(card())).toContain(national(SECOND_PHONE));
    // It may be somebody else's account: the paper comes before the number.
    expect(textOf(card())).toContain('قبل أن تغيّر الرقم');
    await click(buttonNamed(card(), 'غيّر الرقم في الملف'));
    await flush(60);
    expect(form()).toBeTruthy();
  });

  it('warns of an account on another number, and records no consent for it', async () => {
    const closed = link({
      file: 'closed',
      why: null,
      phoneTail: '781',
      otherPhone: true,
      allowed: ['record_consent', 'end'],
    });
    await openWith(linksOf([closed]), reception(), ADULT);
    expect(warned(card())).toContain('رقم هذا الحساب ينتهي بـ');
    const steps = [...otherPhone().querySelectorAll('ol > li')].map(textOf);
    expect(steps).toHaveLength(3);
    expect(steps[0]).toContain('اطلب هوية صاحبة الملف');
    expect(steps[1]).toContain('«تعديل» أعلى الصفحة');
    expect(steps[2]).toContain('ثم سجّل الموافقة');
    expect(textOf(card())).not.toContain('غيّر الرقم في الملف');
    // The steps come first, not this button.
    expect(labelled('سجّل موافقة').className).not.toContain('button-primary');
    await click(labelled('سجّل موافقة'));
    expect(warned(dialog())).toContain('صحّح رقم الملف');
    expect(dialog().querySelectorAll('[role="checkbox"]')).toHaveLength(0);
    expect(send('سجّل الموافقة').disabled).toBe(true);
  });

  it('warns a parent’s account in a parent’s words', async () => {
    const parent = link({
      relation: 'child',
      file: 'closed',
      why: null,
      phoneTail: '781',
      otherPhone: true,
      allowed: ['record_consent', 'end'],
    });
    await openWith(linksOf([parent]));
    expect(textOf(otherPhone())).toContain('لغير أحد الوالدين');
    expect(textOf(otherPhone())).toContain('اسأله عن صلته بالمريض');
    expect(textOf(otherPhone())).not.toContain('صاحب الملف');
  });

  it('warns while the file is open too, and says to stop it', async () => {
    const open = link({
      phoneTail: '781',
      otherPhone: true,
      phoneChangedAt: '2026-12-20T09:00:00.000Z',
      allowed: ['stop_file', 'end'],
    });
    await openWith(linksOf([open]), reception(), ADULT);
    expect(textOf(otherPhone())).toContain('يرى هذا الحساب الملف الطبي الآن');
    expect(textOf(otherPhone())).toContain('فأوقف رؤية الملف');
    expect(textOf(card())).toContain('رقمه غير رقم الملف');
  });

  it('marks a phone changed after the link, a merge and a child of age', async () => {
    await openWith(
      account({
        items: [link({ phoneChangedAt: '2026-12-20T09:00:00.000Z' })],
        mergedFrom: 10412,
        turned18On: '2026-12-21',
      }),
    );
    const text = textOf(card());
    expect(text).toContain('تغيّر الهاتف بعد الربط');
    expect(text).toContain('10412');
    expect(text).toContain('بلغت');
    expect(text).toContain('21/12/2026');
  });

  it('says a failed read, and reads again', async () => {
    const api = reception();
    api.answers[API] = () => errorAnswer(500, 'internal');
    shown = await open(api, `/patients/${ID(43)}`);
    expect(textOf(card())).toContain('تعذّر تحميل');
    api.answers[API] = () => json(200, linksOf([SELF]));
    await click(buttonNamed(card(), 'أعد المحاولة'));
    await flush(40);
    expect(textOf(card())).toContain('صاحبة الملف');
  });
});

describe('an adult’s consent at reception', () => {
  it('ticks nothing, reads the words out, and opens the file when both are ticked', async () => {
    const api = await openWith(linksOf([DAUGHTER]), reception(), ADULT);
    expect(textOf(card())).toContain('بالغة');
    const opened = link({ ...DAUGHTER, file: 'open', allowed: ['stop_file', 'end'] });
    api.answers[`${API}/${DAUGHTER.id}/consent`] = () =>
      json(
        200,
        linksOf([
          {
            ...opened,
            consent: { at: '2026-12-23T09:00:00.000Z', way: 'in_person', byName: 'سمر قدور' },
          },
        ]),
      );
    await click(labelled(`سجّل موافقة ${REEM.given}`));
    const boxes = [...dialog().querySelectorAll('[role="checkbox"]')];
    expect(boxes.map((b) => b.getAttribute('aria-checked'))).toEqual(['false', 'false']);
    expect(textOf(dialog())).toContain('الوصفات والتقارير والإجازات والإحالات');
    expect(send('سجّل الموافقة').disabled).toBe(true);
    await tick('حاضرة أمامي');
    expect(send('سجّل الموافقة').disabled).toBe(true);
    await tick('سألتها وحدها');
    await click(send('سجّل الموافقة'));
    await flush(40);
    expect(api.bodies[`${API}/${DAUGHTER.id}/consent`]?.[0]).toMatchObject({
      present: true,
      agreed: true,
      expectVersion: DAUGHTER.version,
    });
    expect(noDialog()).toBe(true);
    expect(textOf(card())).toContain('سُجّلت موافقة');
    expect(textOf(card())).toContain('سجّلها سمر قدور');
    expect(textOf(card())).toContain('يرى الملف الطبي');
  });

  it('keeps the question open after a lost answer and sends the same command again', async () => {
    const api = await openWith(linksOf([DAUGHTER]), reception(), ADULT);
    const path = `${API}/${DAUGHTER.id}/consent`;
    api.answers[path] = () => errorAnswer(503, 'internal');
    await click(labelled('سجّل موافقة'));
    await tick('حاضرة أمامي');
    await tick('سألتها وحدها');
    await click(send('سجّل الموافقة'));
    await flush(40);
    expect(textOf(dialog())).toContain('لم يصل الرد');
    api.answers[path] = () => json(200, linksOf([link({ ...DAUGHTER, file: 'open' })]));
    await click(send('سجّل الموافقة'));
    await flush(40);
    const ids = (api.bodies[path] ?? []).map((b) => (b as { commandId: string }).commandId);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
  });

  it('closes the file alone, and says that the appointments stay', async () => {
    const seen = link({ ...DAUGHTER, file: 'open', allowed: ['stop_file', 'end'] });
    const api = await openWith(linksOf([seen]), reception(), ADULT);
    api.answers[`${API}/${seen.id}/stop-file`] = () => json(200, linksOf([DAUGHTER]));
    await click(labelled('أوقف رؤية الملف'));
    expect(textOf(dialog())).toContain('ولا يُذكر من أغلقه');
    await click(send('أغلق الملف'));
    await flush(40);
    expect(textOf(card())).toContain('أُغلق الملف الطبي عن');
    expect(textOf(card())).toContain('المواعيد فقط');
  });

  it('shows what stands when a colleague was first', async () => {
    const api = await openWith(linksOf([DAUGHTER]), reception(), ADULT);
    api.answers[`${API}/${DAUGHTER.id}/end`] = () => {
      api.answers[API] = () => json(200, account({ items: [] }));
      return errorAnswer(409, 'stale');
    };
    await click(labelled('أنهِ الربط'));
    expect(send('أنهِ الربط').disabled).toBe(true);
    await tick('رُبط بالخطأ');
    await click(send('أنهِ الربط'));
    await flush(60);
    expect(api.bodies[`${API}/${DAUGHTER.id}/end`]?.[0]).toMatchObject({ reason: 'by_mistake' });
    expect(textOf(card())).toContain('تغيّر هذا للتو');
    expect(textOf(card())).toContain('لا أحد يتابع');
  });
});

describe('after the failed tries', () => {
  const child = chart({ birthDate: bornYearsAgo(9) });

  it('gives three ways on, and links once the identity was seen', async () => {
    const api = await openWith(account({ items: [], attempt }), reception(), child);
    const text = textOf(card());
    expect(text).toContain('وهو نفسه هاتف الملف');
    expect(text).toContain('لم تتطابق سنة الميلاد');
    expect(text).not.toContain(HOLDER.display);
    api.answers[API] = () => json(200, linksOf([link({ relation: 'child' })]));
    await click(buttonNamed(card(), 'من العائلة: تحقق واربط'));
    // Nobody asks whether a child is married or has children.
    expect(textOf(dialog())).not.toContain('ابن أو ابنة');
    await tick('أحد الوالدين');
    expect(send('اربط الملف').disabled).toBe(true);
    await tick('رأيت هوية');
    await click(send('اربط الملف'));
    await flush(40);
    expect(api.bodies[API]?.[0]).toMatchObject({
      attemptId: attempt.id,
      relation: 'child',
      idSeen: true,
    });
    expect(textOf(card())).toContain('رُبط ملف');
    expect(textOf(card())).toContain('يرى الملف الطبي');
  });

  it('opens the chart’s form to correct the year or the phone', async () => {
    await openWith(account({ items: [], attempt }), reception(), child);
    await click(buttonNamed(card(), 'سنة الميلاد عندنا خطأ: صحّحها'));
    await flush(60);
    expect(form()).toBeTruthy();
  });

  it('says that the attempt is gone when it was settled meanwhile', async () => {
    const api = await openWith(account({ items: [], attempt }), reception(), child);
    await click(buttonNamed(card(), 'من العائلة: تحقق واربط'));
    await tick('أخ أو أخت');
    await tick('رأيت هوية');
    let asked = false;
    api.answers[API] = (body) => {
      if (body !== undefined && !asked) {
        asked = true;
        return errorAnswer(409, 'attempt_gone');
      }
      return json(200, account({ items: [] }));
    };
    await click(send('اربط الملف'));
    await flush(60);
    expect(textOf(card())).toContain('لم تعد هذه المحاولة قائمة');
  });
});
