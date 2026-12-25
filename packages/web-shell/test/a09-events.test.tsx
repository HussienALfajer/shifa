// «الرسائل والتذكيرات» with its editor, and «الملصق والبطاقة» (slice A-09-05; drawings `A09Events`,
// `A09Poster`; spec A-09 criteria 1, 5, 6, 15, 50, 51).
import { ORIGINAL_WORDINGS, wordingFault } from '@shifa/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
} from './a05d-support.ts';
import { printer } from './a08-documents-support.ts';
import { a09Api, CLINIC_NAME, events, ORIGINAL, POSTER, wordings } from './a09-support.ts';
import { click, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

const PAGE = '/settings/messages';
const SETUP = ['messages.setup.manage'];
const WORDINGS = '/messaging/events/reminder/wordings';

afterEach(async () => {
  await closePage();
  vi.unstubAllGlobals();
});

const words = () => document.body.textContent;
const row = (event: string) => one(`[data-event="${event}"]`);
const turn = (event: string) => one('[role="switch"]', row(event));

describe('the clinic’s messages (criteria 1, 6)', () => {
  it('lists the nine with their switches; moved and cancelled have none', async () => {
    await openPage(a09Api('owner', SETUP), PAGE);
    expect(document.querySelectorAll('[data-event]')).toHaveLength(9);
    expect(row('moved').textContent).toContain('دائمًا');
    expect(row('moved').querySelector('[role="switch"]')).toBeNull();
    expect(turn('reminder').getAttribute('aria-checked')).toBe('true');
    expect(turn('reminder_soon').getAttribute('aria-checked')).toBe('false');
    expect(words()).toContain('لا يُرسل شيء بين 21:00 و08:00');
  });

  it('switching one on goes at once, with the version read', async () => {
    const api = a09Api('owner', SETUP);
    api.answers['/api/messaging/events/reminder_soon'] = () =>
      json(200, { ...events(), items: events().items.map((i) => ({ ...i, on: true })) });
    await openPage(api, PAGE);
    expect(document.querySelector('[data-step="soon"]')).toBeNull();
    await click(turn('reminder_soon'));
    await flush(30);
    expect(bodiesOf(api, '/messaging/events/reminder_soon')).toEqual([
      { commandId: expect.any(String) as string, on: true, expectVersion: 5 },
    ]);
    expect(turn('reminder_soon').getAttribute('aria-checked')).toBe('true');
    // «ماذا يصل المريض» follows the switches.
    expect(document.querySelector('[data-step="soon"]')).not.toBeNull();
  });

  it('switching off one with messages waiting says how many are dropped first', async () => {
    const api = a09Api('owner', SETUP);
    api.answers['/api/messaging/events/reminder'] = () =>
      json(200, { ...events({}, 0), items: events().items.map((i) => ({ ...i, on: false })) });
    await openPage(api, PAGE);
    await click(turn('reminder'));
    expect(dialog().textContent).toContain('4');
    expect(bodiesOf(api, '/messaging/events/reminder')).toHaveLength(0);
    await click(buttonNamed(dialog(), 'أوقفها'));
    await flush(30);
    expect(noDialog()).toBe(true);
    expect(words()).toContain('أُوقف «تذكير قبل الموعد بيوم».');
  });

  it('a list changed elsewhere is read again and says so', async () => {
    const api = a09Api('owner', SETUP);
    api.answers['/api/messaging/events/booked'] = () => errorAnswer(409, 'stale');
    await openPage(api, PAGE);
    const reads = () => api.calls.filter((c) => c === 'GET /api/messaging/events').length;
    const before = reads();
    await click(turn('booked'));
    await flush(30);
    expect(words()).toContain('تغيّرت الحالة في مكان آخر');
    expect(reads()).toBe(before + 1);
  });

  it('says what the switches do while no number is linked, or it does not send', async () => {
    const api = a09Api('owner', SETUP);
    api.answers['/api/messaging/events'] = () => json(200, events({ whatsapp: 'not_linked' }));
    await openPage(api, PAGE);
    expect(words()).toContain('لم يُربط واتساب بعد.');
    await closePage();
    api.answers['/api/messaging/events'] = () => json(200, events({ whatsapp: 'paused' }));
    await openPage(api, PAGE);
    expect(words()).toContain('الإرسال التلقائي متوقف الآن.');
  });

  it('is for who sets the messages up: a member gets it from the settings, others are told', async () => {
    await openPage(a09Api('reception', SETUP), PAGE);
    expect(document.querySelectorAll('[data-event]')).toHaveLength(9);
    expect(one('nav a[href="/settings/messages"]').textContent).toContain('إعدادات');
    await closePage();
    const api = a09Api('reception');
    await openPage(api, PAGE);
    expect(words()).toContain('هذه الصفحة لمن يدير الرسائل');
    expect(api.calls).not.toContain('GET /api/messaging/events');
  });

  it('a support session reads and changes nothing', async () => {
    await openPage(a09Api('support', SETUP), PAGE);
    expect(turn('reminder').hasAttribute('data-disabled')).toBe(true);
    await click(buttonNamed(document, 'نصوص «تذكير قبل الموعد بيوم»'));
    await flush(30);
    expect(hasButton(dialog(), 'احفظ')).toBe(false);
  });
});

describe('the wordings (criterion 5)', () => {
  const area = () => one('textarea', dialog()) as HTMLTextAreaElement;
  const write = (value: string) => type(area() as unknown as HTMLInputElement, value);
  const save = () => buttonNamed(dialog(), 'احفظ');

  async function open(api: FakeApi = a09Api('owner', SETUP)) {
    await openPage(api, PAGE);
    await click(buttonNamed(document, 'نصوص «تذكير قبل الموعد بيوم»'));
    await flush(30);
    return api;
  }

  it('shows each with its sample as the patient reads it', async () => {
    await open();
    expect(area().value).toBe(ORIGINAL[0]);
    expect(dialog().textContent).toContain('ريم');
    expect(dialog().textContent).toContain(CLINIC_NAME);
    expect(save().disabled).toBe(true);
    await click(buttonNamed(dialog(), 'الصيغة 2'));
    expect(area().value).toBe(ORIGINAL[1]);
  });

  it.each([
    ['نص بلا حقول', 'ينقص النص:'],
    [`${ORIGINAL_WORDINGS.reminder[0] ?? ''} www.example.com`, 'احذف الرابط'],
    [`${ORIGINAL_WORDINGS.reminder[0] ?? ''} {السعر}`, 'كلمة لا تعرفها شفاء'],
  ])('refuses what the server’s own function refuses: %s', async (wording, says) => {
    const api = await open();
    expect(wordingFault('reminder', wording)).not.toBeNull();
    await write(wording);
    expect(dialog().textContent).toContain(says);
    expect(save().disabled).toBe(true);
    // The chip of the form at fault says so, from any other form.
    await click(buttonNamed(dialog(), 'الصيغة 2'));
    expect(hasButton(dialog(), 'الصيغة 1، فيها ما يمنع الحفظ')).toBe(true);
    expect(save().disabled).toBe(true);
    expect(bodiesOf(api, WORDINGS)).toHaveLength(0);
  });

  it('puts a missing field back with its button, and saves with the version read', async () => {
    const api = await open();
    const [first = '', ...others] = ORIGINAL;
    const saved = wordings({ items: [first, ...others], version: 1 });
    api.answers[`/api${WORDINGS}`] = () => json(200, saved);
    await write(first.replace('{الاسم}', ''));
    expect(save().disabled).toBe(true);
    area().setSelectionRange(0, 0);
    await click(buttonNamed(dialog(), 'الاسم *'));
    expect(area().value).toContain('{الاسم}');
    await click(save());
    await flush(30);
    const [body] = bodiesOf(api, WORDINGS) as { items: string[]; expectVersion: number }[];
    expect(body?.expectVersion).toBe(0);
    expect(body?.items).toHaveLength(ORIGINAL.length);
    expect(body?.items.every((i) => wordingFault('reminder', i) === null)).toBe(true);
    expect(dialog().textContent).toContain('حُفظت الصيغ.');
  });

  it('asks before what was typed is lost, and keeps it', async () => {
    await open();
    const mine = `${ORIGINAL[0] ?? ''} شكرًا.`;
    await write(mine);
    await click(buttonNamed(dialog(), 'إغلاق'));
    expect(dialog().textContent).toContain('تغلق دون حفظ؟');
    await click(buttonNamed(dialog(), 'أكمل الكتابة'));
    expect(area().value).toBe(mine);
    await click(buttonNamed(dialog(), 'إلغاء'));
    await click(buttonNamed(dialog(), 'أغلق دون حفظ'));
    expect(noDialog()).toBe(true);
  });

  it('brings Shifa’s own back after a question', async () => {
    const api = a09Api('owner', SETUP);
    const own = ORIGINAL.map((w) => `${w} شكرًا.`);
    api.answers[`/api${WORDINGS}`] = () => json(200, wordings({ items: own, version: 3 }));
    api.answers[`/api${WORDINGS}/restore`] = () => json(200, wordings({ version: 4 }));
    await open(api);
    await click(buttonNamed(dialog(), 'أعد نصوص شفاء'));
    await click(buttonNamed(dialog(), 'أعد الأصلية'));
    await flush(30);
    expect(bodiesOf(api, `${WORDINGS}/restore`)).toMatchObject([{ expectVersion: 3 }]);
    expect(area().value).toBe(ORIGINAL[0]);
    expect(dialog().textContent).toContain('عادت نصوص شفاء.');
  });
});

describe('the poster and the card (criteria 15, 50, 51)', () => {
  const POSTER_PAGE = '/settings/whatsapp/poster';

  it('prints the size chosen, and shows the card', async () => {
    const tray = printer();
    try {
      await openPage(a09Api('reception', ['messages.view']), POSTER_PAGE);
      await click(buttonNamed(document, 'A5 لطاولة الاستقبال'));
      await click(buttonNamed(document, 'اطبع'));
      await flush(100);
      expect(tray.papers).toHaveLength(1);
      expect(tray.papers[0]).toContain(CLINIC_NAME);
      expect(tray.papers[0]).toMatch(/a5/i);
      expect(words()).toContain('أُرسل إلى الطابعة.');
      await click(buttonNamed(document, 'البطاقة التي يعرضها الاستقبال'));
      expect(dialog().querySelector('[aria-label="رمز مراسلة العيادة"]')).not.toBeNull();
      expect(dialog().textContent).toContain(POSTER.keyword);
    } finally {
      tray.restore();
    }
  });

  it('waits for a linked number, and sends the owner to link it', async () => {
    const api = a09Api();
    api.answers['/api/messaging/opt-in'] = () => errorAnswer(409, 'not_linked');
    await openPage(api, POSTER_PAGE);
    expect(words()).toContain('اربط رقم العيادة أولًا');
    expect(document.querySelector('main a[href="/settings/whatsapp"]')).not.toBeNull();
  });

  it('never shows the clinic’s number to a support session', async () => {
    const api = a09Api('support');
    await openPage(api, POSTER_PAGE);
    expect(words()).toContain('الملصق لا يظهر في دخول الدعم');
    expect(api.calls).not.toContain('GET /api/messaging/opt-in');
  });
});
