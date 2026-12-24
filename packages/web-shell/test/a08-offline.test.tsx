// Slice A-08-08 on «الوصفة» (`A08Prescription` state `offline`; spec A-08 «Offline», criteria 5, 13–15): what
// is typed without a connection stays on the device, is said to be there, is checked against the
// alerts the page loaded, survives a closed tab, and is sent and checked again when the connection
// is back; and it is asked about at a sign-out, which leaves no draft on the device.
import 'fake-indexeddb/auto';
import { deleteDB } from 'idb';
import { afterEach, describe, expect, it } from 'vitest';
import { draftsName, openDeviceStore } from '../src/clinical/device/store.ts';
import { must } from './a03-support.ts';
import { goOffline } from './a04s-support.ts';
import { buttonNamed, closePage, openPage, routerOf } from './a05d-support.ts';
import { until } from './a06o-support.ts';
import { a07Api, VISIT_PAGE } from './a07-visit-support.ts';
import {
  ADVICE,
  bar,
  empty,
  lineAt,
  lineCount,
  open,
  option,
  page,
  part,
  saveState,
  search,
} from './a08-prescription-page.ts';
import {
  AMOXICILLIN,
  IBUPROFEN,
  line,
  PARACETAMOL,
  prescription,
  RX_API,
  RX_PAGE,
  type RxServer,
  rxServer,
} from './a08-prescription-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let online: (() => Promise<void>) | undefined;
let server: RxServer;
let answer: RxServer['api']['answers'][string] | undefined;

const { tenantId, userId } = must(a07Api().session, 'session');
const OWNER = { tenantId: tenantId ?? '', userId };
const question = () => document.querySelector<HTMLElement>('[role="alertdialog"]');
const typeAdvice = (words: string) => type(field(part('advice'), ADVICE), words);

/** The page, once the device keeps its draft. */
async function openKept(made: RxServer = rxServer()): Promise<void> {
  server = await open(made);
  await until(() => server.api.calls.includes('GET /api/me/device-key'), 'the key');
  await flush(200);
}
async function offline(): Promise<void> {
  answer = server.api.answers[RX_API];
  const lost = () => Promise.reject(new TypeError('Failed to fetch'));
  server.api.answers[RX_API] = lost;
  server.api.answers['/api/auth/session'] = lost;
  online = await goOffline();
}
async function back(): Promise<void> {
  if (answer) server.api.answers[RX_API] = answer;
  Reflect.deleteProperty(server.api.answers, '/api/auth/session');
  await online?.();
  online = undefined;
}
const add = async (words: string) => {
  await search(words);
  await click(option(words));
};

/** What the device holds of the member, opened as their page does. */
async function heldRows() {
  const raw = new Uint8Array(32);
  const { key } = (await (
    await server.api.fetch(new Request('http://shell.test/api/me/device-key'))
  ).json()) as { key: string };
  raw.set(Uint8Array.from(atob(key), (c) => c.charCodeAt(0)));
  const own = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const store = must(await openDeviceStore(OWNER, own), 'store');
  const rows = await store.writes.all();
  store.close();
  return rows;
}

afterEach(async () => {
  await online?.();
  online = undefined;
  await closePage();
  await deleteDB(draftsName(OWNER));
});

