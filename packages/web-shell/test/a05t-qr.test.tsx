// Slice A-05-12 (spec A-05 criteria 16, 46, 47; contract row "Public QR page"; drawing A05Qr):
// the public page `/q/<token>` reads GET /public/queue/:token on its own origin, without
// credentials and without any session call; states waiting, delayed, next, called, done,
// cancelled, expired (410 and an unknown token), not synced, a «مؤقت» ticket, update failed with
// the last numbers and their time, loading; reads again every `refreshSeconds` and on «تحديث»;
// `noindex`; «اتصال بالعيادة» only with the branch's phone.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicFrame } from '../src/waiting/public-frame.tsx';
import { QrPage } from '../src/waiting/qr/qr-page.tsx';
import {
  advance,
  error,
  fakeFetch,
  json,
  type Mounted,
  mount,
  settle,
  status,
  TOKEN,
  text,
} from './a05t-support.tsx';

const PATH = `GET /api/public/queue/${TOKEN}`;
let page: Mounted | undefined;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-02T07:40:00.000Z') });
});

afterEach(async () => {
  await page?.unmount();
  page = undefined;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  for (const meta of document.head.querySelectorAll('meta[name="robots"]')) meta.remove();
});

const open = async () => {
  page = await mount(
    <PublicFrame theme="system">
      <QrPage token={TOKEN} timeZone="Asia/Damascus" />
    </PublicFrame>,
  );
  await settle();
  return page.container;
};

describe('QR page: reading', () => {
  it('reads the token’s status without credentials and nothing else, and is noindex', async () => {
    const api = fakeFetch({ [PATH]: () => json(200, status()) });
    await open();
    expect(api.calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      `GET /api/public/queue/${TOKEN}`,
    ]);
    expect(api.calls[0]?.credentials).toBe('omit');
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex, nofollow',
    );
  });

  it('shows loading before the first answer', async () => {
    fakeFetch({ [PATH]: () => new Promise<Response>(() => undefined) });
    const root = await open();
    expect(text(root)).toContain('جارٍ تحميل دورك');
  });

  it('a token that is not URL-safe never reaches the API', async () => {
    const api = fakeFetch({});
    page = await mount(
      <PublicFrame theme="system">
        <QrPage token="../auth/session" timeZone="Asia/Damascus" />
      </PublicFrame>,
    );
    await settle();
    expect(api.calls).toEqual([]);
    expect(text(page.container)).toContain('انتهت صلاحية الرابط');
  });
});

