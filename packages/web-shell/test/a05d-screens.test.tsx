// Slice A-05-15: «الشاشات» (`A05Screens`; screen contract section «الشاشات»; spec A-05 criteria
// 19, 29, 45): a card per screen of the branch (what it shows, its state, last seen, last call,
// the device), the tier-1 note, «إضافة شاشة» in three steps (name and what it shows before the
// code; the 6-digit code with wrong, expired and locked answers (G19); paired with «اختبار
// الشاشة»), the add page opened from the TV's QR with the code filled (I19), rename and what it
// shows, revoke asked once (G20); none; the support session reads.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { BRANCH } from './a04-support.ts';
import { DIMA, ROOM_4, SAMER } from './a05-board-support.ts';
import {
  ADD_PAGE,
  a05dApi,
  BASEL,
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  inputOf,
  noDialog,
  one,
  openPage,
  routerOf,
  SCREEN_HALL,
  SCREEN_NEW,
  SCREEN_UP,
  SCREENS_PAGE,
  screen,
  toasts,
  UNPAIRED,
  UPSTAIRS,
} from './a05d-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const cardOf = (name: string) => one(`[data-testid="screen-card"][aria-label="${name}"]`);

const PAIR = `/api/queue/screens/${SCREEN_NEW}/pair`;

/** Types `code` into the code field (one input behind the six slots). */
async function enterCode(code: string) {
  const input = inputOf('input[autocomplete="one-time-code"]', dialog());
  await type(input, code);
  await flush(30);
}

async function chooseMenu(card: HTMLElement, item: string) {
  await click(buttonNamed(card, `إجراءات ${card.getAttribute('aria-label') ?? ''}`));
  await flush(40);
  const found = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((m) =>
    m.textContent.includes(item),
  );
  await click(must(found, `menu item ${item}`));
  await flush(60);
}

afterEach(async () => {
  await closePage();
  vi.restoreAllMocks();
});

describe('the list (list, none)', () => {
  it('a card per screen with what it shows, state, last seen, last call and device', async () => {
    const api = a05dApi('owner');
    await openPage(api, SCREENS_PAGE);
    expect(document.querySelector('h1')?.textContent).toBe('الشاشات');
    expect(api.requested).toContain(`/api/queue/screens?branchId=${BRANCH}`);
    const hall = cardOf('شاشة الصالة');
    expect(hall.textContent).toContain('متصلة');
    expect(hall.textContent).toContain(SAMER.name);
    expect(hall.textContent).toContain(DIMA.name);
    expect(hall.textContent).toContain('12 إلى العيادة 3');
    expect(hall.textContent).toContain('Android TV');
    const up = cardOf('شاشة الطابق الثاني');
    expect(up.textContent).toContain('غير متصلة');
    expect(up.textContent).toContain(ROOM_4.name);
    expect(up.textContent).toContain('08:55');
    expect(up.textContent).toContain('Fully Kiosk');
    // The tier-1 note: the reception's own window needs no pairing.
    expect(one('[data-testid="screens-tier1"]').textContent).toContain('نافذةً ثانية');
  });

  it('none: says how to start', async () => {
    const api = a05dApi('owner');
    api.answers['/api/queue/screens'] = () => json(200, { items: [] });
    await openPage(api, SCREENS_PAGE);
    expect(document.body.textContent).toContain('لا شاشات مربوطة بعد');
    expect(hasButton(document, 'إضافة شاشة')).toBe(true);
  });

  it('a support session reads without adding or changing', async () => {
    await openPage(a05dApi('support'), SCREENS_PAGE);
    expect(cardOf('شاشة الصالة')).toBeTruthy();
    expect(hasButton(document, 'إضافة شاشة')).toBe(false);
    expect(hasButton(document, 'إجراءات شاشة الصالة')).toBe(false);
  });
});

