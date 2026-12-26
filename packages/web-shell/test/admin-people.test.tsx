// ADR-0069 on admin web: a clinic with several owners shows each on a card, every action names its
// owner by membership and gives a reason, and an owner the clinic deactivated is shown without
// actions; a member whose account is in several clinics is helped by their phone (A-01b criterion 3).
import { afterEach, describe, expect, it } from 'vitest';
import {
  ACTIVE,
  adminApi,
  detailOf,
  LINK,
  OWNER_PHONE,
  openAdmin,
  ownerMid,
} from './admin-support.ts';
import { button, click, field, flush, type Rendered, type as typeInto } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

const base = `/api/platform/clinics/${ACTIVE.id}`;
const MEMBER = `${base}/members/reset-mfa`;
const text = () => document.body.textContent;
const cards = () => [...document.querySelectorAll<HTMLElement>('[data-testid="owner-card"]')];
const dialog = () => {
  const d = document.body.querySelector<HTMLElement>('[role="alertdialog"], [role="dialog"]');
  if (!d) throw new Error('no dialog');
  return d;
};
async function pick(name: string) {
  const label = [...dialog().querySelectorAll('label')].find((l) => l.textContent.trim() === name);
  if (!label) throw new Error(`no choice ${name}`);
  await click(label);
}
async function open(fake: ReturnType<typeof adminApi>) {
  shown = await openAdmin(fake, `/clinics/${ACTIVE.id}`);
  await flush(40);
}

const SECOND = `${ACTIVE.id.slice(0, -2)}98`;
const LEFT = `${ACTIVE.id.slice(0, -2)}97`;

/** The active clinic with a second active owner and one it deactivated. */
function threeOwners() {
  const fake = adminApi();
  const clinic = detailOf(ACTIVE);
  const [first] = clinic.owners;
  if (!first) throw new Error('no owner');
  fake.answers[base] = () =>
    json(200, {
      ...clinic,
      owners: [
        first,
        { ...first, membershipId: SECOND, name: 'مالك ثانٍ' },
        { ...first, membershipId: LEFT, name: 'مالك سابق', status: 'deactivated' },
      ],
    });
  return fake;
}

describe('a clinic with several owners', () => {
  it('acts on the owner of the card, with the reason chosen', async () => {
    const fake = threeOwners();
    fake.answers[`${base}/owner/reset-mfa`] = () => new Response(null, { status: 204 });
    fake.answers[`${base}/owner/setup-link`] = () => json(200, LINK);
    await open(fake);
    expect(cards()).toHaveLength(3);
    const second = () => cards()[1] ?? document.body;
    await click(button(second(), 'إعادة ضبط التحقق بخطوتين'));
    expect(dialog().textContent).toContain('لحساب مالك ثانٍ');
    // None is chosen at the start, and nothing is sent without one.
    expect(dialog().querySelector('[role="radio"][aria-checked="true"]')).toBeNull();
    await click(button(dialog(), 'إعادة الضبط'));
    await flush(30);
    expect(dialog().textContent).toContain('اختر سببًا');
    expect(dialog().textContent).not.toContain('فلا نعرف إن تمّ ذلك');
    expect(fake.bodies[`${base}/owner/reset-mfa`]).toBeUndefined();
    await pick('سبب آخر');
    expect(dialog().textContent).not.toContain('اختر سببًا');
    await click(button(dialog(), 'إعادة الضبط'));
    await flush(30);
    expect(fake.bodies[`${base}/owner/reset-mfa`]).toEqual([
      { membershipId: SECOND, reason: 'other' },
    ]);
    expect(second().textContent).toContain('أُعيد ضبط التحقق بخطوتين');
    expect(cards()[0]?.textContent).not.toContain('أُعيد ضبط التحقق بخطوتين');
    await click(button(cards()[0] ?? document.body, 'رابط إعداد جديد'));
    // Not the reason of the action before.
    expect(dialog().querySelector('[role="radio"][aria-checked="true"]')).toBeNull();
    await pick('فقد هاتفه أو كلمة مروره');
    await click(button(dialog(), 'إصدار رابط جديد'));
    await flush(30);
    expect(fake.bodies[`${base}/owner/setup-link`]).toEqual([
      { membershipId: ownerMid(ACTIVE.id), reason: 'lost_access' },
    ]);
  });

  it('a deactivated owner is shown and says why there is nothing to do', async () => {
    await open(threeOwners());
    const left = cards()[2];
    expect(left?.textContent).toContain('مالك سابق');
    expect(left?.textContent).toContain('لا يُدار حسابه من هذه العيادة بعد تعطيله');
    expect(left?.querySelectorAll('button')).toHaveLength(0);
  });

  it('ending the sessions of an owner deactivated meanwhile says so', async () => {
    const fake = threeOwners();
    fake.answers[`${base}/owner/end-sessions`] = () => errorAnswer(409, 'member_deactivated');
    await open(fake);
    await click(button(cards()[1] ?? document.body, 'إنهاء جلسات المالك'));
    await pick('اشتباه بأن غيره يستعمل حسابه');
    await click(button(dialog(), 'إنهاء الجلسات'));
    await flush(30);
    expect(fake.bodies[`${base}/owner/end-sessions`]).toEqual([
      { membershipId: SECOND, reason: 'suspected_misuse' },
    ]);
    expect(text()).toContain('عطّلت العيادة هذا المالك');
  });
});

