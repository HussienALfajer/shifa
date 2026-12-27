// Setup steps (A-13-03, sheet A13SheetComponents approved by the owner 2026-12-26): the steps left keep
// their numbers and open their pages, the done ones are one line, and it folds to its head.
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { SetupSteps } from './setup-steps.tsx';

function Steps({ open }: { open: () => void }) {
  const [folded, setFolded] = useState(false);
  return (
    <SetupSteps
      title="تجهيز العيادة"
      summary="اكتمل 1 من 2"
      done="تمّ: الطبيب"
      steps={[
        {
          key: 'hours',
          number: '2',
          title: 'حدّد أوقات عمل طبيب',
          detail: 'لا يُحجز موعد قبلها',
          href: '#hours',
          onOpen: open,
        },
      ]}
      folded={folded}
      onFoldedChange={setFolded}
    />
  );
}

describe.each(['rtl', 'ltr'] as const)('Setup steps in %s', (dir) => {
  it('opens a step, and folds to its head and back', async () => {
    const open = vi.fn();
    const screen = await renderDir(<Steps open={open} />, { dir });
    await expect.element(screen.getByRole('region', { name: 'تجهيز العيادة' })).toBeVisible();
    const step = screen.getByRole('link', { name: /2.*حدّد أوقات عمل طبيب.*لا يُحجز موعد قبلها/ });
    await step.click();
    expect(open).toHaveBeenCalledTimes(1);
    await expect.element(screen.getByText('تمّ: الطبيب')).toBeVisible();
    await expectAxeClean(screen.container);
    const fold = screen.getByRole('button', { name: 'أخفِ الخطوات' });
    await expect.element(fold).toHaveAttribute('aria-expanded', 'true');
    await fold.click();
    const unfold = screen.getByRole('button', { name: 'أظهر الخطوات' });
    await expect.element(unfold).toHaveAttribute('aria-expanded', 'false');
    await expect.element(unfold).toHaveFocus();
    await expect.element(screen.getByText('اكتمل 1 من 2')).toBeVisible();
    expect(screen.getByRole('link').query()).toBeNull();
    await expectAxeClean(screen.container);
    await screen.unmount();
  });
});
