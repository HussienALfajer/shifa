// Slice B-02-10, a consent that is kept (spec B-02c criteria 8, 10, 15, 16; design/screens/dental-plans/view,
// view-paper, view-withdrawn, view-cancelled, consent-withdraw, consent-cancel): what it says, and what may
// still happen to it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fullDate, todayIn } from '../src/appointments/time.ts';
import { must } from './a03-support.ts';
import { ZONE } from './a04-support.ts';
import {
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  queriesOf,
  routerOf,
} from './a05d-support.ts';
import { VISIT_PAGE } from './a07-visit-support.ts';
import { documentApi, documentView, HEAD, printer } from './a08-documents-support.ts';
import { pressIn } from './b01-teeth-support.ts';
import { consent, FakeConsents, need, signed } from './b02-consents-server.ts';
import { asks, inCard, online, openConsents, scrolling } from './b02-consents-support.ts';
import { seen } from './b02-plans-support.ts';
import { field, flush, type } from './render.tsx';
import { json } from './support.ts';

let tray: ReturnType<typeof printer>;
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  online(true);
  scrolling();
  tray = printer();
});
afterEach(async () => {
  await closePage();
  online(true);
  tray.restore();
  vi.unstubAllGlobals();
});

describe('one that is kept', () => {
  const kept = signed();
  const today = todayIn(ZONE);
  /** `said`: how its row stands, where it is not beside a treatment. */
  const open = async (own = kept, said = '') => {
    const server = new FakeConsents({
      needs:
        own.state === 'signed' ? [need({ word: 'signed', on: own.on, consentId: own.id })] : [],
      consents: [own],
    });
    const api = await openConsents(server);
    api.answers[documentApi()] = () => json(200, documentView(HEAD));
    await inCard(`افتحها: قلع، 18${said}`);
    await flush(120);
    return { server, api };
  };
  const viewer = () => seen(one('[data-testid="consent-viewer"]').textContent);
  /** The dialog over the viewer. */
  const over = () => must([...document.querySelectorAll('[role="dialog"]')].at(-1), 'a dialog');

  it('opens with its paper, who signed it, when, and until when it stands', async () => {
    const { api } = await open();
    expect(asks()).toContain('الموافقة 2026-000077');
    for (const words of ['قلع', '03/12/2026', 'بحضور', '02/06/2027'])
      expect(viewer()).toContain(words);
    expect(api.calls.filter((c) => c === `GET /api/clinical/consents/${kept.id}`)).toHaveLength(1);
    expect(hasButton(dialog(), 'اطبع نسخة')).toBe(true);
  });

  it('a mother’s signature says whose it is', async () => {
    await open(signed({ signedBy: { name: 'أم تجربة', relation: 'mother', whyNotPatient: null } }));
    expect(viewer()).toContain('أم تجربة (الأم)');
  });

  it('is taken back with its day and reason, and stays', async () => {
    const { server } = await open();
    await pressIn(dialog(), 'سجّل سحب الموافقة');
    await flush(40);
    await type(field(over() as HTMLElement, 'السبب'), 'غيّر رأيه');
    await pressIn(over(), 'سجّل السحب');
    await flush(120);
    expect(server.bodies('/withdraw')).toMatchObject([{ on: today, reason: 'غيّر رأيه' }]);
    expect(viewer()).toContain(`سُجّل السحب بتاريخ ${fullDate(today)}`);
    expect(hasButton(dialog(), 'سجّل سحب الموافقة')).toBe(false);
  });

  it('is cancelled only with a reason', async () => {
    const { server } = await open();
    await pressIn(dialog(), 'ألغ الموافقة لخطأ فيها');
    await flush(40);
    expect(buttonNamed(over(), 'ألغ الموافقة').disabled).toBe(true);
    await type(field(over() as HTMLElement, 'السبب'), 'وقّع مريض آخر');
    await pressIn(over(), 'ألغ الموافقة');
    await flush(120);
    expect(server.bodies('/cancel')).toMatchObject([{ reason: 'وقّع مريض آخر' }]);
    expect(viewer()).toContain('أُلغيت بتاريخ 03/12/2026: وقّع مريض آخر');
  });

  it('changed on another device: it is read again, and nothing is overwritten', async () => {
    const { server } = await open();
    await pressIn(dialog(), 'سجّل سحب الموافقة');
    await flush(40);
    server.consents = [{ ...kept, version: 9, state: 'cancelled', allowed: [], reason: 'خطأ' }];
    await pressIn(over(), 'سجّل السحب');
    await flush(120);
    expect(asks()).toContain('تغيّرت هذه الموافقة قبل لحظات');
    expect(asks()).toContain('ملغاة');
  });

  it('one whose photo was hidden covers nothing, and says so', async () => {
    await open(
      signed({
        state: 'on_paper',
        signedBy: null,
        signedAt: null,
        photoId: null,
        on: '2026-12-01',
      }),
      '، أُخفيت صورة الورقة',
    );
    expect(viewer()).toContain('أُخفيت صورة هذه الورقة من السجل');
  });

  it('a refusal that nobody signed has no paper', async () => {
    await open(
      consent({ state: 'refused', on: '2026-12-01', reason: 'لا يريد', allowed: ['cancel'] }),
      '، رفضها المريض',
    );
    expect(viewer()).toContain('رفض مسجّل دون توقيع');
    expect(viewer()).toContain('قال المريض: «لا يريد»');
  });

  it('closed, nothing of it is left behind in an address', async () => {
    await open();
    await pressIn(dialog(), 'إغلاق');
    expect(noDialog()).toBe(true);
    expect(routerOf().state.location.href).toBe(VISIT_PAGE);
    // Ids alone name what is cached.
    const keys = JSON.stringify(
      queriesOf()
        .getQueryCache()
        .getAll()
        .map((q) => q.queryKey),
    );
    expect(keys).not.toContain('قلع');
  });
});