describe('QR page: states', () => {
  it('waiting: your number, now, ahead, the expected time, the clinic and label', async () => {
    fakeFetch({ [PATH]: () => json(200, status()) });
    const root = await open();
    const all = text(root);
    expect(all).toContain('مجمع النجار الطبي');
    expect(all).toContain('فرع الشهباء · د. سامر حداد · العيادة 3');
    expect(text(root.querySelector('[data-tile="mine"]'))).toContain('رقمك');
    expect(text(root.querySelector('[data-tile="mine"]'))).toContain('14');
    expect(text(root.querySelector('[data-tile="now"]'))).toContain('12');
    expect(text(root.querySelector('[data-tile="ahead"]'))).toContain('2');
    expect(text(root.querySelector('[data-tile="eta"]'))).toContain('~11:00');
    expect(all).toContain('احتفظ بالتذكرة حتى دورك');
    expect(all).not.toContain('الطبيب متأخر');
  });

  it('delayed: the delay callout', async () => {
    fakeFetch({ [PATH]: () => json(200, status({ delayMinutes: 15 })) });
    const root = await open();
    expect(text(root)).toContain('الطبيب متأخر 15 دقيقة');
  });

  it('a recorded start («بدأ», 0) shows no delay', async () => {
    fakeFetch({ [PATH]: () => json(200, status({ delayMinutes: 0 })) });
    const root = await open();
    expect(text(root)).not.toContain('الطبيب متأخر');
  });

  it('next: «أنت التالي» when nobody is ahead', async () => {
    fakeFetch({ [PATH]: () => json(200, status({ ahead: 0, nowNumber: 13 })) });
    const root = await open();
    expect(text(root.querySelector('[data-tile="ahead"]'))).toContain('أنت التالي');
  });

  it('called: «حان دورك» and the room to go to, as an alert', async () => {
    fakeFetch({
      [PATH]: () =>
        json(200, status({ state: 'called', ahead: null, expectedAt: null, nowNumber: 14 })),
    });
    const root = await open();
    const alert = root.querySelector('[role="alert"]');
    expect(text(alert)).toContain('حان دورك');
    expect(text(alert)).toContain('14');
    expect(text(alert)).toContain('توجّه إلى العيادة 3');
  });

  it('done and cancelled', async () => {
    fakeFetch({ [PATH]: () => json(200, status({ state: 'done', ahead: null })) });
    let root = await open();
    expect(text(root)).toContain('انتهى دورك');
    await page?.unmount();
    fakeFetch({ [PATH]: () => json(200, status({ state: 'cancelled', ahead: null })) });
    root = await open();
    expect(text(root)).toContain('تم إلغاء هذا الدور');
  });

  it('expired (410) and unknown (404) read as an expired link, with no phone', async () => {
    fakeFetch({ [PATH]: () => error(410, 'expired') });
    let root = await open();
    expect(text(root)).toContain('انتهت صلاحية الرابط');
    expect(text(root)).not.toContain('اتصال بالعيادة');
    await page?.unmount();
    fakeFetch({ [PATH]: () => error(404, 'not_found') });
    root = await open();
    expect(text(root)).toContain('انتهت صلاحية الرابط');
  });

  it('not synced: an offline ticket the server does not know yet', async () => {
    fakeFetch({ [PATH]: () => error(404, 'not_synced') });
    const root = await open();
    expect(text(root)).toContain('لم تتم المزامنة بعد');
    expect(text(root)).toContain('رقمك على التذكرة صالح في الصالة');
  });

  it('a ticket printed «مؤقت» and synced since says so', async () => {
    fakeFetch({ [PATH]: () => json(200, status({ provisionalOrigin: true })) });
    const root = await open();
    expect(text(root)).toContain('رقمك من تذكرة «مؤقت»');
  });

  it('offers the clinic’s phone, and nothing without one', async () => {
    fakeFetch({ [PATH]: () => json(200, status()) });
    let root = await open();
    const call = root.querySelector('a[href^="tel:"]');
    expect(call?.getAttribute('href')).toBe('tel:+963212223344');
    expect(text(call)).toContain('اتصال بالعيادة');
    await page?.unmount();
    fakeFetch({ [PATH]: () => json(200, status({ clinicPhone: null })) });
    root = await open();
    expect(root.querySelector('a[href^="tel:"]')).toBeNull();
  });
});

describe('QR page: refresh', () => {
  it('reads again every refreshSeconds and shows the new numbers', async () => {
    let n = 12;
    const api = fakeFetch({ [PATH]: () => json(200, status({ nowNumber: n })) });
    const root = await open();
    expect(text(root.querySelector('[data-tile="now"]'))).toContain('12');
    n = 13;
    await advance(19_000);
    expect(api.calls).toHaveLength(1);
    await advance(1_000);
    expect(api.calls).toHaveLength(2);
    expect(text(root.querySelector('[data-tile="now"]'))).toContain('13');
  });

  it('«تحديث» reads at once', async () => {
    const api = fakeFetch({ [PATH]: () => json(200, status()) });
    const root = await open();
    const button = [...root.querySelectorAll('button')].find((b) => text(b).includes('تحديث'));
    expect(button).toBeDefined();
    button?.click();
    await settle();
    expect(api.calls).toHaveLength(2);
  });

  it('a failed update keeps the last numbers with their time and retries', async () => {
    let fail = false;
    const api = fakeFetch({
      [PATH]: () => (fail ? Promise.reject(new TypeError('offline')) : json(200, status())),
    });
    const root = await open();
    fail = true;
    await advance(20_000);
    const all = text(root);
    expect(all).toContain('تعذّر التحديث');
    // The numbers of 10:40 (Damascus) are still shown.
    expect(all).toContain('10:40');
    expect(text(root.querySelector('[data-tile="mine"]'))).toContain('14');
    fail = false;
    await advance(20_000);
    expect(api.calls).toHaveLength(3);
    expect(text(root)).not.toContain('تعذّر التحديث');
  });

  it('429 reads as a failed update, not an expired link', async () => {
    let limited = false;
    fakeFetch({ [PATH]: () => (limited ? error(429, 'rate_limited') : json(200, status())) });
    const root = await open();
    limited = true;
    await advance(20_000);
    expect(text(root)).toContain('تعذّر التحديث');
    expect(text(root)).not.toContain('انتهت صلاحية الرابط');
  });

  it('stops reading once the link expires or the turn is over', async () => {
    const api = fakeFetch({ [PATH]: () => error(410, 'expired') });
    await open();
    await advance(60_000);
    expect(api.calls).toHaveLength(1);
  });
});
