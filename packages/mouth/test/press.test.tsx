// B-01a criterion 21 and the contract: both drawings take the same records and give the same presses.
import { SURFACES } from '@shifa/dental-chart';
import { expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { rec } from './build.ts';
import { button, canvas, Page, type Press, pressFlat, pressSolid } from './mount.tsx';

const SIDES = SURFACES.filter((s) => s !== 'V');
/** One of each kind, from every quarter. */
const TEETH = [16, 11, 13, 24, 27, 36, 33, 31, 45, 48];
/** Decay on every side, so that the solid mouth says where each side is. */
const RECORDS = TEETH.map((n) => rec(n, 'caries', 'finding', SIDES));
const ready = async () => {
  await expect
    .poll(() => document.querySelector('[data-ready]'), { timeout: 30_000 })
    .not.toBeNull();
};
/** On the way from the middle of the tooth past the dot of its side: the picture is seen at a slant, so
 * the side begins at another place on each tooth. */
const WAY = Array.from({ length: 18 }, (_, i) => i / 10);

it('gives the same tooth and side for a press on it, solid and flat', async () => {
  const given: Press[] = [];
  const page = await render(
    <Page drawing="solid" records={RECORDS} onPress={(p) => given.push(p)} />,
  );
  await ready();
  const solid = TEETH.flatMap((n) =>
    SIDES.map((s) => {
      given.length = 0;
      for (const far of WAY) pressSolid(n, s, far);
      return given.find((p) => p[0] === n && p[1] === s) ?? [n, 'not found'];
    }),
  );
  await page.unmount();
  given.length = 0;
  await render(<Page drawing="flat" records={RECORDS} onPress={(p) => given.push(p)} />);
  for (const n of TEETH) for (const s of SIDES) pressFlat(n, s);
  expect(given).toEqual(TEETH.flatMap((n) => SIDES.map((s) => [n, s])));
  expect(solid).toEqual(given);
});

it.each(['solid', 'flat'] as const)(
  'chooses by the number, an empty place too: %s',
  async (drawing) => {
    const presses: Press[] = [];
    const records = [rec(46, 'missing', 'finding')];
    await render(<Page drawing={drawing} records={records} onPress={(p) => presses.push(p)} />);
    if (drawing === 'solid') await ready();
    await userEvent.click(button(46));
    expect(presses).toEqual([[46, null]]);
    expect(button(46).getAttribute('aria-pressed')).toBe('true');
    expect(button(46).getAttribute('aria-label')).toBe(
      'السن 46، الرحى الأولى السفلية اليمنى، غير موجود',
    );
    if (drawing === 'solid') pressSolid(46, 'O', 1);
    else button(46).nextElementSibling?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(presses).toEqual([
      [46, null],
      [46, null],
    ]);
  },
);

it('takes a press on the enlarged solid tooth, on that tooth only', async () => {
  const presses: Press[] = [];
  await render(<Page drawing="solid" first={[16]} onPress={(p) => presses.push(p)} />);
  await ready();
  const lens = document.querySelector('.mouth-lens');
  await expect.poll(() => (lens as HTMLCanvasElement).width).toBeGreaterThan(100);
  const { x, y, width, height } = lens?.getBoundingClientRect() ?? new DOMRect();
  const at = (a: number, b: number) => ({ clientX: x + width * a, clientY: y + height * b });
  lens?.dispatchEvent(new MouseEvent('click', { bubbles: true, ...at(0.5, 0.5) }));
  lens?.dispatchEvent(new MouseEvent('click', { bubbles: true, ...at(0.5, 0.02) }));
  expect(presses).toEqual([[16, 'O']]);
  expect(canvas().getAttribute('aria-hidden')).toBe('true');
});
