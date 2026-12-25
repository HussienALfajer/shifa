// «الصفحة العامة» and «الملصق» on the fake API (slice A-11a-03; spec A-11a criteria 42 to 44, 52, 61):
// what is missing before publishing, the address chosen once, the doctors with their price and what
// is hidden, stopping and publishing again, the poster, and who may not. The answers parse with the
// contracts.
import {
  Branch,
  OnlineRule,
  PublicPage,
  PublicPageDoctor,
  PublicPageFigures,
  PublicPoster,
} from '@shifa/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chooseOption } from './a04-book-support.tsx';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  openPage,
} from './a05d-support.ts';
import {
  a11Bench,
  draftPage,
  HIDDEN_RULE,
  listing,
  onlineRule,
  POSTER_PAGE,
  PUBLIC_PAGE,
  pageDoctor,
  placed,
  publicPage,
  QUEUE_RULE,
} from './a11-page-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer } from './support.ts';

const said = () => document.querySelector('main')?.textContent ?? '';

afterEach(async () => {
  await closePage();
  vi.restoreAllMocks();
});

describe('the answers parse with the contracts', () => {
  it('the page, a doctor, the rules and a branch', async () => {
    expect(PublicPage.safeParse(publicPage()).error).toBeUndefined();
    expect(PublicPage.safeParse(draftPage()).error).toBeUndefined();
    expect(PublicPageDoctor.safeParse(pageDoctor()).error).toBeUndefined();
    for (const rule of [onlineRule(), QUEUE_RULE, HIDDEN_RULE])
      expect(OnlineRule.safeParse(rule).error).toBeUndefined();
    expect(Branch.safeParse(placed()).error).toBeUndefined();
    const { answers } = a11Bench().api;
    const read = async (path: string) =>
      (await answers[path]?.(undefined, new URL(`http://x${path}`)))?.json() as Promise<unknown>;
    expect(
      PublicPageFigures.safeParse(await read('/api/public-page/figures')).error,
    ).toBeUndefined();
    expect(PublicPoster.safeParse(await read('/api/public-page/poster')).error).toBeUndefined();
  });
});

describe('before the first publishing', () => {
  it('names what is missing, with the way to it, and does not publish', async () => {
    const page = draftPage();
    page.checks = page.checks.map((c) => ({ ...c, ok: c.key !== 'public_phone' }));
    await openPage(a11Bench('owner', { page }).api, PUBLIC_PAGE);
    expect(said()).toContain('بقي شيء واحد من أربعة');
    expect(document.querySelector(`a[href="/branches/${placed().id}/place"]`)).not.toBeNull();
    await type(field(document.body, 'الاسم بالإنكليزية'), 'najjar');
    await flush(700);
    expect(buttonNamed(document, 'انشر الصفحة').disabled).toBe(true);
    expect(said()).toContain('أكمل ما ينقص أولًا.');
  });

  it('refuses a shape and a taken name, offers free ones, and publishes the one chosen', async () => {
    const bench = a11Bench('owner', { page: draftPage(), taken: ['najjar'] });
    await openPage(bench.api, PUBLIC_PAGE);
    const name = () => field(document.body, 'الاسم بالإنكليزية');
    await type(name(), 'naj--jar');
    await flush(700);
    expect(bodiesOf(bench.api, '/public-page/address/check')).toHaveLength(0);
    expect(buttonNamed(document, 'انشر الصفحة').disabled).toBe(true);
    await type(name(), 'najjar');
    await flush(1200);
    expect(said()).toContain('هذا الاسم لعيادة أخرى.');
    expect(buttonNamed(document, 'انشر الصفحة').disabled).toBe(true);
    await click(buttonNamed(document, 'najjar-clinic'));
    await flush(1200);
    expect(said()).toContain('هذا الاسم متاح.');
    await click(buttonNamed(document, 'انشر الصفحة'));
    expect(dialog().textContent).toContain('وفيها طبيبان.');
    expect(bodiesOf(bench.api, '/public-page/publish')).toHaveLength(0);
    await click(buttonNamed(dialog(), 'انشر'));
    await flush(80);
    expect(noDialog()).toBe(true);
    expect(bodiesOf(bench.api, '/public-page/publish')).toEqual([
      expect.objectContaining({ address: 'najjar-clinic', expectVersion: 0 }),
    ]);
    expect(said()).toContain('نُشرت الصفحة.');
    expect(said()).toContain('najjar-clinic.shifa.example');
  });
});

