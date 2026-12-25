// RTL gate (slice A-11a-05): BookingSummary in Arabic RTL and English LTR. The count ticks for the eye;
// a screen reader hears five minutes, one minute and the end, never each second; the page hears every
// phase; axe is clean.

import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { BookingSummary } from './booking-summary.tsx';

const NOW = Date.UTC(2026, 11, 23, 6, 40);

/** Time goes on, and React draws what it changed. */
const pass = (seconds: number) => {
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });
};

describe.each(['rtl', 'ltr'] as const)('BookingSummary gate in %s', (dir) => {
  const rtl = dir === 'rtl';

  describe('as time passes', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: NOW });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('counts for the eye and speaks three times', async () => {
      const onPhase = vi.fn();
      const { container } = await renderDir(
        <BookingSummary title="الخميس 10:15" endsAt={NOW + 299_000} onPhase={onPhase} />,
        { dir },
      );
      const hold = () => container.querySelector('[data-slot="booking-hold"]');
      const heard = () => container.querySelector('[role="status"]')?.textContent;
      expect(hold()?.textContent).toContain('4:59');
      expect(hold()?.getAttribute('aria-hidden')).toBe('true');
      const five = heard();
      expect(five).toContain('5');
      pass(24);
      expect(hold()?.textContent).toContain('4:35');
      expect(heard()).toBe(five);
      pass(227);
      expect(hold()?.textContent).toContain('0:48');
      const one = heard();
      expect(one).toContain(rtl ? 'دقيقة واحدة' : 'One minute');
      pass(20);
      expect(heard()).toBe(one);
      pass(40);
      expect(hold()).toBeNull();
      expect(heard()).toContain(rtl ? 'انتهى' : 'over');
      expect(onPhase.mock.calls.map(([p]) => p as string)).toEqual(['held', 'soon', 'ended']);
    });

    it('does not say five minutes of a hold that has less', async () => {
      const { container } = await renderDir(
        <BookingSummary title="الخميس 10:15" endsAt={NOW + 150_000} />,
        { dir },
      );
      expect(container.querySelector('[role="status"]')?.textContent).toBe('');
      expect(container.textContent).toContain('2:30');
    });

    it('says until when where the wait is on someone else', async () => {
      const { container } = await renderDir(
        <BookingSummary title="الخميس 10:15" endsAt={NOW + 600_000} endsAtTime="09:52" />,
        { dir },
      );
      expect(container.textContent).toContain('09:52');
      expect(container.textContent).not.toContain('10:00');
    });
  });

  it('changes the time by its button, and has none without a way to change', async () => {
    const onChange = vi.fn();
    const screen = await renderDir(
      <BookingSummary
        title="الخميس 10:15"
        detail="استشارة"
        onChange={onChange}
        changeLabel="غيّر الموعد"
      />,
      { dir },
    );
    await screen.getByRole('button', { name: 'غيّر الموعد' }).click();
    expect(onChange).toHaveBeenCalledTimes(1);
    await screen.unmount();
    const { container } = await renderDir(<BookingSummary title="الخميس 10:15" />, { dir });
    expect(container.querySelector('button, [role="status"]')).toBeNull();
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <>
        <BookingSummary
          title="الخميس 10:15"
          detail="استشارة"
          endsAt={Date.now() + 250_000}
          onChange={vi.fn()}
        />
        <BookingSummary title="الخميس 10:15" detail="استشارة" endsAt={Date.now() + 50_000} />
      </>,
      { dir, theme },
    );
    await expectAxeClean(container);
  });
});
