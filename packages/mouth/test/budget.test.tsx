// B-01a criterion 21: on the cheapest tablet, taken as this processor slowed four times, the mouth
// opens within 3 seconds and a press answers within 200 ms. The flat one is timed by the clock.
//
// The machines that run this have no graphics card: another process draws in its place, for seconds,
// and the page waits for it, which says nothing about a tablet. So the solid mouth is held to the
// processor time of the page itself (geometry, page, every call to the card), four times over. How
// long a real card takes is measured on the device (`tooSlow`), not here.
import { afterEach, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { rec } from './build.ts';
import { aimFlat, button, Page, pressSolid } from './mount.tsx';

const TABLET = 4;
const devtools = cdp() as unknown as {
  send: (method: string, params?: object) => Promise<unknown>;
};
const slow = (rate: number) => devtools.send('Emulation.setCPUThrottlingRate', { rate });
/** What the page's thread has worked so far, in milliseconds, without its waiting. */
const worked = async () => {
  const { metrics } = (await devtools.send('Performance.getMetrics')) as {
    metrics: { name: string; value: number }[];
  };
  const tasks = metrics.find((m) => m.name === 'TaskDuration');
  if (!tasks) throw new Error('the browser does not say how long the page worked');
  return tasks.value * 1000;
};
afterEach(async () => {
  await slow(1);
  await devtools.send('Performance.disable');
});
const RECORDS = [rec(16, 'caries', 'finding', ['O', 'M', 'D', 'B', 'L'])];
const pressed = (n: number) => button(n).getAttribute('aria-pressed') === 'true';

it('opens flat within 3 seconds, and answers a press within 200 ms', async () => {
  await slow(TABLET);
  const start = performance.now();
  await render(<Page drawing="flat" records={RECORDS} />);
  await new Promise(requestAnimationFrame);
  expect(performance.now() - start).toBeLessThan(3000);
  const press = aimFlat(16, 'O');
  const before = performance.now();
  press();
  await expect.poll(() => pressed(16), { interval: 5 }).toBe(true);
  await new Promise(requestAnimationFrame);
  expect(performance.now() - before).toBeLessThan(200);
});

it('opens solid within 3 seconds, and answers a press within 200 ms', async () => {
  // The part itself is on the device already, as after the first visit.
  await import('../src/solid/mouth-stage.ts');
  await devtools.send('Performance.enable', { timeDomain: 'threadTicks' });
  const start = await worked();
  await render(<Page drawing="solid" records={RECORDS} width={240} />);
  await expect
    .poll(() => document.querySelector('[data-ready]'), { timeout: 30_000, interval: 10 })
    .not.toBeNull();
  const opened = (await worked()) - start;
  // It did work, and the measure sees it.
  expect(opened).toBeGreaterThan(50);
  expect(opened * TABLET).toBeLessThan(3000);

  const before = await worked();
  pressSolid(16, 'O', 1);
  await expect.poll(() => pressed(16), { interval: 5 }).toBe(true);
  await new Promise(requestAnimationFrame);
  expect(((await worked()) - before) * TABLET).toBeLessThan(200);
});
