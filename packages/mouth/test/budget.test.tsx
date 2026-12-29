// B-01a criterion 21 with the processor slowed four times, as the cheapest tablet is: the mouth opens
// within 3 seconds and a press answers within 200 ms. The machines that run this have no graphics
// card: their processor draws in its place, for seconds, which says nothing about a tablet. So the
// solid mouth is measured without the drawing itself (`noCard`): all that the page's own code does,
// to the last call to the card. How long a real card takes is measured on the device (`tooSlow`).
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cdp } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { rec } from './build.ts';
import { aimFlat, button, Page, pressSolid } from './mount.tsx';

const slow = (rate: number) =>
  (cdp() as unknown as { send: (method: string, params: object) => Promise<unknown> }).send(
    'Emulation.setCPUThrottlingRate',
    { rate },
  );
beforeEach(() => slow(4));
afterEach(async () => {
  vi.restoreAllMocks();
  await slow(1);
});
/** The card is told everything and draws nothing. */
const noCard = () => {
  const gl = WebGL2RenderingContext.prototype;
  vi.spyOn(gl, 'drawElements').mockReturnValue(undefined);
  vi.spyOn(gl, 'drawArrays').mockReturnValue(undefined);
};
const RECORDS = [rec(16, 'caries', 'finding', ['O', 'M', 'D', 'B', 'L'])];
const pressed = (n: number) => button(n).getAttribute('aria-pressed') === 'true';
const isReady = () => document.querySelector('[data-ready]') !== null;

it('opens flat within 3 seconds, and answers a press within 200 ms', async () => {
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
  noCard();
  const start = performance.now();
  await render(<Page drawing="solid" records={RECORDS} width={240} />);
  await expect.poll(isReady, { timeout: 30_000, interval: 10 }).toBe(true);
  const opened = performance.now() - start;
  const before = performance.now();
  pressSolid(16, 'O', 1);
  await expect.poll(() => pressed(16), { interval: 5 }).toBe(true);
  const answered = performance.now() - before;

  expect(vi.mocked(WebGL2RenderingContext.prototype.drawElements)).toHaveBeenCalled();
  expect(opened).toBeLessThan(3000);
  expect(answered).toBeLessThan(200);
});
