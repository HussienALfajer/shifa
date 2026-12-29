// B-01a criterion 21 and the contract: both drawings take the same records and give the same presses.
import { SURFACES } from '@shifa/dental-chart';
import { expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { adult, child, rec } from './build.ts';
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
const WAY = Array.from({ length: 30 }, (_, i) => i / 10);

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
  expect(given.map(String)).toEqual(TEETH.flatMap((n) => SIDES.map((s) => `${String(n)},${s}`)));
  expect(solid.map(String)).toEqual(given.map(String));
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

/** Where the solid mouth shows that a place is empty. */
const pressGap = (n: number) => {
  const mark = button(n).closest('.mouth-place')?.parentElement?.querySelector('[data-dot="O"]');
  const { x, y, width, height } = mark?.getBoundingClientRect() ?? new DOMRect();
  const at = { clientX: x + width / 2, clientY: y + height / 2 };
  canvas().dispatchEvent(new MouseEvent('click', { bubbles: true, ...at }));
};
it.each([
  ['permanent', adult, [42, 41, 31, 32, 12, 11, 21, 22]],
  ['milk', child, [82, 81, 71, 72, 52, 51, 61, 62]],
] as const)(
  'gives the empty place that was pressed, not its neighbour: %s',
  async (_, teeth, gone) => {
    const presses: Press[] = [];
    const records = gone.map((n) => rec(n, 'missing', 'finding'));
    await render(
      <Page drawing="solid" teeth={teeth} records={records} onPress={(p) => presses.push(p)} />,
    );
    await ready();
    for (const n of gone) pressGap(n);
    expect(presses).toEqual(gone.map((n) => [n, null]));
  },
);

it('takes a press through what lies over a flat tooth', async () => {
  const presses: Press[] = [];
  const records = [
    rec(16, 'crown'),
    rec(26, 'crown', 'planned'),
    rec(26, 'root_canal', 'planned'),
    rec(47, 'root_canal'),
    rec(48, 'extracted', 'planned'),
    rec(36, 'implant'),
  ];
  await render(<Page drawing="flat" records={records} onPress={(p) => presses.push(p)} />);
  const teeth = [16, 26, 47, 48];
  for (const n of teeth) for (const s of SIDES) pressFlat(n, s);
  expect(presses).toEqual(teeth.flatMap((n) => SIDES.map((s) => [n, s])));
  // An implant without its crown has no sides, as on the solid mouth.
  expect(button(36).closest('.mouth-tooth')?.querySelector('[data-surface]')).toBeNull();
});

it('has the gum of records that came while the solid mouth was built', async () => {
  const late = [rec(16, 'implant'), rec(11, 'extracted'), rec(36, 'implant')];
  const seen: string[] = [];
  // Early parts of the time that opening takes here, most of which goes to the colours: the gum of the
  // one jaw is laid, and the other's is not.
  let whole = 0;
  for (const part of [null, 0.02, 0.04, 0.06, 0.08, 0.1]) {
    const start = performance.now();
    const page = await render(
      <Page drawing="solid" first={[16]} records={part === null ? late : []} />,
    );
    if (part !== null) {
      await new Promise((go) => setTimeout(go, whole * part));
      await page.rerender(<Page drawing="solid" first={[16]} records={late} />);
    }
    await ready();
    whole ||= performance.now() - start;

    // The picture on the enlarged tooth's canvas can be read; the mouth's own is cleared once shown.
    const lens = () => document.querySelector<HTMLCanvasElement>('.mouth-lens');
    await expect.poll(() => lens()?.width ?? 0).toBeGreaterThan(100);
    await new Promise((go) => setTimeout(go, 1500));
    seen.push(lens()?.toDataURL() ?? '');
    await page.unmount();
  }
  expect(seen.map((s) => s === seen[0])).toEqual(seen.map(() => true));
}, 90_000);
