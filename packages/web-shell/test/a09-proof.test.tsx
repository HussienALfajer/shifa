// Proving a phone (slice A-09-05; drawings `A09Forgot`, `A09Account`, `A09Chooser`; spec A-09 criteria
// 24–30, 45, 57): the forgotten password from the number to the new one, the phone of «حسابي», and the
// invitations of the chooser.
import { PASSWORD_PHRASE, PROOF_PHRASE } from '@shifa/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
} from './a05d-support.ts';
import {
  ahead,
  CODE,
  hurry,
  ID,
  MY_PHONE,
  onPhone,
  PLATFORM_PHONE,
  type Proof,
  proof,
  traces,
} from './a09-support.ts';
import { accountApi } from './account-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, fakeApi, json, SESSION } from './support.ts';

const RESET = '/api/auth/password-reset';
const ONE = `${RESET}/${ID(2)}`;
const VERIFY = '/api/me/phone/verification';

afterEach(async () => {
  await closePage();
  vi.unstubAllGlobals();
});

const words = () => document.body.textContent;
const typed = `0${MY_PHONE.slice(4)}`;
const status = (state: Proof['state'], result: 'can_set' | 'not_here' | null = null) => ({
  state,
  expiresAt: ahead(10),
  result,
});

/** The forgotten password's server: how the proof stands is the test's to move. */
function forgotten() {
  const api = fakeApi();
  let now = status('waiting');
  api.answers[RESET] = () => json(201, proof());
  api.answers[ONE] = () => json(200, now);
  return {
    api,
    to: (next: typeof now) => {
      now = next;
    },
  };
}

async function toCode(api: FakeApi) {
  await openPage(api, '/forgot-password');
  await type(field(document.body, 'رقم الهاتف المسجّل في العيادة'), typed);
  await click(buttonNamed(document, 'متابعة'));
  await flush(30);
}

