// Admin web's messages (slice A-09-05; drawings `A09ClinicMessaging`, `A09Platform`; spec A-09 criteria
// 32, 45, 46, 58): a clinic's «الرسائل» tab and «واتساب المنصة».
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buttonNamed, dialog, hasButton, noDialog, one, toasts } from './a05d-support.ts';
import {
  ago,
  type Clinic,
  clinicMessaging,
  hurry,
  ID,
  type Platform,
  platform,
  QR_VALUE,
  qr,
  traces,
} from './a09-support.ts';
import { ADMIN, adminApi, detailOf } from './admin-support.ts';
import { base, CLINIC } from './admin-tabs-support.ts';
import { click, flush, type Rendered, renderShell, type } from './render.tsx';
import { errorAnswer, type FakeApi, fakeApi, json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
  vi.unstubAllGlobals();
});

const words = () => document.body.textContent;
const reasonBox = () => one('textarea', dialog()) as unknown as HTMLInputElement;

async function open(api: FakeApi, path: string) {
  shown = await renderShell('admin', api, path);
  await flush(80);
}

describe('a clinic’s messages (criteria 32, 46, 58)', () => {
  const TAB = `/clinics/${CLINIC.id}?tab=messages`;
  const STOP = `${base}/messaging/stop`;

  function clinic(messaging: Clinic) {
    const api = adminApi([CLINIC]);
    api.answers[base] = () => json(200, detailOf(CLINIC));
    api.answers[`${base}/messaging`] = () => json(200, messaging);
    return api;
  }

  it('opens from its link with states and counts, no number and no text', async () => {
    await open(clinic(clinicMessaging()), TAB);
    expect(one('[data-testid="clinic-messaging"]').dataset['state']).toBe('linked');
    expect(one('[data-figure="optIns"]').textContent).toContain('214');
    expect(words()).toContain('أُرسلت كل يوم');
    expect(words()).toContain('لا تظهر هنا أرقام المرضى ولا أسماؤهم');
  });

  it('opens on its tab in sight, where a narrow screen shows only the first', async () => {
    const seen: (string | null)[] = [];
    const spy = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (
      this: Element,
    ) {
      seen.push(this.textContent);
    });
    try {
      await open(clinic(clinicMessaging()), TAB);
      expect(seen).toContain('الرسائل');
    } finally {
      spy.mockRestore();
    }
  });

  it('stops with a reason the owner reads, then allows again', async () => {
    const api = clinic(clinicMessaging());
    const halted = clinicMessaging({
      state: 'stopped_by_platform',
      stopped: true,
      stopReason: 'رسائل إعلانية',
      stoppedAt: ago(0),
      version: 5,
    });
    api.answers[STOP] = (body) => {
      const { stopped } = body as { stopped: boolean };
      return json(200, { messaging: stopped ? halted : clinicMessaging(), movedToTasks: 3 });
    };
    await open(api, TAB);
    await click(buttonNamed(document, 'أوقف إرسال هذه العيادة'));
    await click(buttonNamed(dialog(), 'أوقف الإرسال'));
    expect(dialog().textContent).toContain('اكتب السبب في 3 أحرف على الأقل.');
    expect(api.bodies[STOP]).toBeUndefined();
    await type(reasonBox(), 'رسائل إعلانية');
    await click(buttonNamed(dialog(), 'أوقف الإرسال'));
    await flush(50);
    expect(noDialog()).toBe(true);
    expect(toasts()).toContain('أُوقف إرسال هذه العيادة.');
    expect(words()).toContain('السبب: رسائل إعلانية');
    await click(buttonNamed(document, 'أعد السماح بالإرسال'));
    await flush(50);
    expect(api.bodies[STOP]).toMatchObject([
      { stopped: true, reason: 'رسائل إعلانية', expectVersion: 4 },
      { stopped: false, reason: null, expectVersion: 5 },
    ]);
  });

  it('one never linked has nothing to stop', async () => {
    const days = clinicMessaging().days.map((d) => ({ ...d, sent: 0, failed: 0 }));
    await open(clinic(clinicMessaging({ state: 'not_linked', since: null, days })), TAB);
    expect(words()).toContain('لم يربط المالك رقمًا');
    expect(hasButton(document, 'أوقف إرسال هذه العيادة')).toBe(false);
  });
});

