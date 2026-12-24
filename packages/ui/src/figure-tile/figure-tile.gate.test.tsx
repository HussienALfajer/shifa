// Figure tile (A-12-05, sheet A12SheetComponents approved by the owner 2026-12-24): the figure, its
// move without a colour of judgement, what it was; a button only when it opens rows.
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import { FigureTile, FigureTiles } from './figure-tile.tsx';

describe.each(['rtl', 'ltr'] as const)('Figure tile in %s', (dir) => {
  it('opens its rows by pointer and keyboard, and reads its name, figure and move', async () => {
    const open = vi.fn();
    const screen = await renderDir(
      <FigureTile
        label="التحصيل"
        value="6,917.95 دولار"
        change={{ trend: 'up', text: 'أعلى بـ 39.5 بالمئة' }}
        captions={['كان 4,957.83 دولار']}
        onOpen={open}
      />,
      { dir },
    );
    const tile = screen.getByRole('button', {
      name: /التحصيل.*6,917\.95 دولار.*أعلى بـ 39\.5 بالمئة.*كان 4,957\.83 دولار/,
    });
    await tile.click();
    await userEvent.keyboard('{Enter}');
    expect(open).toHaveBeenCalledTimes(2);
    await expectAxeClean(screen.container);
    await screen.unmount();
  });

  it('without rows it is no control; the arrow takes the text colour, and "none" has no arrow', async () => {
    const screen = await renderDir(
      <FigureTiles>
        <FigureTile label="الملغى" value="109.96" change={{ trend: 'down', text: 'أقل' }} />
        <FigureTile label="الخصم" value="34.31" change={{ trend: 'none', text: 'لا مقارنة' }} />
      </FigureTiles>,
      { dir },
    );
    expect(screen.container.querySelector('button')).toBeNull();
    const [down, none] = [...screen.container.querySelectorAll('[data-slot="figure-change"]')];
    const arrow = down?.querySelector('svg');
    if (!arrow) throw new Error('no arrow');
    expect(getComputedStyle(arrow).color).toBe(tokenColor('--shifa-color-text-default', arrow));
    expect(none?.querySelector('svg')).toBeNull();
    await expectAxeClean(screen.container);
    await screen.unmount();
  });

  it('two tiles share a phone line', async () => {
    await page.viewport(390, 844);
    const screen = await renderDir(
      <FigureTiles>
        <FigureTile label="أ" value="1" />
        <FigureTile label="ب" value="2" />
        <FigureTile label="ج" value="3" />
      </FigureTiles>,
      { dir },
    );
    const tops = [...screen.container.querySelectorAll('[data-slot="figure-tile"]')].map((tile) =>
      Math.round(tile.getBoundingClientRect().top),
    );
    expect(tops[0]).toBe(tops[1]);
    expect(tops[2]).toBeGreaterThan(tops[0] ?? 0);
    await screen.unmount();
    await page.viewport(1280, 800);
  });
});