describe('a published page', () => {
  it('shows the address, the figures and each doctor', async () => {
    await openPage(a11Bench().api, PUBLIC_PAGE);
    expect(said()).toContain('najjar.shifa.example');
    expect(said()).toContain('412');
    expect(document.querySelectorAll('[data-testid="page-doctor"]')).toHaveLength(3);
    expect(document.querySelector('a[href="https://najjar.shifa.example"]')).not.toBeNull();
    await click(buttonNamed(document, 'سبب عدم الظهور: د. منى زيدان'));
    expect(dialog().textContent).toContain('توثيق الحساب قيد المراجعة');
  });

  it('saves a price at once and keeps the old one when it is stale', async () => {
    const bench = a11Bench();
    await openPage(bench.api, PUBLIC_PAGE);
    const row = () =>
      document.querySelectorAll<HTMLElement>('[data-testid="page-doctor"]')[0] ?? document.body;
    await chooseOption(row(), 'السعر المعروض', 'السعر في العيادة');
    const path = `/public-page/doctors/${pageDoctor().memberId}/fee`;
    expect(bodiesOf(bench.api, path)).toEqual([
      expect.objectContaining({ serviceId: null, expectVersion: 4 }),
    ]);
    bench.page = { ...bench.page, version: 9 };
    await chooseOption(row(), 'السعر المعروض', 'المعاينة');
    expect(said()).toContain('تغيّر هذا للتو من جهاز آخر.');
  });

  it('hides a photo or a text, asked in words', async () => {
    const bench = a11Bench();
    await openPage(bench.api, PUBLIC_PAGE);
    await click(buttonNamed(document, 'أخفِ صورة أو نصًا: د. سامر حداد'));
    const boxes = dialog().querySelectorAll('[role="checkbox"]');
    expect(dialog().textContent).toContain('طب الأسرة منذ 2010.');
    if (boxes[0]) await click(boxes[0]);
    await click(buttonNamed(dialog(), 'احفظ الاختيار'));
    await flush(60);
    expect(bodiesOf(bench.api, `/public-page/doctors/${pageDoctor().memberId}/hidden`)).toEqual([
      expect.objectContaining({ photo: true, text: false }),
    ]);
    expect(said()).toContain('الصورة مخفية');
  });

  it('stops after asking with what stays, and publishes again', async () => {
    const bench = a11Bench('owner', { page: publicPage({ onlineBookings: 11 }) });
    await openPage(bench.api, PUBLIC_PAGE);
    await click(buttonNamed(document, 'أوقف الصفحة'));
    expect(dialog().textContent).toContain('11 موعدًا محجوزًا');
    await click(buttonNamed(dialog(), 'أوقف الصفحة'));
    await flush(60);
    expect(said()).toContain('الصفحة متوقفة الآن.');
    await click(buttonNamed(document, 'انشرها من جديد'));
    await flush(60);
    // The address was chosen once: it is not sent again.
    expect(bodiesOf(bench.api, '/public-page/publish')[0]).not.toHaveProperty('address');
    expect(said()).toContain('نُشرت الصفحة.');
  });

  it('a lost answer keeps the dialog, and the same command is sent again', async () => {
    const bench = a11Bench();
    const answer = bench.api.answers['/api/public-page/stop'];
    bench.api.answers['/api/public-page/stop'] = () => Promise.reject(new TypeError('network'));
    await openPage(bench.api, PUBLIC_PAGE);
    await click(buttonNamed(document, 'أوقف الصفحة'));
    await click(buttonNamed(dialog(), 'أوقف الصفحة'));
    await flush(60);
    expect(dialog().textContent).toContain('لم يصل الرد.');
    if (answer) bench.api.answers['/api/public-page/stop'] = answer;
    await click(buttonNamed(dialog(), 'أوقف الصفحة'));
    await flush(60);
    const [first, second] = bodiesOf(bench.api, '/public-page/stop') as { commandId: string }[];
    expect(second?.commandId).toBe(first?.commandId);
    expect(noDialog()).toBe(true);
  });
});

describe('who may not', () => {
  it('a receptionist reads that it is the owner’s', async () => {
    const bench = a11Bench('reception');
    await openPage(bench.api, PUBLIC_PAGE);
    expect(said()).toContain('الصفحة العامة لمالك العيادة');
    expect(bench.api.requested.some((u) => u.includes('/public-page'))).toBe(false);
  });

  it('a support session reads and changes nothing', async () => {
    await openPage(a11Bench('support').api, PUBLIC_PAGE);
    expect(said()).toContain('دخول الدعم: للقراءة فقط');
    expect(buttonNamed(document, 'أوقف الصفحة').disabled).toBe(true);
  });
});

describe('the poster', () => {
  it('is the clinic’s page, or one doctor’s, in two sizes', async () => {
    await openPage(a11Bench().api, POSTER_PAGE);
    const frame = () => document.querySelector('iframe')?.getAttribute('srcdoc') ?? '';
    expect(frame()).toContain('najjar.shifa.example');
    expect(hasButton(document, 'اطبع')).toBe(true);
    await chooseOption(document.body, 'الملصق', 'د. سامر حداد');
    expect(frame()).toContain('najjar.shifa.example/dr-1');
  });

  it('waits for the first publishing', async () => {
    const bench = a11Bench('owner', { page: draftPage() });
    bench.api.answers['/api/public-page/poster'] = () => errorAnswer(409, 'not_published');
    await openPage(bench.api, POSTER_PAGE);
    expect(said()).toContain('انشر الصفحة أولًا');
    expect(hasButton(document, 'اطبع')).toBe(false);
  });
});

it('a listing lacks what is named', () => {
  expect(listing({ agreed: null }).listed).toBe(false);
});