describe('lines typed without a connection', () => {
  it('are said to be on the device, and nothing is issued', async () => {
    await openKept();
    await offline();
    expect(page().textContent).toContain('الأسطر تُحفظ على هذا الجهاز وتُرسل وحدها');
    await typeAdvice('راحة');
    await flush(400);
    expect(saveState().textContent).toContain('محفوظة على الجهاز');
    expect(bar()).toContain('الإصدار يحتاج اتصالًا.');
    expect(await heldRows()).toMatchObject([
      { kind: 'prescription', draft: { content: { advice: 'راحة' } } },
    ]);
  });

  it('are checked on the device against the alerts it loaded, and say so', async () => {
    await openKept(empty());
    await offline();
    await search('amox');
    expect(option('Amoxicillin').textContent).toContain('حساسية');
    await click(option('Amoxicillin'));
    expect(lineAt(1).textContent).toContain('حساسية مسجّلة: بنسلين');
    expect(part('checks').textContent).toContain('على تنبيهات حُمّلت');
    await add('Paracetamol');
    expect(part('checks').textContent).toContain('لا تطابق مع حساسية بنسلين');
    // Back: the server's own check, over the lines it was sent.
    await back();
    await until(() => server.held.rx.lines.length === 2, 'the lines');
    await until(() => part('checks').textContent.includes('يُعاد عند الإصدار'), 'the check');
    expect(part('checks').textContent).not.toContain('على تنبيهات حُمّلت');
    expect(lineAt(1).textContent).toContain('حساسية مسجّلة: بنسلين');
  });

  it('survive a closed tab: the open page finds them, sends them and has them checked', async () => {
    await openKept(rxServer(prescription([line(1, PARACETAMOL)])));
    await offline();
    await add('Ibuprofen');
    await flush(400);
    await closePage();
    expect(server.held.rx.lines).toHaveLength(1);
    await back();
    await openPage(server.api, RX_PAGE);
    await until(() => server.held.rx.lines.length === 2, 'the line');
    await until(() => lineCount() === 2, 'it on the page');
    await until(() => saveState().dataset['state'] === 'saved', 'the save');
    await flush(400);
    expect(await heldRows()).toEqual([]);
  });

  it('go by themselves from another page, and are counted there until then', async () => {
    await openKept();
    await offline();
    await add('Amoxicillin');
    await flush(400);
    await click(must(part('bar').querySelector('a'), 'way back'));
    await until(() => routerOf().state.location.pathname === VISIT_PAGE, 'the visit');
    expect(question()).toBeNull();
    await until(() => document.body.textContent.includes('واحد بانتظار الإرسال'), 'the tray');
    await click(buttonNamed(document, 'واحد بانتظار الإرسال'));
    await flush(60);
    const row = must(document.querySelector('[data-testid="kept-row"]'), 'the row');
    expect(row.textContent).toContain('Amoxicillin');
    expect(row.querySelector('a')?.getAttribute('href')).toContain(RX_PAGE);
    await back();
    await until(() => server.held.rx.lines.length === 2, 'the line');
    await until(() => !document.body.textContent.includes('بانتظار الإرسال'), 'the tray to go');
    expect(await heldRows()).toEqual([]);
  });

  it('whose draft was issued elsewhere meanwhile are still there to be read, whole', async () => {
    await openKept();
    await offline();
    await add('Amoxicillin');
    await typeAdvice('سوائل دافئة');
    await flush(400);
    await click(must(part('bar').querySelector('a'), 'way back'));
    await until(() => routerOf().state.location.pathname === VISIT_PAGE, 'the visit');
    answer = () => errorAnswer(409, 'document_issued');
    await back();
    const stopped = 'واحد لم يُرسل وينتظر قرارك';
    await until(() => document.body.textContent.includes(stopped), 'the tray');
    await click(buttonNamed(document, stopped));
    await flush(60);
    const row = must(document.querySelector('[data-testid="kept-row"]'), 'the row');
    expect(row.textContent).toContain('انقل ما يلزم إلى وصفة جديدة');
    expect(row.textContent).toContain('Amoxicillin');
    expect(row.textContent).toContain('سوائل دافئة');
  });

  it('changed elsewhere meanwhile: both versions wait for the doctor', async () => {
    await openKept(rxServer(prescription([line(1, PARACETAMOL)])));
    await offline();
    await add('Ibuprofen');
    await flush(400);
    await closePage();
    server.held.rx = prescription([line(1, AMOXICILLIN)], { version: 7 });
    await back();
    await openPage(server.api, RX_PAGE);
    await until(() => document.querySelector('[data-testid="rx-stale"]') !== null, 'the choice');
    expect(part('stale').textContent).toContain('Ibuprofen');
    expect(part('stale').textContent).toContain('Amoxicillin');
    expect(server.held.rx.lines.map((l) => l.drug?.id)).toEqual([AMOXICILLIN.id]);
  });
});

describe('a sign-out', () => {
  const signOut = async () => {
    await click(buttonNamed(document, 'خروج'));
    await until(() => question() !== null, 'the question');
    return must(question(), 'question');
  };

  it('names the draft that waits, and leaves none once its member deletes it', async () => {
    await openKept();
    await offline();
    await add('Ibuprofen');
    await flush(400);
    const asked = await signOut();
    expect(asked.textContent).toContain('وصفة لم تُرسل');
    expect(asked.textContent).toContain(IBUPROFEN.nameLatin);
    await click(
      must(
        [...asked.querySelectorAll('button')].find((b) => b.textContent.includes('حذف')),
        'delete',
      ),
    );
    await flush(400);
    const sure = must(question(), 'the second question');
    expect(sure.textContent).toContain('أسطر وصفة');
    server.api.answers['/api/auth/sign-out'] = () => json(204, null);
    await click(must([...sure.querySelectorAll('button')].at(-1), 'sure'));
    await until(() => routerOf().state.location.pathname === '/sign-in', 'the way out');
    expect(await heldRows()).toEqual([]);
  });
});
