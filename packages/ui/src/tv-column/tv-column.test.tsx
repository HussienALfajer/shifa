// TvColumn «عمود الشاشة» (A-05-01, sheet A05SheetTv, approved by the owner 2026-12-01): one room
// on the waiting-room display, always dark: the room (or the doctor), «الآن» with the number
// large (184 px on 1080p), the next three, the delay, the waiting count; quiet before the shift.
// One scale for the whole screen: `tv-720` on the screen makes every size two thirds.
import { describe, expect, it } from 'vitest';
import { DOCTORS } from '../../test/fixtures.ts';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import { TvColumn } from './tv-column.tsx';

/** The one element `selector` finds in `scope`; a missing one fails the test. */
function one(selector: string, scope: ParentNode = document): HTMLElement {
  const el = scope.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`no ${selector}`);
  return el;
}

const DIRS = ['rtl', 'ltr'] as const;
const DOCTOR = DOCTORS[1]?.name ?? '';
const col = () => one('[data-slot="tv-column"]');
const nowSize = () =>
  Number.parseFloat(getComputedStyle(one('[data-slot="tv-now"]', col())).fontSize);

describe.each(DIRS)('TvColumn in %s', (dir) => {
  const rtl = dir === 'rtl';

  it('is a region named by the room, with now, the next three, the delay and the waiting count', async () => {
    const screen = await renderDir(
      <TvColumn
        room="العيادة 2"
        doctor={DOCTOR}
        now={3}
        next={[6, 4, 5, 9]}
        delay="متأخر 15 د"
        waiting={3}
      />,
      { dir },
    );
    await expect.element(screen.getByRole('region', { name: 'العيادة 2' })).toBeVisible();
    const text = col().textContent;
    expect(text).toContain(DOCTOR);
    expect(text).toContain(rtl ? 'الآن' : 'Now');
    expect(col().querySelector('[data-slot="tv-now"]')?.textContent).toBe('3');
    const next = [...col().querySelectorAll('[data-slot="tv-next"] > *')].map((e) => e.textContent);
    expect(next).toEqual(['6', '4', '5']);
    expect(text).toContain('متأخر 15 د');
    expect(text).toContain(rtl ? 'ينتظر 3' : '3 waiting');
    await screen.unmount();
  });

  it('is dark whatever the page theme', async () => {
    const screen = await renderDir(<TvColumn room="العيادة 1" now={8} next={[9]} />, {
      dir,
      theme: 'light',
    });
    expect(col().closest('[data-theme="dark"]')).not.toBeNull();
    expect(getComputedStyle(col()).backgroundColor).toBe(
      tokenColor('--shifa-color-bg-surface', col()),
    );
    expect(tokenColor('--shifa-color-bg-surface', col())).not.toBe('rgb(255, 255, 255)');
    await screen.unmount();
  });

  it('before the shift it is quiet: a dash in the muted colour and its own label', async () => {
    const screen = await renderDir(
      <TvColumn room="العيادة 4" now={null} nowLabel="تبدأ 11:00" next={[1]} quiet />,
      { dir },
    );
    const now = one('[data-slot="tv-now"]', col());
    expect(now.textContent).toBe('—');
    expect(getComputedStyle(now).color).toBe(tokenColor('--shifa-color-text-muted', now));
    expect(col().textContent).toContain('تبدأ 11:00');
    await screen.unmount();
  });

  it('the number now is 184 px at 1080p and two thirds of that at 720p', async () => {
    const big = await renderDir(<TvColumn room="العيادة 3" now={12} />, { dir });
    expect(nowSize()).toBeCloseTo(184, 0);
    await big.unmount();
    const small = await renderDir(
      <div className="tv-720">
        <TvColumn room="العيادة 3" now={12} />
      </div>,
      { dir },
    );
    expect(Math.abs(nowSize() - 184 * 0.6667)).toBeLessThan(1);
    await small.unmount();
  });

  it('without anyone next it shows no «التالي»', async () => {
    const screen = await renderDir(<TvColumn room="العيادة 3" now={12} next={[]} />, { dir });
    expect(col().querySelector('[data-slot="tv-next"]')).toBeNull();
    await screen.unmount();
  });

  it('is axe-clean', async () => {
    const screen = await renderDir(
      <div className="flex">
        <TvColumn
          room="العيادة 2"
          doctor={DOCTOR}
          now={3}
          next={[6, 4, 5]}
          delay="متأخر 15 د"
          waiting={3}
        />
        <TvColumn room="العيادة 4" now={null} nowLabel="تبدأ 11:00" quiet />
      </div>,
      { dir },
    );
    await expectAxeClean(document.body);
    await screen.unmount();
  });
});
