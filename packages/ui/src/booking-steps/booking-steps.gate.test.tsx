// RTL gate (slice A-11a-05): BookingSteps in Arabic RTL and English LTR. The words say the step, the bars
// are filled from the side the text starts on, and axe is clean.
import { describe, expect, it } from 'vitest';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { BookingSteps } from './booking-steps.tsx';

describe.each(['rtl', 'ltr'] as const)('BookingSteps gate in %s', (dir) => {
  it('says the step in words and fills the bars from the start', async () => {
    const screen = await renderDir(<BookingSteps step={2} label="لمن الموعد" />, { dir });
    await expect
      .element(
        screen.getByText(dir === 'rtl' ? 'الخطوة 2 من 4: لمن الموعد' : 'Step 2 of 4: لمن الموعد'),
      )
      .toBeVisible();
    const bars = [...screen.container.querySelectorAll('[aria-hidden="true"] > span')];
    expect(bars.map((b) => b.hasAttribute('data-done'))).toEqual([true, true, false, false]);
    const [first, last] = [bars[0], bars.at(-1)].map((b) => b?.getBoundingClientRect().left ?? 0);
    expect((first ?? 0) > (last ?? 0)).toBe(dir === 'rtl');
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(<BookingSteps step={4} label="المراجعة" />, {
      dir,
      theme,
    });
    await expectAxeClean(container);
  });
});
