// RTL gate (slice A-10-04): VolumeSlider in Arabic RTL and English LTR. The arrow of the reading
// direction raises it, Home and End reach the ends, the number beside it follows, a correction has
// its sign, a disabled one does not move, and axe is clean in both themes.
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { arrows, expectAxeClean, renderDir } from '../../test/support/index.ts';
import { VolumeSlider } from './volume-slider.tsx';

describe.each(['rtl', 'ltr'] as const)('VolumeSlider gate in %s', (dir) => {
  it('moves by the keyboard, and says its value', async () => {
    const onValueChange = vi.fn();
    const screen = await renderDir(
      <VolumeSlider label="مستوى الصوت" defaultValue={50} onValueChange={onValueChange} />,
      { dir },
    );
    const slider = screen.getByRole('slider', { name: 'مستوى الصوت' });
    (slider.element() as HTMLElement).focus();
    const { forward, backward } = arrows(dir);
    await userEvent.keyboard(`{${forward}}`);
    expect(onValueChange).toHaveBeenLastCalledWith(60);
    await userEvent.keyboard(`{${backward}}{${backward}}`);
    expect(onValueChange).toHaveBeenLastCalledWith(40);
    await userEvent.keyboard('{End}');
    expect(onValueChange).toHaveBeenLastCalledWith(100);
    await expect.element(slider).toHaveAttribute('aria-valuetext', '100%');
    expect(screen.container.textContent).toContain('100%');
    await userEvent.keyboard('{Home}');
    expect(onValueChange).toHaveBeenLastCalledWith(10);
  });

  it('grows from the reading start', async () => {
    const screen = await renderDir(<VolumeSlider label="الصوت" defaultValue={100} />, { dir });
    const slider = screen.getByRole('slider').element();
    expect(getComputedStyle(slider).getPropertyValue('--volume-from').trim()).toBe(
      dir === 'rtl' ? 'to left' : 'to right',
    );
    expect((slider as HTMLElement).style.getPropertyValue('--volume-fill')).toBe('100%');
  });

  it('a correction carries its sign', async () => {
    const screen = await renderDir(
      <>
        <VolumeSlider label="أعلى" value={20} min={-50} max={50} />
        <VolumeSlider label="أخفض" value={-30} min={-50} max={50} />
        <VolumeSlider label="كما هو" value={0} min={-50} max={50} />
      </>,
      { dir },
    );
    expect(screen.container.textContent).toBe('+20%\u221230%0%');
  });

  it('a disabled one keeps its value', async () => {
    const onValueChange = vi.fn();
    const screen = await renderDir(
      <VolumeSlider label="الصوت" defaultValue={40} onValueChange={onValueChange} disabled />,
      { dir },
    );
    const slider = screen.getByRole('slider');
    await expect.element(slider).toBeDisabled();
    await slider.click({ force: true, position: { x: 4, y: 4 } });
    await userEvent.keyboard('{End}');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.container.textContent).toBe('40%');
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(<VolumeSlider label="الصوت" defaultValue={70} />, {
      dir,
      theme,
    });
    await expectAxeClean(container);
  });
});
