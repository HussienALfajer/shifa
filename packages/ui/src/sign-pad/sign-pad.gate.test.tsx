// SignPad (slice B-02-03) in Arabic RTL and English LTR: a press and a move leave a stroke in the
// box's own units whatever its width on the screen, the stroke starts where the finger is in either
// direction of reading, a second finger draws nothing, and one press clears it. The person hears
// whether it is empty or signed; axe is clean in both themes.
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { SignPad, type SignPadStroke } from './sign-pad.tsx';

let last: readonly SignPadStroke[] = [];
function Held({ start = [] }: { start?: readonly SignPadStroke[] }) {
  const [value, setValue] = useState(start);
  return (
    <SignPad
      label="توقيع المريض"
      value={value}
      onValueChange={(next) => {
        last = next;
        setValue(next);
      }}
    />
  );
}
/** A pointer at a place of the box, in its own units (600 by 180). */
const at = (box: Element, type: string, x: number, y: number, pointerId = 1, button = 0) => {
  const { left, top, width, height } = box.getBoundingClientRect();
  box.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      pointerId,
      button,
      isPrimary: pointerId === 1,
      clientX: left + (x / 600) * width,
      clientY: top + (y / 180) * height,
    }),
  );
};
const boxOf = (container: Element): Element => {
  const box = container.querySelector('svg[role="img"]');
  if (box === null) throw new Error('no box');
  return box;
};
const near = (points: readonly number[] = [], expected: readonly number[]) => {
  expect(points).toHaveLength(expected.length);
  points.forEach((p, i) => {
    expect(Math.abs(p - (expected[i] ?? 0))).toBeLessThanOrEqual(2);
  });
};

describe.each(['rtl', 'ltr'] as const)('SignPad gate in %s', (dir) => {
  const said =
    dir === 'rtl'
      ? { empty: 'توقيع المريض، لم يوقّع بعد', signed: 'توقيع المريض، موقّع', clear: 'امسح التوقيع' }
      : { empty: 'توقيع المريض, not signed yet', signed: 'توقيع المريض, signed', clear: 'Clear' };

  it.each(['light', 'dark'] as const)('is empty at first, and signed: %s', async (theme) => {
    const screen = await renderDir(<Held />, { dir, theme });
    await expect.element(screen.getByRole('img', { name: said.empty })).toBeVisible();
    await expectAxeClean(screen.container);
    const box = boxOf(screen.container);
    at(box, 'pointerdown', 60, 100);
    at(box, 'pointermove', 200, 40);
    at(box, 'pointerup', 200, 40);
    await expect.element(screen.getByRole('img', { name: said.signed })).toBeVisible();
    await expectAxeClean(screen.container);
  });

  it('keeps each stroke where the finger drew it, and clears them all', async () => {
    const screen = await renderDir(<Held />, { dir });
    const box = boxOf(screen.container);
    at(box, 'pointerdown', 60, 100);
    at(box, 'pointermove', 200, 40);
    at(box, 'pointermove', 320, 120);
    at(box, 'pointerup', 320, 120);
    at(box, 'pointermove', 500, 20);
    at(box, 'pointerdown', 400, 100);
    at(box, 'pointerup', 400, 100);
    expect(last).toHaveLength(2);
    near(last[0]?.points, [60, 100, 200, 40, 320, 120]);
    near(last[1]?.points, [400, 100]);
    await screen.getByRole('button', { name: said.clear }).click();
    expect(last).toEqual([]);
    await expect.element(screen.getByRole('button', { name: said.clear })).toBeDisabled();
  });

  it('one finger draws: neither a second one nor the other button of a mouse', async () => {
    const screen = await renderDir(<Held />, { dir });
    last = [];
    const box = boxOf(screen.container);
    at(box, 'pointerdown', 60, 100, 1, 2);
    expect(last).toEqual([]);
    at(box, 'pointerdown', 60, 100);
    at(box, 'pointerdown', 300, 100, 2);
    at(box, 'pointermove', 400, 40, 2);
    at(box, 'pointermove', 120, 100);
    at(box, 'pointercancel', 120, 100);
    at(box, 'pointermove', 500, 100);
    expect(last).toHaveLength(1);
    near(last[0]?.points, [60, 100, 120, 100]);
  });

  it('stays inside the box, and never holds more than it may', async () => {
    const screen = await renderDir(<Held />, { dir });
    const box = boxOf(screen.container);
    at(box, 'pointerdown', 10, 10);
    at(box, 'pointermove', 900, -60);
    expect(last[0]?.points.slice(2)).toEqual([600, 0]);
    for (let i = 0; i < 3000; i += 1) at(box, 'pointermove', i % 2 === 0 ? 10 : 590, i % 180);
    at(box, 'pointerup', 10, 10);
    for (let i = 0; i < 80; i += 1) {
      at(box, 'pointerdown', 100, 100);
      at(box, 'pointerup', 100, 100);
    }
    expect(last.length).toBeLessThanOrEqual(60);
    expect(Math.max(...last.map((s) => s.points.length))).toBeLessThanOrEqual(2000);
    expect(last.reduce((sum, s) => sum + s.points.length / 2, 0)).toBeLessThanOrEqual(5000);
  });
});