describe('a forgotten password (criteria 24–27, 45, 57)', () => {
  it('is reached from signing in on clinic web', async () => {
    await openPage(fakeApi(), '/sign-in');
    expect(one('a[href="/forgot-password"]').textContent).toBe('نسيت كلمة المرور؟');
  });

  it('proves the phone, then sets a password, and starts no session', async () => {
    hurry();
    const { api, to } = forgotten();
    api.answers[`${ONE}/complete`] = () => new Response(null, { status: 204 });
    await toCode(api);
    expect(api.bodies[RESET]).toEqual([{ phone: typed }]);
    expect(one('[data-testid="proof-code"]').textContent).toBe('K7M 4PX');
    expect(document.querySelector('[aria-label="رمز يفتح واتساب"]')).not.toBeNull();
    // The code and the number stay in the page: not in the address, not in storage.
    expect(traces()).not.toContain(CODE);
    expect(traces()).not.toContain(typed);
    expect(api.requested.join('\n')).not.toContain(typed);

    to(status('verified', 'can_set'));
    await flush(100);
    expect(words()).toContain('كلمة مرور جديدة');
    expect(words()).not.toContain('K7M 4PX');
    const save = () => buttonNamed(document, 'احفظ كلمة المرور');
    const password = `Halab-${'x'.repeat(8)}`;
    await type(field(document.body, 'كلمة المرور الجديدة'), `ab${typed}`);
    expect(words()).toContain('كلمة المرور تحوي رقم هاتفك');
    await type(field(document.body, 'كلمة المرور الجديدة'), password);
    expect(save().disabled).toBe(true);
    await type(field(document.body, 'أعد كتابتها'), password);
    await click(save());
    await flush(30);
    expect(words()).toContain('تغيّرت كلمة المرور');
    expect(api.session).toBeNull();
  });

  it.each([
    ['password_common', 'هذه كلمة شائعة'],
    ['password_too_short', 'كلمة المرور أقصر من 10 أحرف.'],
  ])('says the server’s rule at the field: %s', async (code, says) => {
    hurry();
    const { api, to } = forgotten();
    to(status('verified', 'can_set'));
    api.answers[`${ONE}/complete`] = () => errorAnswer(400, code);
    await toCode(api);
    await flush(100);
    const password = 'x'.repeat(12);
    await type(field(document.body, 'كلمة المرور الجديدة'), password);
    await type(field(document.body, 'أعد كتابتها'), password);
    await click(buttonNamed(document, 'احفظ كلمة المرور'));
    await flush(30);
    expect(words()).toContain(says);
  });

  it('a proof that ran out before the save asks for another code', async () => {
    hurry();
    const { api, to } = forgotten();
    to(status('verified', 'can_set'));
    api.answers[`${ONE}/complete`] = () => errorAnswer(410, 'proof_expired');
    await toCode(api);
    await flush(100);
    const password = 'x'.repeat(12);
    await type(field(document.body, 'كلمة المرور الجديدة'), password);
    await type(field(document.body, 'أعد كتابتها'), password);
    await click(buttonNamed(document, 'احفظ كلمة المرور'));
    await flush(30);
    expect(words()).toContain('انتهت صلاحية الرمز.');
    expect(hasButton(document, 'رمز جديد')).toBe(true);
  });

  it('an owner, a super admin and a number without an account read one same page', async () => {
    hurry();
    const { api, to } = forgotten();
    await toCode(api);
    expect(words()).not.toContain('مالك عيادة: ادخل برمز استرداد');
    to(status('verified', 'not_here'));
    await flush(100);
    expect(words()).toContain('لا تتغير كلمة المرور من هنا لهذا الرقم');
    expect(words()).toContain('مالك عيادة: ادخل برمز استرداد');
  });

  it.each([
    ['hidden_number', 'لم يصلنا رقمك من واتساب.', 'اطلب من مالك العيادة رابط إعداد'],
    ['wrong_sender', 'وصلت الرسالة من رقم آخر.', 'رمز جديد'],
    ['expired', 'انتهت صلاحية الرمز.', 'رمز جديد'],
  ] as const)('%s says what happened and the way on', async (state, says, way) => {
    hurry();
    const { api, to } = forgotten();
    to(status(state));
    await toCode(api);
    await flush(100);
    expect(words()).toContain(says);
    expect(words()).toContain(way);
  });

  it('the right phone may still answer after a wrong one', async () => {
    hurry();
    const { api, to } = forgotten();
    to(status('wrong_sender'));
    await toCode(api);
    await flush(100);
    to(status('verified', 'can_set'));
    await flush(100);
    expect(words()).toContain('ثبت أن الهاتف لك.');
  });

  it('says what to check when nothing came for a while', async () => {
    hurry();
    const { api } = forgotten();
    await toCode(api);
    expect(words()).not.toContain('لم تصل رسالتك بعد.');
    await flush(700);
    expect(words()).toContain('لم تصل رسالتك بعد.');
  });

  it.each([
    [429, 'rate_limited', 'محاولات كثيرة من هذا الجهاز.'],
    [503, 'verification_down', 'التحقق بواتساب متوقف الآن.'],
  ])('%i %s', async (code, name, says) => {
    const { api } = forgotten();
    api.answers[RESET] = () => errorAnswer(code, name, { until: ahead(20) });
    await toCode(api);
    expect(words()).toContain(says);
  });

  it('half a number is corrected in its field, whoever finds it', async () => {
    const { api } = forgotten();
    await openPage(api, '/forgot-password');
    await type(field(document.body, 'رقم الهاتف المسجّل في العيادة'), '0930');
    await click(buttonNamed(document, 'متابعة'));
    expect(words()).toContain('اكتب رقم الهاتف كاملًا.');
    expect(api.bodies[RESET]).toBeUndefined();
    api.answers[RESET] = () => errorAnswer(400, 'validation_failed');
    await type(field(document.body, 'رقم الهاتف المسجّل في العيادة'), typed);
    await click(buttonNamed(document, 'متابعة'));
    await flush(30);
    expect(words()).toContain('اكتب رقم الهاتف كاملًا.');
  });

  it('on a phone the button comes first, with the whole message in the link', async () => {
    onPhone();
    const opened = vi.fn();
    vi.stubGlobal('open', opened);
    const { api } = forgotten();
    await toCode(api);
    expect(document.querySelector('[aria-label="رمز يفتح واتساب"]')).toBeNull();
    await click(buttonNamed(document, 'أرسل الرمز بواتساب'));
    const url = decodeURIComponent(String(opened.mock.calls[0]?.[0]));
    expect(url).toContain(`${PASSWORD_PHRASE} ${CODE}`);
    expect(url).toContain(PLATFORM_PHONE.slice(1));
  });
});