describe('adding a screen (add, code, wrong, expired, locked, paired)', () => {
  it('step 1 names it and what it shows; step 2 pairs it; step 3 tests it', async () => {
    const api = a05dApi('owner');
    api.answers[PAIR] = () =>
      json(200, {
        screen: {
          ...UNPAIRED,
          status: 'offline',
          deviceKind: 'android_tv',
          pairedAt: '2026-12-03T07:41:00.000Z',
        },
      });
    api.answers[`/api/queue/screens/${SCREEN_NEW}/test`] = () =>
      new Response(null, { status: 202 });
    await openPage(api, SCREENS_PAGE);
    await click(buttonNamed(document, 'إضافة شاشة'));
    await flush(60);
    expect(dialog().textContent).toContain('الاسم وما تعرضه');
    await type(field(dialog(), 'اسم الشاشة'), 'شاشة الصالة');
    // Every doctor of the branch is chosen at first; one is taken out.
    await click(buttonNamed(dialog(), `إزالة ${BASEL.name}`));
    await flush(30);
    await click(buttonNamed(dialog(), 'التالي: الرمز'));
    await flush(80);
    expect(bodiesOf(api, '/queue/screens')[0]).toEqual({
      branchId: BRANCH,
      name: 'شاشة الصالة',
      showBy: 'doctor',
      memberIds: [SAMER.memberId, DIMA.memberId],
    });
    expect(dialog().textContent).toContain('رمز الشاشة');
    await enterCode('٤٨٢٩١٣');
    await click(buttonNamed(dialog(), 'ربط الشاشة'));
    await flush(80);
    expect(bodiesOf(api, `/queue/screens/${SCREEN_NEW}/pair`)[0]).toEqual({ code: '482913' });
    expect(dialog().textContent).toContain('رُبطت «شاشة الصالة»');
    await click(buttonNamed(dialog(), 'اختبار الشاشة'));
    await flush(60);
    expect(api.calls).toContain(`POST /api/queue/screens/${SCREEN_NEW}/test`);
    await click(buttonNamed(dialog(), 'تم'));
    await flush(60);
    expect(noDialog()).toBe(true);
  });

  it('a wrong code names the attempts left; expired and locked offer no retry', async () => {
    const api = a05dApi('owner');
    api.answers['/api/queue/screens'] = (body) =>
      body === undefined ? json(200, { items: [UNPAIRED] }) : json(201, { screen: UNPAIRED });
    api.answers[PAIR] = () => errorAnswer(400, 'code_invalid', { attemptsLeft: 3 });
    await openPage(api, SCREENS_PAGE);
    await chooseMenu(cardOf('شاشة المدخل'), 'ربط');
    await enterCode('111111');
    await click(buttonNamed(dialog(), 'ربط الشاشة'));
    await flush(80);
    expect(dialog().textContent).toContain('الرمز غير صحيح. بقيت 3 محاولات');
    api.answers[PAIR] = () => errorAnswer(410, 'code_expired');
    await click(buttonNamed(dialog(), 'ربط الشاشة'));
    await flush(80);
    expect(dialog().textContent).toContain('انتهت صلاحية الرمز');
    api.answers[PAIR] = () => errorAnswer(423, 'code_locked');
    await enterCode('222222');
    await click(buttonNamed(dialog(), 'ربط الشاشة'));
    await flush(80);
    expect(dialog().textContent).toContain('أُغلق هذا الرمز بعد 5 محاولات');
    expect(buttonNamed(dialog(), 'ربط الشاشة').disabled).toBe(true);
  });

  it('a name taken in the branch is said at the name', async () => {
    const api = a05dApi('owner');
    api.answers['/api/queue/screens'] = (body) =>
      body === undefined ? json(200, { items: [screen()] }) : errorAnswer(409, 'name_taken');
    await openPage(api, SCREENS_PAGE);
    await click(buttonNamed(document, 'إضافة شاشة'));
    await flush(60);
    await type(field(dialog(), 'اسم الشاشة'), 'شاشة الصالة');
    await click(buttonNamed(dialog(), 'التالي: الرمز'));
    await flush(80);
    expect(dialog().textContent).toContain('اسم مستخدم لشاشة أخرى في هذا الفرع');
  });

  it('from the TV’s QR: the add page opens with the code filled (I19)', async () => {
    const api = a05dApi('owner');
    api.answers[PAIR] = () => json(200, { screen: { ...UNPAIRED, status: 'offline' } });
    await openPage(api, `${ADD_PAGE}?code=482913`);
    expect(dialog().textContent).toContain('الاسم وما تعرضه');
    await type(field(dialog(), 'اسم الشاشة'), 'شاشة الصالة');
    await click(buttonNamed(dialog(), 'التالي: الرمز'));
    await flush(80);
    const input = inputOf('input[autocomplete="one-time-code"]', dialog());
    expect(input.value).toBe('482913');
    await click(buttonNamed(dialog(), 'ربط الشاشة'));
    await flush(80);
    expect(bodiesOf(api, `/queue/screens/${SCREEN_NEW}/pair`)[0]).toEqual({ code: '482913' });
    await click(buttonNamed(dialog(), 'تم'));
    await flush(60);
    // The code leaves the URL with the dialog.
    expect(routerOf().state.location.pathname).toBe(SCREENS_PAGE);
    expect(routerOf().state.location.searchStr).toBe('');
  });

  it('a code in the URL that is not six digits is ignored', async () => {
    await openPage(a05dApi('owner'), `${ADD_PAGE}?code=12ab`);
    await type(field(dialog(), 'اسم الشاشة'), 'شاشة');
    await click(buttonNamed(dialog(), 'التالي: الرمز'));
    await flush(80);
    expect(inputOf('input[autocomplete="one-time-code"]', dialog()).value).toBe('');
  });
});

