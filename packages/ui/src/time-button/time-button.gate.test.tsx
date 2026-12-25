// RTL gate (slice A-11a-03): TimeButton in Arabic RTL and English LTR. 44 px high; a link, a button
// or a time to read; a time taken meanwhile cannot be pressed; the time reads left to right.
import { describe, expect, it, vi } from 'vitest';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { TimeButton } from './time-button.tsx';

const nothing = () => undefined;

describe.each(['rtl', 'ltr'] as const)('TimeButton gate in %s', (dir) => {
  it('is a button of 44 px that says whether it is chosen', async () => {
    const onClick = vi.fn();
    const screen = await renderDir(<TimeButton time="10:15" state="chosen" onClick={onClick} />, {
      dir,
    });
    const button = screen.getByRole('button', { name: '10:15' });
    await expect.element(button).toHaveAttribute('aria-pressed', 'true');
    expect(button.element().getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    await button.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is a link with an address, and only words without one', async () => {
    const link = await renderDir(<TimeButton time="09:45" href="/book" />, { dir });
    await expect.element(link.getByRole('link', { name: '09:45' })).toBeVisible();
    await link.unmount();
    const words = await renderDir(<TimeButton time="09:45" />, { dir });
    expect(words.container.querySelector('a, button')).toBeNull();
    expect(words.container.textContent).toBe('09:45');
  });

  it('strikes a time taken meanwhile and does not let it be pressed', async () => {
    const screen = await renderDir(
      <>
        <TimeButton time="10:30" state="gone" label="10:30، حُجز للتو" onClick={nothing} />
        <TimeButton time="10:45" state="gone" href="/book" />
      </>,
      { dir },
    );
    await expect.element(screen.getByRole('button', { name: '10:30، حُجز للتو' })).toBeDisabled();
    expect(screen.container.querySelector('a')).toBeNull();
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <>
        <TimeButton time="09:45" onClick={nothing} />
        <TimeButton time="10:15" state="chosen" href="/book" />
        <TimeButton time="10:30" state="gone" />
      </>,
      { dir, theme },
    );
    await expectAxeClean(container);
  });
});
