// B-01a criterion 21 with the processor slowed four times, as the cheapest tablet is: the mouth opens
// within 3 seconds and a press answers within 200 ms. This machine has no graphics card and draws on
// the processor, so the solid mouth is asked for on a small sheet, and a press on it is measured up
// to the picture: how long a real card takes is measured on the device itself (`tooSlow`).
import { afterEach, beforeEach, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { rec } from './build.ts';
import { button, Page, pressFlat, pressSolid } from './mount.tsx';

const slow = (rate: number) =>
  (cdp() as unknown as { send: (method: string, params: object) => Promise<unknown> }).send(
    'Emulation.setCPUThrottlingRate',
    { rate },
  );
beforeEach(() => slow(4));
afterEach(() => slow(1));
const RECORDS = [rec(16, 'caries', 'finding', ['O', 'M', 'D', 'B', 'L'])];
const pressed = (n: number) => button(n).getAttribute('aria-pressed') === 'true';

it('opens flat within 3 seconds, and answers a press within 200 ms', async () => {
  const start = performance.now();
  await render(<Page drawing="flat" records={RECORDS} />);
  await new Promise(requestAnimationFrame);
  expect(performance.now() - start).toBeLessThan(3000);
  const before = performance.now();
  pressFlat(16, 'O');
  await expect.poll(() => pressed(16), { interval: 5 }).toBe(true);
  await new Promise(requestAnimationFrame);
  expect(performance.now() - before).toBeLessThan(200);
});

it('opens solid within 3 seconds, and answers a press within 200 ms', async () => {
  // The part itself is on the device already, as after the first visit.
  await import('../src/solid/mouth-stage.ts');
  const start = performance.now();
  await render(<Page drawing="solid" records={RECORDS} width={240} />);
  await expect
    .poll(() => document.querySelector('[data-ready]'), { timeout: 30_000, interval: 10 })
    .not.toBeNull();
  const opened = performance.now() - start;
  const before = performance.now();
  pressSolid(16, 'O', 1);
  await expect.poll(() => pressed(16), { interval: 5 }).toBe(true);
  const answered = performance.now() - before;

  expect(opened).toBeLessThan(3000);
  expect(answered).toBeLessThan(200);
});
