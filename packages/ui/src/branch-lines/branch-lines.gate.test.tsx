// Branch lines (A-13-03, drawing A13Home approved by the owner 2026-12-26): each line goes to its branch
// and says its figures with their names; without a way there it is plain text.
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { type BranchLine, BranchLines } from './branch-lines.tsx';

const HEADS = {
  name: 'الفرع',
  figures: ['في الانتظار', 'انتهى'],
  waiting: 'بنود تنتظرك',
} as const;
const HERE = { key: 's', name: 'فرع الشهباء', figures: ['6', '7'], waiting: '13' } as const;
const lines = (onOpen?: () => void): BranchLine[] => [
  { ...HERE, onOpen },
  { key: 'z', name: 'فرع اعزاز', figures: 'لا دوام اليوم', waiting: '6', onOpen },
];

describe.each(['rtl', 'ltr'] as const)('Branch lines in %s', (dir) => {
  it('goes to the branch by pointer and keyboard, and reads each figure with its name', async () => {
    const open = vi.fn();
    const screen = await renderDir(
      <BranchLines aria-label="الفروع" heads={HEADS} waitingShort="تنتظرك" lines={lines(open)} />,
      { dir },
    );
    const line = screen.getByRole('button', {
      name: /فرع الشهباء.*في الانتظار: 6.*انتهى: 7.*تنتظرك: 13/,
    });
    await line.click();
    await userEvent.keyboard('{Enter}');
    expect(open).toHaveBeenCalledTimes(2);
    await expect
      .element(screen.getByRole('button', { name: /فرع اعزاز.*لا دوام اليوم.*تنتظرك: 6/ }))
      .toBeVisible();
    await expectAxeClean(screen.container);
    await screen.unmount();
  });

  it('says what each figure is on the page itself where the lines are not of one kind', async () => {
    const mixed: BranchLine[] = [
      { ...HERE, labels: HEADS.figures },
      {
        key: 'z',
        name: 'فرع اعزاز',
        figures: ['5', '1'],
        labels: ['فواتير لم تُدفع', 'صناديق مفتوحة'],
        waiting: '2',
      },
    ];
    const screen = await renderDir(
      <BranchLines
        aria-label="الفروع"
        heads={{ ...HEADS, figures: ['', ''] }}
        waitingShort="تنتظرك"
        lines={mixed}
      />,
      { dir },
    );
    // Seen, not only read: no head of the column names them here.
    for (const words of ['في الانتظار:', 'فواتير لم تُدفع:']) {
      const said = screen.getByText(words, { exact: true }).element();
      expect(said.getBoundingClientRect().width).toBeGreaterThan(10);
    }
    await expectAxeClean(screen.container);
    await screen.unmount();
  });

  it('is plain text where nothing may be switched, and takes two lines on a phone', async () => {
    await page.viewport(390, 844);
    const screen = await renderDir(
      <BranchLines aria-label="الفروع" heads={HEADS} waitingShort="تنتظرك" lines={lines()} />,
      { dir },
    );
    expect(screen.container.querySelector('button')).toBeNull();
    const top = (text: string) =>
      screen.getByText(text, { exact: true }).first().element().getBoundingClientRect().top;
    expect(top('انتهى:')).toBeGreaterThan(top('فرع الشهباء'));
    await expectAxeClean(screen.container);
    await screen.unmount();
    await page.viewport(1280, 800);
  });
});