describe('«واتساب المنصة» (criteria 32, 45, 46, 58)', () => {
  const PAGE = '/whatsapp';
  const API = '/api/platform/messaging';

  function serving(first: Platform) {
    let page = first;
    const api = fakeApi(ADMIN);
    api.answers[API] = () => json(200, page);
    api.answers[`${API}/qr`] = () => json(200, qr());
    api.answers[`${API}/link`] = (body) => {
      page = platform({ state: body === undefined ? 'not_linked' : 'scanning', phoneMasked: null });
      return json(200, page);
    };
    return { api, now: (next: Platform) => (page = next) };
  }

  it('names the clinics that need someone, each a link to its messages', async () => {
    const { api } = serving(platform());
    await open(api, PAGE);
    expect(words()).toContain('نبّهه واتساب');
    expect(words()).toContain('آخر ظهور');
    expect(one(`[data-clinic="${ID(21)}"] a`).getAttribute('href')).toBe(
      `/clinics/${ID(21)}?tab=messages`,
    );
  });

  it('links the number by a QR that stays on the page alone', async () => {
    hurry();
    const { api, now } = serving(platform({ state: 'not_linked', phoneMasked: null }));
    await open(api, PAGE);
    await click(buttonNamed(document, 'اربط رقم التحقق'));
    await flush(30);
    expect(document.querySelector('[role="img"][aria-label="رمز ربط واتساب"]')).not.toBeNull();
    expect(traces()).not.toContain(QR_VALUE);
    now(platform());
    api.answers[`${API}/qr`] = () => json(200, qr({ value: null, renewsAt: null }));
    await flush(200);
    expect(document.querySelector('[role="img"][aria-label="رمز ربط واتساب"]')).toBeNull();
    expect(one('[data-testid="platform-number"]').dataset['state']).toBe('linked');
  });

  it('stops every clinic with a reason, saying how many wait and that proving goes on', async () => {
    const { api } = serving(platform());
    api.answers[`${API}/stop-all`] = () =>
      json(
        200,
        platform({}, { stoppedAll: { stopped: true, reason: 'عطل عام', at: ago(0) }, waiting: 0 }),
      );
    await open(api, PAGE);
    await click(buttonNamed(document, 'أوقف الإرسال كله'));
    expect(dialog().textContent).toContain('17');
    expect(dialog().textContent).toContain('التحقق من الهواتف يبقى يعمل');
    await type(reasonBox(), 'عطل عام');
    await click(buttonNamed(dialog(), 'أوقف الإرسال كله'));
    await flush(50);
    expect(api.bodies[`${API}/stop-all`]).toMatchObject([{ stopped: true, reason: 'عطل عام' }]);
    expect(words()).toContain('الإرسال متوقف في كل العيادات منذ');
    expect(hasButton(document, 'أعد السماح بالإرسال')).toBe(true);
  });

  it('unlinking says that nobody can recover a password meanwhile', async () => {
    const { api } = serving(platform());
    await open(api, PAGE);
    await click(buttonNamed(document, 'فكّ الربط'));
    expect(dialog().textContent).toContain('لن يستعيد أحد كلمة مروره بواتساب.');
    await click(buttonNamed(dialog(), 'فكّ الربط'));
    await flush(50);
    expect(words()).toContain('لا رقم بعد');
  });

  it('a gateway that does not answer refuses in words', async () => {
    const { api } = serving(platform({ state: 'unlinked_by_phone' }));
    api.answers[`${API}/link`] = () => errorAnswer(503, 'gateway_down');
    await open(api, PAGE);
    expect(words()).toContain('لا يعمل التحقق من الهواتف الآن.');
    await click(buttonNamed(document, 'اربطه من جديد'));
    await flush(30);
    expect(words()).toContain('خدمة الإرسال متوقفة عندنا الآن.');
  });

  it('admin web has no forgotten password', async () => {
    await open(fakeApi(), '/sign-in');
    expect(document.querySelector('a[href="/forgot-password"]')).toBeNull();
  });
});
