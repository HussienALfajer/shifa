// Slice B-02-10, «نصوص الموافقات» of the clinic (spec B-02c criteria 1–3; design/screens/dental-plans/texts*):
// which text each kind has, writing a new version of it, reading the ones before, and putting it away.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import {
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
  routerOf,
} from './a05d-support.ts';
import { a07Api, a07Session } from './a07-visit-support.ts';
import { DENTIST, pressIn } from './b01-teeth-support.ts';
import { FakeConsents, type Kind, withConsents, wordsOf } from './b02-consents-server.ts';
import { asks, inAsk, online } from './b02-consents-support.ts';
import { seen } from './b02-plans-support.ts';
import { click, field, flush, type } from './render.tsx';

const PAGE = '/settings/consent-texts';
beforeEach(() => {
  localStorage.clear();
  online(true);
});
afterEach(async () => {
  await closePage();
  online(true);
});

async function open(
  server = new FakeConsents(),
  { path = PAGE, keys = ['clinical.notes.view'] as string[] } = {},
) {
  const api = withConsents(a07Api('doctor'), server);
  const session = a07Session('doctor');
  const others = session.permissions.filter((p) => !p.startsWith('clinical.'));
  api.session = { ...session, permissions: [...others, ...keys] };
  await openPage(api, path);
  await flush(120);
  return { api, server };
}
const row = (kind: Kind) => one(`[data-testid="consent-text-${kind}"]`);
const words = (kind: Kind) => seen(row(kind).textContent);
const page = () => seen(one('main').textContent);
const inRow = async (kind: Kind, name: string) => {
  await pressIn(row(kind), name);
  await flush(60);
};
const typeIn = (label: string, value: string) => type(field(dialog(), label), value);
const LABELS = [
  ...['ما الذي سنفعله', 'لماذا', 'ما قد يحدث بعده', 'حلول أخرى', 'إن لم تفعل شيئًا'],
] as const;

describe('the list', () => {
  it('says of each kind whose text is in use, and that Shifa’s are not open yet', async () => {
    const server = new FakeConsents({ kinds: ['extraction'] });
    await open(server);
    expect(page()).toContain('نصوص شفاء لم تُفتح بعد');
    expect(words('extraction')).toContain('نص العيادة، نسخة 1');
    expect(words('implant')).toContain('لا نص');
    expect(hasButton(row('extraction'), 'عدّله: قلع')).toBe(true);
    expect(hasButton(row('implant'), 'اكتب نص العيادة: زرع')).toBe(true);
  });

  it('shows Shifa’s once it was reviewed, to be read as the patient reads it', async () => {
    const server = new FakeConsents({ kinds: [] });
    server.textOf('extraction').shifa = wordsOf('extraction', {
      source: 'shifa',
      version: '2026.1',
    });
    await open(server);
    expect(page()).not.toContain('نصوص شفاء لم تُفتح بعد');
    expect(words('extraction')).toContain('نص شفاء، راجعه طبيب ومحامٍ');
    await inRow('extraction', 'اقرأ النص: قلع');
    for (const said of ['نسخة 2026.1', 'ما سنفعله extraction', 'تورم', 'إقرار extraction'])
      expect(asks()).toContain(said);
  });

  it('is only read by who may not write it', async () => {
    const server = new FakeConsents();
    server.mayWriteTexts = false;
    await open(server);
    expect(page()).toContain('يكتب هذه النصوص صاحب العيادة أو طبيب الأسنان');
    expect(hasButton(row('extraction'), 'عدّله: قلع')).toBe(false);
    expect(hasButton(row('extraction'), 'النسخ السابقة: قلع')).toBe(true);
  });

  it('is not opened for who reads no record, and nothing is asked of the server', async () => {
    const { api } = await open(new FakeConsents(), { keys: [] });
    expect(page()).toContain('لا يحق لك فتح نصوص الموافقات');
    expect(api.calls).not.toContain('GET /api/clinical/consent-texts');
  });

  it('needs a connection to write, and says so', async () => {
    await open();
    online(false);
    await flush(40);
    expect(page()).toContain('حفظ نص يحتاج اتصالًا.');
    expect(buttonNamed(row('extraction'), 'عدّله: قلع').disabled).toBe(true);
  });
});