describe('a member of several clinics', () => {
  const ask = async () => {
    await click(button(document.body, 'إعادة ضبط التحقق لعضو'));
  };
  const send = async () => {
    await click(button(dialog(), 'إعادة الضبط'));
    await flush(30);
  };

  it('is helped by phone, with a reason, and the page says what happens next', async () => {
    const fake = adminApi();
    fake.answers[MEMBER] = () => new Response(null, { status: 204 });
    await open(fake);
    await ask();
    await send();
    expect(dialog().textContent).toContain('اكتب هاتف العضو');
    expect(dialog().textContent).toContain('اختر سببًا');
    await typeInto(field(dialog(), 'هاتف العضو'), ` ${OWNER_PHONE} `);
    await send();
    expect(dialog().textContent).toContain('اختر سببًا');
    expect(fake.bodies[MEMBER]).toBeUndefined();
    await pick('فقد هاتفه أو كلمة مروره');
    await send();
    expect(fake.bodies[MEMBER]).toEqual([{ phone: OWNER_PHONE, reason: 'lost_access' }]);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(text()).toContain('انتهت كل جلسات العضو');
  });

  it.each([
    ['nobody', errorAnswer(404, 'not_found'), 'لا عضو له حساب بهذا الرقم في هذه العيادة'],
    ['left', errorAnswer(409, 'member_deactivated'), 'عطّلت العيادة هذا العضو'],
    ['nothing to reset', errorAnswer(409, 'mfa_not_enrolled'), 'لا تحقق بخطوتين على حسابه'],
    ['server', errorAnswer(500, 'internal_error'), 'حدث خطأ في الخادم'],
    [
      'phone',
      errorAnswer(400, 'validation_failed', {
        details: [{ path: 'body.phone', code: 'invalid_format' }],
      }),
      'رقم الهاتف غير صحيح',
    ],
  ])('a refusal says what to do and keeps the number: %s', async (_name, answer, words) => {
    const fake = adminApi();
    fake.answers[MEMBER] = () => answer.clone();
    await open(fake);
    await ask();
    await typeInto(field(dialog(), 'هاتف العضو'), OWNER_PHONE);
    await pick('سبب آخر');
    await send();
    expect(dialog().textContent).toContain(words);
    expect(field(dialog(), 'هاتف العضو')).toHaveProperty('value', OWNER_PHONE);
  });

  it('a lost answer says the result is unknown', async () => {
    const fake = adminApi();
    fake.answers[MEMBER] = () => Promise.reject(new TypeError('Failed to fetch'));
    await open(fake);
    await ask();
    await typeInto(field(dialog(), 'هاتف العضو'), OWNER_PHONE);
    await pick('سبب آخر');
    await send();
    expect(dialog().textContent).toContain('فلا نعرف إن تمّ ذلك');
  });
});
