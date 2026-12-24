// Slice A-08-06: what becomes of a prescription's draft on its page (spec A-08 criterion 5; the states
// `stale`, `offline` of `A08Prescription`): two versions wait for a choice, words typed without a
// connection are said not to be saved and are never left without a question, and each way there is
// no draft has its own page.
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { goOffline } from './a04s-support.ts';
import { at } from './a05-board-support.ts';
import {
  buttonNamed,
  closePage,
  dialog,
  noDialog,
  one,
  openPage,
  routerOf,
} from './a05d-support.ts';
import { until } from './a06o-support.ts';
import { VISIT_PAGE } from './a07-visit-support.ts';
import {
  ADVICE,
  open,
  option,
  page,
  part,
  savedNow,
  saveState,
  search,
} from './a08-prescription-page.ts';
import {
  EYE_DROPS,
  IBUPROFEN,
  line,
  PARACETAMOL,
  prescription,
  RX_API,
  RX_PAGE,
  rxPage,
  rxServer,
} from './a08-prescription-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let online: (() => Promise<void>) | null = null;
afterEach(async () => {
  await online?.();
  online = null;
  await closePage();
});

const typeAdvice = (words: string) => type(field(part('advice'), ADVICE), words);
const leave = () => click(must(part('bar').querySelector('a'), 'way back'));
const atVisit = () => until(() => routerOf().state.location.pathname === VISIT_PAGE, 'the visit');

describe('changed on another device', () => {
  const clash = async () => {
    const server = await open(rxServer(prescription([line(1, PARACETAMOL)])));
    server.held.rx = prescription([line(1, PARACETAMOL), line(3, IBUPROFEN)], {
      version: 5,
      updatedAt: at('10:47'),
    });
    await typeAdvice('راحة');
    await until(() => document.querySelector('[data-testid="rx-stale"]') !== null, 'the question');
    return server;
  };

  it('shows both versions, and the one kept is saved', async () => {
    const { held } = await clash();
    expect(one('[data-testid="stale-mine"]').textContent).toContain('راحة');
    expect(one('[data-testid="stale-saved"]').textContent).toContain('في المحفوظ فقط');
    expect(document.querySelector('[data-testid="drug-search"]')).toBeNull();
    await click(buttonNamed(document, 'أبقِ أسطري'));
    await savedNow();
    expect(held.rx.lines).toHaveLength(1);
    expect(held.rx.advice).toBe('راحة');
  });

  it('or both together', async () => {
    const { held } = await clash();
    await click(buttonNamed(document, 'اجمعهما'));
    await savedNow();
    expect(held.rx.lines).toHaveLength(2);
    expect(held.rx.advice).toBe('راحة');
  });
});

describe('the connection', () => {
  it('lost: what is typed is said not to be saved, and goes when it is back', async () => {
    const server = await open();
    online = await goOffline();
    await typeAdvice('راحة');
    expect(page().textContent).toContain('أبقِ هذه الصفحة مفتوحة');
    expect(saveState().textContent).toContain('لم تُحفظ بعد: غير متصل');
    await search('para');
    // The favourites are at hand, and nothing is said of the allergy.
    expect(option('Paracetamol').textContent).not.toContain('حساسية');
    expect(server.api.calls.filter((c) => c.includes('drugs/search'))).toHaveLength(0);
    await online();
    online = null;
    await savedNow();
    expect(server.held.rx.advice).toBe('راحة');
  });

  it('leaving with words that did not arrive asks first', async () => {
    const server = await open();
    server.api.answers[RX_API] = () => Promise.reject(new TypeError('Failed to fetch'));
    online = await goOffline();
    await typeAdvice('راحة');
    await leave();
    await flush(60);
    expect(dialog().textContent).toContain('مغادرة الوصفة قبل حفظها؟');
    await click(buttonNamed(dialog(), 'البقاء في الوصفة'));
    expect(routerOf().state.location.pathname).toBe(RX_PAGE);
    await leave();
    await flush(60);
    await click(buttonNamed(dialog(), 'غادر دون حفظ'));
    await atVisit();
  });

  it('leaving with all that is typed on its way saves it and asks nothing', async () => {
    const server = await open();
    await typeAdvice('راحة');
    await leave();
    await atVisit();
    expect(noDialog()).toBe(true);
    expect(server.held.rx.advice).toBe('راحة');
  });
});

describe('no draft to show', () => {
  const openWith = async (answer: () => Response) => {
    const server = rxServer();
    server.api.answers[RX_API] = answer;
    await openPage(server.api, RX_PAGE);
    await flush(60);
    return document.body.textContent;
  };
  const issued = () => errorAnswer(409, 'document_issued', { documentId: IBUPROFEN.id });

  it('issued meanwhile, deleted, not allowed, or no answer: each says so', async () => {
    expect(await openWith(issued)).toContain('صدرت هذه الوصفة');
    await closePage();
    expect(await openWith(() => errorAnswer(404, 'not_found'))).toContain('لا وصفة هنا');
    await closePage();
    expect(await openWith(() => errorAnswer(403, 'forbidden'))).toContain('الوصفة للطبيب');
    await closePage();
    expect(await openWith(() => errorAnswer(500, 'internal_error'))).toContain('تعذّر فتح الوصفة');
  });

  it('a draft of another visit is not this address’s', async () => {
    const other = rxPage(prescription([], { visitId: EYE_DROPS.id }));
    expect(await openWith(() => json(200, other))).toContain('لا وصفة هنا');
  });

  it('issued on another device while typing: the words stay to be copied', async () => {
    const server = await open();
    server.api.answers[RX_API] = issued;
    await typeAdvice('راحة');
    await until(() => saveState().dataset['state'] === 'refused', 'the refusal');
    expect(page().textContent).toContain('انسخ ما تحتاجه قبل المغادرة');
    expect(part('advice').textContent).toContain('راحة');
    expect(document.querySelector('[data-testid="drug-search"]')).toBeNull();
  });
});
