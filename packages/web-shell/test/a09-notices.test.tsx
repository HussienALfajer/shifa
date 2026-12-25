// Slice A-09-06: the bell and «الإشعارات», as the owner approved `A09Bell` on 2026-12-24 (spec A-09
// criterion 43): what each notice says and where it leads, reading one and all, a reply somebody dealt
// with, and who has no bell.
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { joinBus } from '../src/realtime/bus.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  noDialog,
  one,
  openPage,
  routerOf,
} from './a05d-support.ts';
import { type Notice, notice, receptionApi, WHO } from './a09-reception-support.ts';
import { ago, ahead, ID } from './a09-support.ts';
import { click, flush } from './render.tsx';
import { type FakeApi, json } from './support.ts';

const COUNT = '/api/me/notices/count';

afterEach(async () => {
  await closePage();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function openBell(items: Notice[], api: FakeApi = receptionApi()) {
  let unread = items.filter((n) => n.readAt === null).length;
  let shown = items;
  api.answers['/api/me/notices'] = () => json(200, { items: shown, nextCursor: null });
  api.answers[COUNT] = () => json(200, { unread });
  api.answers['/api/me/notices/read'] = (body) => {
    const ids = (body as { ids?: string[] }).ids;
    shown = shown.map((n) =>
      ids === undefined || ids.includes(n.id) ? { ...n, readAt: ago(0) } : n,
    );
    unread = shown.filter((n) => n.readAt === null).length;
    return json(200, { unread });
  };
  await openPage(api, '/messages');
  await click(one('[data-slot="notice-bell"] button'));
  await flush(80);
  return api;
}
const panel = () => one('[data-testid="notices"]');
const linkNamed = (name: string) => {
  const found = [...panel().querySelectorAll('a')].find((a) => a.textContent.includes(name));
  if (!found) throw new Error(`no link ${name}`);
  return found;
};

describe('the bell (A09Bell)', () => {
  it('says each kind, and leads where it is dealt with', async () => {
    const api = await openBell([
      notice(80),
      notice(81, { kind: 'unclear_reply', count: 3, subject: null }),
      notice(82, {
        kind: 'tasks_due',
        count: 4,
        subject: {
          appointmentId: ID(87),
          patientName: null,
          doctorName: null,
          startsAt: ahead(50),
        },
      }),
      notice(83, { kind: 'whatsapp_paused', branchId: null, subject: null, at: ago(3000) }),
      notice(84, { kind: 'whatsapp_unlinked', branchId: null, subject: null, at: ago(3000) }),
      notice(85, { kind: 'whatsapp_unseen', branchId: null, subject: null, at: ago(3000) }),
    ]);
    const said = panel().textContent;
    expect(said).toContain(`طلب إلغاء موعد: ${WHO.display}`);
    expect(said).toContain('3 ردود غير محددة');
    expect(said).toContain('4 رسائل اقترب وقتها');
    expect(said).toContain('أُوقف واتساب العيادة 24 ساعة');
    expect(said).toContain('انفكّ ربط واتساب العيادة');
    expect(said).toContain('لم يظهر هاتف العيادة منذ أيام');
    expect(said).toContain('قبل ذلك');
    // No name in an address.
    for (const a of panel().querySelectorAll('a')) {
      expect(a.getAttribute('href')).toMatch(
        /^\/(appointments|queue|messages|settings\/whatsapp)$/,
      );
    }
    await click(linkNamed('افتح القائمة'));
    await flush(60);
    expect(routerOf().state.location.pathname).toBe('/messages');
    expect(bodiesOf(api, '/me/notices/read')).toEqual([{ ids: [ID(82)] }]);
    expect(document.querySelector('[data-testid="notices"]')).toBeNull();
  });

  it('says what patients did online and a doctor’s verification (A-11a-04)', async () => {
    const own = { branchId: null, subject: null };
    await openBell([
      notice(80, { kind: 'online_booking' }),
      notice(81, { kind: 'booking_request', count: 3, subject: null }),
      notice(82, { kind: 'online_move' }),
      notice(83, { kind: 'online_cancel', count: 2, subject: null }),
      notice(84, { kind: 'verification_decided', ...own }),
      notice(85, { kind: 'licence_ending', ...own }),
    ]);
    const said = panel().textContent;
    expect(said).toContain(`حجز جديد من الإنترنت: ${WHO.display}`);
    expect(said).toContain('3 طلبات حجز تنتظر الموافقة');
    expect(said).toContain(`المريض نقل موعده: ${WHO.display}`);
    expect(said).toContain('موعدان ألغاهما المرضى');
    expect(said).toContain('صدر القرار في طلب توثيقك');
    expect(said).toContain('اقترب انتهاء ترخيصك');
    const hrefs = [...panel().querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual([
      '/appointments',
      '/appointments/requests',
      '/appointments',
      '/appointments',
      '/account/verification',
      '/account/verification',
    ]);
  });

  it('opens the appointment of one reply where the member stands', async () => {
    const api = await openBell([notice(80)]);
    await click(linkNamed('افتح الموعد'));
    await flush(80);
    expect(api.calls).toContain(`GET /api/appointments/${ID(85)}`);
    expect(routerOf().state.location.pathname).toBe('/messages');
  });

  it('reads all up to the newest shown', async () => {
    const api = await openBell([notice(80), notice(81)]);
    await click(buttonNamed(panel(), 'علّمها كلها مقروءة'));
    await flush(80);
    expect(bodiesOf(api, '/me/notices/read')).toEqual([{ upTo: ID(80) }]);
    expect(panel().textContent).not.toContain('علّمها كلها مقروءة');
  });

  it('reads again once the page hears: what came before its connection was told to nobody', async () => {
    const api = receptionApi();
    let unread = 0;
    api.answers[COUNT] = () => json(200, { unread });
    await openPage(api, '/messages');
    const page = joinBus();
    try {
      await flush(40);
      const bell = one('[data-slot="notice-bell"] button');
      expect(bell.getAttribute('aria-label')).not.toContain('1');
      unread = 1;
      act(() => {
        page.setLive(true);
      });
      await flush(80);
      expect(bell.getAttribute('aria-label')).toContain('1');
    } finally {
      act(() => {
        page.leave();
      });
    }
  });

  it('says who dealt with a reply', async () => {
    await openBell([notice(80, { handledBy: WHO.display })]);
    expect(panel().textContent).toContain(`عالجه ${WHO.display}`);
  });

  it('closes with Escape, and says when it is empty', async () => {
    await openBell([]);
    expect(panel().textContent).toContain('لا إشعارات');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await flush(40);
    expect(noDialog()).toBe(true);
  });

  it('is drawn for a doctor who sends nothing: their verification is told there (A-11a)', async () => {
    const api = receptionApi('doctor', []);
    await openPage(api, '/account');
    expect(document.querySelector('[data-slot="notice-bell"]')).not.toBeNull();
    expect(api.calls).toContain(`GET ${COUNT}`);
  });

  it.each([['a support session', 'support' as const, ['messages.send', 'clinic.settings.manage']]])(
    'is not drawn for %s',
    async (_, role, keys) => {
      const api = receptionApi(role, keys);
      await openPage(api, '/account');
      expect(document.querySelector('[data-slot="notice-bell"]')).toBeNull();
      expect(api.calls).not.toContain(`GET ${COUNT}`);
    },
  );
});
