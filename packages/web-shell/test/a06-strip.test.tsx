// Slice A-06-10: «أسعار اليوم» as one line on «الدور اليوم» (`A06Rates`, strip variant; spec A-06
// criteria 5–7): the active branch's rates for whoever holds `billing.view`, «التفاصيل» to
// «الحسابات», the brick line and «أدخل سعر اليوم» with none today, and an error that leaves the
// board working. Without `billing.view` the board neither shows nor reads it.
import { afterEach, describe, expect, it } from 'vitest';
import { BRANCH } from './a04-support.ts';
import { boardApi, closeBoard, openBoard, routerOf } from './a05-board-bench.tsx';
import { a05Session } from './a05-board-support.ts';
import {
  ACCOUNTANT,
  buttonNamed,
  context,
  hasButton,
  noneToday,
  ratesNow,
  requestsTo,
} from './a06-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closeBoard);

/** The board of a receptionist who holds `billing.view` (and the rates key when `manage`). */
function stripBoard(manage = false) {
  const bench = boardApi('reception');
  const session = a05Session('reception');
  bench.api.session = {
    ...session,
    permissions: [
      ...session.permissions,
      'billing.view',
      ...(manage ? ['billing.rates.manage'] : []),
    ],
  };
  bench.api.answers['/api/billing/rates/now'] = () => json(200, ratesNow({ branchId: BRANCH }));
  bench.api.answers['/api/billing/context'] = () => json(200, context(BRANCH));
  return bench;
}

const strip = () => document.querySelector<HTMLElement>('[data-slot="rate-strip"]');

describe('the strip on «الدور اليوم»', () => {
  it('reads the board’s branch and shows each rate, its time and author', async () => {
    const bench = stripBoard();
    await openBoard(bench);
    expect(requestsTo(bench.api, '/billing/rates/now')).toEqual([
      `/api/billing/rates/now?branchId=${BRANCH}`,
    ]);
    const line = strip()?.textContent ?? '';
    expect(line).toContain('لكل دولار:');
    expect(line).toContain('145.25');
    expect(line).toContain('ل.س');
    expect(line).toContain('41.80');
    expect(line).toContain(`من 09:05 · ${ACCOUNTANT}`);
    expect(strip()?.getAttribute('data-state')).toBe('fresh');
  });

  it('goes to «الحسابات» on «التفاصيل»', async () => {
    await openBoard(stripBoard());
    await click(buttonNamed(document.body, 'التفاصيل'));
    await flush(60);
    expect(routerOf().state.location.pathname).toBe('/billing');
  });

  it('strikes the rates through with none today, «أدخل سعر اليوم» for the rates key only', async () => {
    const bench = stripBoard(true);
    bench.api.answers['/api/billing/rates/now'] = () =>
      json(200, { ...noneToday(), branchId: BRANCH });
    await openBoard(bench);
    expect(strip()?.getAttribute('data-state')).toBe('none');
    expect(strip()?.querySelectorAll('s')).toHaveLength(2);
    expect(strip()?.textContent).toContain('آخر سعر أمس 17:40');
    await click(buttonNamed(document.body, 'أدخل سعر اليوم'));
    await flush(60);
    expect(routerOf().state.location.pathname).toBe('/billing/rates');
    await closeBoard();
    const plain = stripBoard();
    plain.api.answers['/api/billing/rates/now'] = () =>
      json(200, { ...noneToday(), branchId: BRANCH });
    await openBoard(plain);
    expect(hasButton(document.body, 'أدخل سعر اليوم')).toBe(false);
  });

  it('keeps the board working when the rates do not load', async () => {
    const bench = stripBoard();
    bench.api.answers['/api/billing/rates/now'] = () => errorAnswer(500, 'internal');
    await openBoard(bench);
    expect(strip()).toBeNull();
    expect(document.body.textContent).toContain(
      'الدور يعمل. الدفع بغير الدولار ينتظر الأسعار؛ أعد المحاولة بعد قليل.',
    );
    expect(document.querySelectorAll('[data-slot="queue-card"]')).toHaveLength(2);
  });

  it('is absent, and not read, without billing.view', async () => {
    const bench = boardApi('reception');
    await openBoard(bench);
    expect(strip()).toBeNull();
    expect(requestsTo(bench.api, '/billing/rates/now')).toEqual([]);
  });
});
