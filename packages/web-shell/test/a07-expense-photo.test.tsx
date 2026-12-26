// Slice A-07-14: the photo of an expense's paper as the owner approved `A07Extras` (2026-12-16; spec
// A-07 criterion 57; OD-196, gap 28): sent while the expense is written, never blocking it; opened
// from its line, or attached there later.
import { afterEach, describe, expect, it } from 'vitest';
import { chooseOption } from './a04-book-support.tsx';
import {
  BLIND_MOVES,
  CATEGORIES,
  closed,
  DRAWER,
  mine,
  SESSION_ID,
  STATIONERY,
  session,
} from './a06-drawer-support.ts';
import {
  billingApi,
  bodiesOf,
  buttonNamed,
  closePage,
  context,
  hasButton,
  ID,
  must,
  one,
  openPage,
  SHAHBA,
} from './a06-support.ts';
import { choose, until } from './a07-files-page.tsx';
import { fileServer, pdfOf } from './a07-files-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closePage);

const expense = must(BLIND_MOVES.find((m) => m.kind === 'expense'));
const PHOTO = { fileId: ID(60) };
const withPhoto = BLIND_MOVES.map((m) => (m === expense ? { ...m, photo: PHOTO } : m));
const EXPENSES = `/billing/sessions/${SESSION_ID}/expenses`;
const dialog = () => one('[role="dialog"]');

function drawer(answer = mine()) {
  const api = billingApi('receptionist');
  const server = fileServer();
  api.answers['/api/billing/sessions/mine'] = () => json(200, answer);
  api.answers['/api/billing/context'] = () =>
    json(200, context(SHAHBA, { expenseCategories: CATEGORIES }));
  api.answers[`/api${EXPENSES}`] = (body) =>
    json(201, {
      session: session(),
      movement: {
        ...expense,
        photo: (body as { photoFileId?: string }).photoFileId === undefined ? null : PHOTO,
      },
    });
  const { fetch } = api;
  api.fetch = async (request) => (await server.answer(request)) ?? fetch(request);
  return { api, server };
}

async function fill() {
  await click(buttonNamed(document, 'مصروف'));
  await type(field(dialog(), 'المبلغ'), '1500');
  await chooseOption(dialog(), 'الفئة', 'قرطاسية');
}

describe('with the expense', () => {
  it('is sent while the rest is written, and saved with it', async () => {
    const { api, server } = drawer();
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.before = async (call) => {
      if (call.endsWith('/commit')) await held;
      return undefined;
    };
    await openPage(api, DRAWER);
    await fill();
    expect(dialog().textContent).toContain('صورة الإيصال (اختياري)');
    await choose(dialog(), [pdfOf('receipt.pdf', 1, 2000)]);
    expect(buttonNamed(dialog(), 'ينتظر الصورة…').disabled).toBe(true);
    release();
    await until(() => hasButton(dialog(), 'حفظ المصروف'), 'the photo arrives');
    const [upload] = [...server.uploads.entries()];
    expect(upload?.[1].body).toMatchObject({ purpose: 'expense_photo' });
    expect(upload?.[1].body).not.toHaveProperty('patientId');
    await click(buttonNamed(dialog(), 'حفظ المصروف'));
    await flush(60);
    expect(bodiesOf(api, EXPENSES)).toEqual([
      {
        commandId: expect.any(String) as string,
        deviceTime: expect.any(String) as string,
        currency: 'SYP',
        amount: '150000',
        categoryId: STATIONERY,
        photoFileId: upload?.[0],
      },
    ]);
    expect(document.body.textContent).toContain('مع صورة الإيصال');
  });

  it('that did not arrive never blocks it', async () => {
    const { api, server } = drawer();
    server.before = (call) =>
      call === 'POST /files/uploads' ? errorAnswer(400, 'unsupported_type') : undefined;
    await openPage(api, DRAWER);
    await fill();
    await choose(dialog(), [pdfOf('receipt.pdf', 1, 2000)]);
    await until(() => hasButton(dialog(), 'احفظ دون الصورة'), 'the refusal');
    expect(one('[data-testid="expense-no-photo"]').textContent).toContain('لا توقف المصروف');
    await click(buttonNamed(dialog(), 'احفظ دون الصورة'));
    await flush(60);
    const [body] = bodiesOf(api, EXPENSES);
    expect(body).toMatchObject({ currency: 'SYP', amount: '150000', categoryId: STATIONERY });
    expect(body).not.toHaveProperty('photoFileId');
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it('taken off again leaves no trace of it', async () => {
    const { api, server } = drawer();
    await openPage(api, DRAWER);
    await fill();
    await choose(dialog(), [pdfOf('receipt.pdf', 1, 2000)]);
    await until(() => dialog().textContent.includes('رُفع'), 'the photo arrives');
    const remove = [...dialog().querySelectorAll('button')].find((b) =>
      b.getAttribute('aria-label')?.includes('receipt.pdf'),
    );
    await click(must(remove, 'remove'));
    await flush(40);
    expect(dialog().textContent).toContain('اختيار ملف');
    expect(server.uploads.size).toBe(0);
    await click(buttonNamed(dialog(), 'حفظ المصروف'));
    await flush(60);
    expect(bodiesOf(api, EXPENSES)[0]).not.toHaveProperty('photoFileId');
  });
});

describe('from the expense’s line', () => {
  it('opens by a link of its own, as what its bytes say it is', async () => {
    const { api } = drawer(mine({ movements: withPhoto }));
    api.answers[`/api/billing/movements/${expense.id}/photo/link`] = () =>
      json(200, { url: '/api/files/content/token', expiresAt: '2099-01-01T00:00:00.000Z' });
    api.answers['/api/files/content/token'] = () =>
      new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]));
    await openPage(api, DRAWER);
    await click(buttonNamed(document, 'الإيصال'));
    await until(() => dialog().querySelector('img') !== null, 'the picture');
    expect(api.calls.filter((c) => c.endsWith('/photo/link'))).toHaveLength(1);
  });

  it('is attached later while the drawer is open', async () => {
    const { api, server } = drawer();
    api.answers[`/api/billing/movements/${expense.id}/photo`] = () =>
      json(200, { ...expense, photo: PHOTO });
    await openPage(api, DRAWER);
    await click(buttonNamed(document, 'أرفق الإيصال'));
    expect(dialog().textContent).toContain('مصروف · قرطاسية · 1,500.00 ل.س');
    await choose(dialog(), [pdfOf('receipt.pdf', 1, 2000)]);
    await until(() => !buttonNamed(dialog(), 'حفظ الصورة').disabled, 'the photo arrives');
    await click(buttonNamed(dialog(), 'حفظ الصورة'));
    await flush(60);
    expect(bodiesOf(api, `/billing/movements/${expense.id}/photo`)).toEqual([
      { fileId: [...server.uploads.keys()][0] },
    ]);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it('a closed drawer shows a photo and takes none', async () => {
    await openPage(drawer(mine({ session: closed() })).api, DRAWER);
    expect(hasButton(document, 'أرفق الإيصال')).toBe(false);
    await closePage();
    await openPage(drawer(mine({ session: closed(), movements: withPhoto })).api, DRAWER);
    expect(hasButton(document, 'الإيصال')).toBe(true);
  });
});