describe('rename, what it shows, revoke (revokeAsk, revoked)', () => {
  it('renames a screen and changes it to rooms', async () => {
    const api = a05dApi('owner');
    const sent: unknown[] = [];
    api.answers[`/api/queue/screens/${SCREEN_HALL}`] = (body) => {
      sent.push(body);
      return json(200, { screen: screen({ name: 'شاشة الاستقبال' }) });
    };
    await openPage(api, SCREENS_PAGE);
    await chooseMenu(cardOf('شاشة الصالة'), 'إعادة التسمية');
    const name = field(dialog(), 'اسم الشاشة');
    expect(name.value).toBe('شاشة الصالة');
    await type(name, 'شاشة الاستقبال');
    await click(buttonNamed(dialog(), 'حفظ'));
    await flush(80);
    expect(sent[0]).toMatchObject({
      name: 'شاشة الاستقبال',
      showBy: 'doctor',
      memberIds: [SAMER.memberId, DIMA.memberId],
      expectedUpdatedAt: screen().updatedAt,
    });
    expect(noDialog()).toBe(true);
  });

  it('revokes after asking once; the card goes and the page says so', async () => {
    const api = a05dApi('owner');
    let revoked = false;
    api.answers[`/api/queue/screens/${SCREEN_UP}/revoke`] = () => {
      revoked = true;
      return new Response(null, { status: 204 });
    };
    api.answers['/api/queue/screens'] = () =>
      json(200, { items: revoked ? [screen()] : [screen(), UPSTAIRS] });
    await openPage(api, SCREENS_PAGE);
    await chooseMenu(cardOf('شاشة الطابق الثاني'), 'إلغاء الربط');
    expect(dialog().textContent).toContain('إلغاء ربط «شاشة الطابق الثاني»؟');
    expect(revoked).toBe(false);
    await click(buttonNamed(dialog(), 'إلغاء الربط'));
    await flush(100);
    expect(revoked).toBe(true);
    expect(document.querySelector('[aria-label="شاشة الطابق الثاني"]')).toBeNull();
    expect(one('[data-testid="screens-revoked"]').textContent).toContain('شاشة الطابق الثاني');
  });

  it('tests a paired screen from its menu', async () => {
    const api = a05dApi('owner');
    api.answers[`/api/queue/screens/${SCREEN_HALL}/test`] = () =>
      new Response(null, { status: 202 });
    await openPage(api, SCREENS_PAGE);
    await chooseMenu(cardOf('شاشة الصالة'), 'اختبار الشاشة');
    expect(api.calls).toContain(`POST /api/queue/screens/${SCREEN_HALL}/test`);
    expect(toasts()).toContain('تظهر «اختبار» على شاشة الصالة لثلاث ثوانٍ');
  });
});
