// Slice A-09-06 (spec A-09 "Offline"; the contract's `A09Delay`): a delay recorded without a network
// tells nobody; once it is on the server, who may send is offered to tell the patients.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { deleteStore } from '../src/offline/store.ts';
import {
  bodiesOf,
  buttonNamed,
  cardOf,
  closeBoard,
  dialog,
  hasButton,
  openBoard,
} from './a05-board-bench.tsx';
import { Q_SAMER, SAMER, samerCard, today } from './a05-board-support.ts';
import { atFixtureTime, banner, type OfflineBench, offlineApi, until } from './a05o-bench.tsx';
import { KEY } from './a05o-support.ts';
import { audience, SENDS } from './a09-reception-support.ts';
import { click, flush } from './render.tsx';
import { json } from './support.ts';

const DELAY = `/api/queue/${Q_SAMER}/delay`;
const offer = () => document.querySelector<HTMLElement>('[data-testid="untold-delay"]');

beforeEach(() => {
  atFixtureTime();
  sessionStorage.clear();
});
afterEach(async () => {
  await closeBoard();
  await deleteStore(KEY);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function openStored(keys = SENDS): Promise<OfflineBench> {
  const bench = offlineApi();
  const { session } = bench.api;
  if (session) {
    bench.api.session = {
      ...session,
      permissions: [...session.permissions, ...keys] as typeof session.permissions,
    };
  }
  bench.api.answers[`${DELAY}/audience`] = () => json(200, audience());
  bench.api.answers['/api/messaging/replies'] = () => json(200, { items: [] });
  // What the server answers once it has the delay (the board reads it again by its own signal).
  const card = samerCard();
  const delay = card.delay ? { ...card.delay, minutes: 30 } : null;
  bench.day.answer = () => json(200, today({ cards: [{ ...card, delay }] }));
  await openBoard(bench);
  await until(() => bench.api.calls.includes('GET /api/offline/snapshot'), 'the snapshot');
  await flush(150);
  return bench;
}

/** Records 30 minutes by `button` with the network cut, then brings it back. */
async function recordOffline(bench: OfflineBench, button: string) {
  await click(buttonNamed(cardOf(SAMER.name), 'تعديل التأخير'));
  await flush(400);
  await until(() => hasButton(dialog(), button), button);
  bench.net.cut = true;
  await click(buttonNamed(dialog(), button));
  await until(() => banner()?.dataset['state'] === 'offline', 'the offline banner');
  await flush(100);
}
async function reconnect(bench: OfflineBench) {
  bench.net.cut = false;
  window.dispatchEvent(new Event('online'));
  await until(() => banner()?.dataset['state'] === 'synced', '«متصل»');
  await flush(200);
}

it('offers to tell the patients once the delay is sent', async () => {
  const bench = await openStored();
  await recordOffline(bench, 'سجّل دون إبلاغ');
  expect(offer()).toBeNull();
  await reconnect(bench);
  await until(() => offer() !== null, 'the offer');
  await click(buttonNamed(offer() ?? document, 'أبلغ المرضى'));
  await flush(400);
  expect(bodiesOf(bench.api, `/queue/${Q_SAMER}/delay/audience`).at(-1)).toEqual({ minutes: 30 });
  expect(hasButton(dialog(), 'سجّل وأبلغ 3')).toBe(true);
});

it('is put aside by a press, and does not come back', async () => {
  const bench = await openStored();
  await recordOffline(bench, 'سجّل دون إبلاغ');
  await reconnect(bench);
  await until(() => offer() !== null, 'the offer');
  await click(buttonNamed(offer() ?? document, 'لا حاجة'));
  await flush(50);
  expect(offer()).toBeNull();
});

it('does not say that nobody was told when the answer was lost', async () => {
  const bench = await openStored();
  await recordOffline(bench, 'سجّل وأبلغ 3');
  await until(() => document.body.textContent.includes('قد يكون المرضى أُبلغوا'), 'the warning');
});

it('is not for a member who may not send', async () => {
  const bench = await openStored([]);
  await recordOffline(bench, 'سجّل التأخير');
  await reconnect(bench);
  expect(offer()).toBeNull();
});