describe('writing', () => {
  it('the first text needs every part, and says what is missing', async () => {
    const server = new FakeConsents({ kinds: [] });
    await open(server);
    await inRow('implant', 'اكتب نص العيادة: زرع');
    expect(asks()).toContain('لا تراجع شفاء نص العيادة');
    expect(asks()).toContain('اكتب كل الأقسام قبل الحفظ.');
    expect(buttonNamed(dialog(), 'احفظ النص').disabled).toBe(true);
    for (const label of LABELS) await typeIn(label, `قول ${label}`);
    await inAsk('احفظ النص');
    expect(server.bodies('/implant')).toMatchObject([
      {
        ...{ expectVersion: 0, title: 'موافقة على زرع' },
        parts: { what: 'قول ما الذي سنفعله', without: 'قول إن لم تفعل شيئًا' },
      },
    ]);
    expect(noDialog()).toBe(true);
    expect(page()).toContain('حُفظ نص «زرع»، نسخة 1');
    expect(words('implant')).toContain('نص العيادة، نسخة 1');
  });

  it('a change is a new version, seen first as the patient reads it', async () => {
    const server = new FakeConsents();
    await open(server);
    await inRow('extraction', 'عدّله: قلع');
    expect(asks()).toContain('يُحفظ كنسخة 2');
    await typeIn('لماذا', 'فائدة أخرى');
    await inAsk('كما يقرؤه المريض');
    expect(asks()).toContain('فائدة أخرى');
    expect(dialog().querySelector('textarea')).toBeNull();
    await inAsk('عد إلى الكتابة');
    expect(field(dialog(), 'لماذا').value).toBe('فائدة أخرى');
    await inAsk('احفظ النسخة 2');
    expect(words('extraction')).toContain('نص العيادة، نسخة 2');
    await inRow('extraction', 'النسخ السابقة: قلع');
    expect(asks()).toContain('لا تُحذف نسخة');
    expect(asks()).toContain(`${DENTIST}، 03/12/2026 · لم يوقّع عليها أحد`);
    await inAsk('اقرأ النص: نسخة 1');
    expect(asks()).toContain('الفائدة extraction');
    expect(asks()).not.toContain('فائدة أخرى');
  });

  it('a lost answer: pressed again it is one version', async () => {
    const server = new FakeConsents();
    await open(server);
    await inRow('extraction', 'عدّله: قلع');
    await typeIn('لماذا', 'فائدة أخرى');
    server.loses = 1;
    await inAsk('احفظ النسخة 2');
    expect(asks()).toContain('لم يصل الجواب');
    await inAsk('احفظ النسخة 2');
    expect(server.textOf('extraction').versions).toHaveLength(2);
  });

  it('a colleague was faster: nothing is overwritten, and what was typed stays to be copied', async () => {
    const server = new FakeConsents();
    await open(server);
    await inRow('extraction', 'عدّله: قلع');
    await typeIn('لماذا', 'فائدة أخرى');
    server.textOf('extraction').revision = 7;
    await inAsk('احفظ النسخة 2');
    expect(asks()).toContain('حفظ زميل نسخة أخرى');
    expect(field(dialog(), 'لماذا').value).toBe('فائدة أخرى');
    expect(buttonNamed(dialog(), 'احفظ النسخة 2').disabled).toBe(true);
    expect(server.textOf('extraction').versions).toHaveLength(1);
  });

  it('is not left without asking, by «إلغاء» or by another page', async () => {
    await open();
    await inRow('extraction', 'عدّله: قلع');
    await typeIn('لماذا', 'فائدة أخرى');
    await inAsk('إلغاء');
    const asked = () => must(document.querySelector('[role="alertdialog"]'), 'the question');
    expect(asked().textContent).toContain('مغادرة الصفحة دون حفظ؟');
    await click(buttonNamed(asked(), 'البقاء'));
    await flush(60);
    expect(field(dialog(), 'لماذا').value).toBe('فائدة أخرى');
    void routerOf().navigate({ to: '/' });
    await flush(80);
    expect(asked().textContent).toContain('مغادرة الصفحة دون حفظ؟');
    await click(buttonNamed(asked(), 'غادر دون حفظ'));
    await flush(80);
    expect(routerOf().state.location.pathname).toBe('/');
  });
});

describe('putting it away', () => {
  it('leaves the kind without a text, and every version to be read', async () => {
    const server = new FakeConsents();
    await open(server);
    await inRow('extraction', 'النسخ السابقة: قلع');
    await inAsk('أرشف هذا النص');
    expect(server.bodies('/archive')).toMatchObject([{ expectVersion: 1 }]);
    expect(page()).toContain('أُرشف نص «قلع»');
    expect(words('extraction')).toContain('لا نص');
    expect(words('extraction')).toContain('نص العيادة مؤرشف');
    expect(hasButton(row('extraction'), 'النسخ السابقة: قلع')).toBe(true);
    // What was written before is where the next one begins.
    await inRow('extraction', 'اكتب نص العيادة: قلع');
    expect(field(dialog(), 'لماذا').value).toBe('الفائدة extraction');
  });
});

it('`?kind=` opens the text a consent waited for, once', async () => {
  await open(new FakeConsents({ kinds: [] }), { path: `${PAGE}?kind=implant` });
  expect(asks()).toContain('نص العيادة: زرع');
  await inAsk('إلغاء');
  expect(routerOf().state.location.href).toBe(PAGE);
  expect(noDialog()).toBe(true);
});
