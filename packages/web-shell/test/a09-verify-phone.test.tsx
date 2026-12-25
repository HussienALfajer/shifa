// Slice A-09-06: «توثيق رقم المريض», as the owner approved `A09VerifyPhone` on 2026-12-24 (spec A-09
// criteria 28, 44): the code in the body only, the charts on the phone, the member's word that its
// holder is there, a code that is wrong, over or used, a phone without a chart, and who may.
import { afterEach, describe, expect, it } from 'vitest';
import { person } from './a03-support.ts';
import { bodiesOf, buttonNamed, closePage, one, openPage, routerOf } from './a05d-support.ts';
import {
  APP_CODE,
  type Claim,
  claim,
  receptionApi,
  WHO,
  WHO_PHONE,
} from './a09-reception-support.ts';
import { ago, ID, traces } from './a09-support.ts';
import { click, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

const FIND = '/api/patients/phone-claims/find';
const CONFIRM = `/api/patients/phone-claims/${ID(95)}/confirm`;
const KEYS = ['patients.view', 'patients.manage', 'patients.phone.verify'];

afterEach(closePage);

const main = () => one('main');
async function press(name: string) {
  await click(buttonNamed(main(), name));
  await flush(80);
}
async function openCode(api: FakeApi = receptionApi('reception', KEYS)) {
  await openPage(api, '/patients/verify-phone');
  return api;
}
async function check(api: FakeApi, answer: () => Response) {
  api.answers[FIND] = answer;
  await type(one('input', main()) as HTMLInputElement, APP_CODE);
  await press('تحقق');
}
const found =
  (extra: Partial<Claim> = {}) =>
  () =>
    json(200, claim(extra));

describe('proving a patient’s phone at reception (A09VerifyPhone)', () => {
  it('confirms only once the member says that the holder is there', async () => {
    const api = await openCode();
    expect(buttonNamed(main(), 'تحقق').disabled).toBe(true);
    await check(api, found());
    expect(bodiesOf(api, '/patients/phone-claims/find')).toEqual([{ code: APP_CODE }]);
    expect(main().textContent).toContain(WHO.display);
    expect(main().textContent).toContain('على هذا الرقم ملف واحد');
    expect(buttonNamed(main(), 'وثّق الرقم').disabled).toBe(true);
    await click(one('[role="checkbox"]', main()));
    api.answers[CONFIRM] = () => json(200, { verifiedAt: ago(0) });
    await press('وثّق الرقم');
    expect(bodiesOf(api, `/patients/phone-claims/${ID(95)}/confirm`)[0]).toMatchObject({
      personPresent: true,
    });
    expect(main().textContent).toContain('يكمل المريض الآن من هاتفه');
    // The code and the phone stay in the page.
    const kept = `${traces()}\n${api.requested.join('\n')}\n${routerOf().state.location.href}`;
    expect(kept).not.toContain(APP_CODE);
    expect(kept).not.toContain(WHO_PHONE.slice(1));
    await press('وثّق رقمًا آخر');
    expect(one('input', main())).toHaveProperty('value', '');
  });

  it('says how many charts one phone proves', async () => {
    const api = await openCode();
    const [first] = claim().charts;
    if (!first) throw new Error('no chart');
    const child = { ...first, patientId: ID(97), name: person('male', false).display };
    await check(api, found({ charts: [first, child] }));
    expect(main().textContent).toContain('على هذا الرقم ملفان');
    expect(main().textContent).toContain('ويخدم الملفات كلها');
  });

  it.each([
    [404, 'code_unknown', 'لا رمز بهذه الأحرف'],
    [429, 'rate_limited', 'محاولات كثيرة'],
    [410, 'code_expired', 'انتهت صلاحية الرمز'],
  ])('answers %s %s in words', async (status, code, says) => {
    const api = await openCode();
    await check(api, () => errorAnswer(status, code));
    expect(main().textContent).toContain(says);
  });

  it('says that a code was used by the time it is confirmed', async () => {
    const api = await openCode();
    await check(api, found());
    await click(one('[role="checkbox"]', main()));
    api.answers[CONFIRM] = () => errorAnswer(409, 'claim_used');
    await press('وثّق الرقم');
    expect(main().textContent).toContain('استُعمل هذا الرمز من قبل');
    await press('جرّب رمزًا آخر');
    expect(one('input', main())).toHaveProperty('value', '');
  });

  it('without a chart opens a new one with the phone', async () => {
    const api = await openCode();
    await check(api, found({ charts: [] }));
    expect(main().textContent).toContain('لا ملف بهذا الرقم');
    await press('ملف جديد');
    expect(document.querySelector('[data-testid="patient-form"]')).not.toBeNull();
  });

  it.each([
    ['a member without the right', 'reception' as const, ['patients.view']],
    ['a support session', 'support' as const, KEYS],
  ])('is closed to %s', async (_, role, keys) => {
    await openCode(receptionApi(role, keys));
    expect(main().querySelector('input')).toBeNull();
    expect(main().textContent).toMatch(/توثيق الأرقام للاستقبال/);
  });
});
