// Slice A-06-13 checkpoint 2 (drawing `A06Balance` `offline`; contract row «الحساب» offline): when
// the chart's balance read gets no answer, the card keeps the last figures with «دون اتصال · آخر
// مزامنة» and the drawn callout, and paying from it waits for the connection.
import { afterEach, describe, expect, it } from 'vitest';
import { balanceCard, CHART_PATH, chartApi } from './a06-account-support.ts';
import { buttonNamed, closePage, openPage, routerOf } from './a06-support.ts';
import { until } from './a06o-support.ts';
import { flush } from './render.tsx';

afterEach(async () => {
  await closePage();
});

describe('«الحساب» offline', () => {
  it('keeps the last balance with its time and the drawn callout', async () => {
    let cut = false;
    const api = chartApi('receptionist');
    const real = api.fetch;
    api.fetch = async (request) => {
      if (cut && new URL(request.url).pathname.endsWith('/balance')) {
        throw new TypeError('Failed to fetch');
      }
      return real(request);
    };
    await openPage(api, CHART_PATH);
    await until(() => balanceCard().textContent.includes('دفع الكل'), 'the balance');
    cut = true;
    await routerOf().navigate({ to: '/billing' });
    await flush(100);
    routerOf().history.push(CHART_PATH);
    await flush();
    await until(
      () => document.querySelector('[data-kind="balance-offline"]') !== null,
      'the offline card',
    );
    const text = balanceCard().textContent;
    expect(text).toContain('دون اتصال · آخر مزامنة');
    expect(text).toContain('ما دُفع على أجهزة أخرى بعدها لا يظهر هنا حتى يعود الاتصال.');
    expect(buttonNamed(balanceCard(), 'دفع الكل، الأقدم أولًا').disabled).toBe(true);
  });
});
