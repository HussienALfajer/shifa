// RTL gate (slice A-11a-03): BookingDays in Arabic RTL and English LTR. One Tab stop, the arrows go
// the way the days read and skip a holiday and a full day, which say why; axe is clean.
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { type BookingDay, BookingDays } from './booking-days.tsx';

const DAYS: BookingDay[] = [
  { date: '2026-12-24', weekday: 'الخميس', day: '24', free: '9 أوقات' },
  { date: '2026-12-25', weekday: 'الجمعة', day: '25', closed: 'holiday' },
  { date: '2026-12-26', weekday: 'السبت', day: '26', free: '12 وقتًا' },
  { date: '2026-12-29', weekday: 'الثلاثاء', day: '29', closed: 'full' },
];

describe.each(['rtl', 'ltr'] as const)('BookingDays gate in %s', (dir) => {
  const forward = dir === 'rtl' ? '{ArrowLeft}' : '{ArrowRight}';

  it('chooses with the arrows, past a day that is closed', async () => {
    const onValueChange = vi.fn();
    const screen = await renderDir(
      <BookingDays days={DAYS} defaultValue="2026-12-24" onValueChange={onValueChange} />,
      { dir },
    );
    await expect
      .element(screen.getByRole('radiogroup', { name: dir === 'rtl' ? 'الأيام' : 'Days' }))
      .toBeVisible();
    await userEvent.tab();
    await userEvent.keyboard(forward);
    expect(onValueChange).toHaveBeenLastCalledWith('2026-12-26');
    await expect.element(screen.getByRole('radio', { name: /26/ })).toBeChecked();
    await expect.element(screen.getByRole('radio', { name: /26/ })).toHaveFocus();
  });

  it('says why a day cannot be chosen', async () => {
    const screen = await renderDir(<BookingDays days={DAYS} />, { dir });
    const holiday = screen.getByRole('radio', { name: /25/ });
    await expect.element(holiday).toBeDisabled();
    expect(holiday.element().textContent).toContain(dir === 'rtl' ? 'عطلة' : 'Closed');
    expect(screen.getByRole('radio', { name: /29/ }).element().textContent).toContain(
      dir === 'rtl' ? 'ممتلئ' : 'Full',
    );
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(<BookingDays days={DAYS} defaultValue="2026-12-26" />, {
      dir,
      theme,
    });
    await expectAxeClean(container);
  });
});