describe('«توثيق رقمي» in «حسابي» (criterion 28)', () => {
  function mine(verifiedAt: string | null) {
    const api = accountApi();
    const base = api.answers['/api/me'];
    let at = verifiedAt;
    let messageCame = false;
    api.answers['/api/me'] = async (body, url) => {
      const answer = await base?.(body, url);
      return json(200, { ...((await answer?.json()) as object), phoneVerifiedAt: at });
    };
    api.answers[VERIFY] = () => json(201, proof({ phrase: PROOF_PHRASE }));
    api.answers[`${VERIFY}/${ID(2)}`] = () => {
      if (!messageCame) return json(200, proof({ code: null, phrase: PROOF_PHRASE }));
      at = new Date().toISOString();
      return json(200, proof({ code: null, phrase: PROOF_PHRASE, state: 'verified' }));
    };
    return {
      api,
      arrive: () => {
        messageCame = true;
      },
    };
  }

  it('proves it in a dialog, and the card says so', async () => {
    hurry();
    const { api, arrive } = mine(null);
    await openPage(api, '/account');
    expect(words()).toContain('غير موثّق');
    await click(buttonNamed(document, 'وثّق رقمي'));
    await flush(10);
    expect(dialog().textContent).toContain('K7M 4PX');
    expect(dialog().textContent).toContain(PROOF_PHRASE);
    arrive();
    await flush(150);
    expect(noDialog()).toBe(true);
    expect(words()).toContain('وُثّق رقمك.');
    expect(words()).not.toContain('غير موثّق');
    expect(traces()).not.toContain(CODE);
  });

  it('a verified phone says since when, and asks for nothing', async () => {
    await openPage(mine('2026-12-20T08:00:00.000Z').api, '/account');
    expect(words()).toContain('وُثّق 20/12/2026');
    expect(hasButton(document, 'وثّق رقمي')).toBe(false);
  });
});

describe('the invitations of the chooser (criterion 30)', () => {
  const invitation = (extra: object = {}) => ({
    id: ID(20),
    clinicName: 'مركز تجريبي',
    roles: [{ role: 'doctor', branchName: 'الفرع الرئيسي' }],
    expiresAt: ahead(3000),
    canAnswer: true,
    expired: false,
    ...extra,
  });
  const clinic = (n: number, name: string) => ({
    tenantId: ID(n),
    name,
    status: 'active',
    selectable: true,
    roles: ['doctor'],
    tenantWide: true,
    lastActiveAt: null,
    solo: false,
    branches: [{ id: ID(11), name: 'الفرع الرئيسي' }],
  });
  const OLD = [clinic(31, 'عيادة أولى'), clinic(32, 'عيادة ثانية')];

  function choosing(...invitations: object[]) {
    const api = fakeApi({ ...SESSION, tenantId: null, branchId: null });
    api.answers['/api/me'] = () =>
      json(200, {
        userId: SESSION.userId,
        name: 'ريم',
        phoneE164: MY_PHONE,
        phoneVerifiedAt: null,
      });
    api.answers['/api/me/clinics'] = () => json(200, { clinics: OLD, invitations });
    return api;
  }

  it('accepts one, and the clinic joins the list', async () => {
    const api = choosing(invitation());
    api.answers[`/api/me/invitations/${ID(20)}/accept`] = () =>
      json(200, { clinics: [...OLD, clinic(33, 'مركز تجريبي')], invitations: [] });
    await openPage(api, '/choose');
    await click(buttonNamed(document, 'اقبل الدعوة'));
    await flush(50);
    expect(words()).toContain('انضممت إلى مركز تجريبي.');
    expect(document.querySelectorAll('[data-testid="clinic-card"]')).toHaveLength(3);
    expect(document.querySelector('[data-testid="invitation"]')).toBeNull();
  });

  it('declines only after asking', async () => {
    const api = choosing(invitation());
    const path = `/api/me/invitations/${ID(20)}/decline`;
    api.answers[path] = () => json(200, { clinics: OLD, invitations: [] });
    await openPage(api, '/choose');
    await click(buttonNamed(document, 'ارفض'));
    expect(api.calls).not.toContain(`POST ${path}`);
    expect(words()).toContain('ترفض الدعوة؟');
    await click(buttonNamed(document, 'نعم، ارفضها'));
    await flush(50);
    expect(words()).toContain('رفضت دعوة مركز تجريبي.');
  });

  it('an unverified phone verifies first; an expired one asks for another', async () => {
    const api = choosing(
      invitation({ canAnswer: false }),
      invitation({ id: ID(21), expired: true, canAnswer: false }),
    );
    api.answers[VERIFY] = () => json(201, proof({ phrase: PROOF_PHRASE }));
    await openPage(api, '/choose');
    expect(hasButton(document, 'اقبل الدعوة')).toBe(false);
    expect(words()).toContain('انتهت هذه الدعوة.');
    await click(buttonNamed(document, 'وثّق رقمي'));
    await flush(30);
    expect(dialog().textContent).toContain('K7M 4PX');
  });

  it('one that is gone is said, and the list is read again', async () => {
    const api = choosing(invitation());
    api.answers[`/api/me/invitations/${ID(20)}/accept`] = () =>
      errorAnswer(410, 'invitation_expired');
    await openPage(api, '/choose');
    const reads = () => api.calls.filter((c) => c === 'GET /api/me/clinics').length;
    const before = reads();
    await click(buttonNamed(document, 'اقبل الدعوة'));
    await flush(50);
    expect(words()).toContain('لم تعد هذه الدعوة قائمة.');
    expect(reads()).toBeGreaterThan(before);
  });
});
