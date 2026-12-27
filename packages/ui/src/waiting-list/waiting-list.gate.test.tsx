// Waiting list (A-13-03, sheet A13SheetComponents approved by the owner 2026-12-26): a row opens its
// page by pointer and keyboard; one that waits in several branches opens in place; a link stays a link.
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { WaitingList, WaitingNote } from './waiting-list.tsx';

const nothing = () => undefined;

describe.each(['rtl', 'ltr'] as const)('Waiting list in %s', (dir) => {
  it('opens its page by pointer and keyboard, and reads its name, small line and count', async () => {
    const open = vi.fn();
    const screen = await renderDir(
      <WaitingList
        aria-label="ينتظرك"
        items={[
          {
            key: 'requests',
            icon: 'calendar-plus',
            name: 'طلبات الحجز',
            detail: 'أقدمها منذ 40 د',
            count: '2',
            onOpen: open,
          },
          { key: 'drawer', icon: 'archive', name: 'صندوقك ما زال مفتوحًا', onOpen: nothing },
        ]}
      />,
      { dir },
    );
    const row = screen.getByRole('button', { name: /طلبات الحجز.*أقدمها منذ 40 د.*2/ });
    await row.click();
    await userEvent.keyboard('{Enter}');
    expect(open).toHaveBeenCalledTimes(2);
    await expect.element(screen.getByRole('list', { name: 'ينتظرك' })).toBeVisible();
    await expectAxeClean(screen.container);
    await screen.unmount();
  });

  it('is a link where it has an address: a plain press is the screen’s, a new tab the browser’s', async () => {
    const open = vi.fn();
    const screen = await renderDir(
      <WaitingList
        aria-label="ينتظرك"
        items={[{ key: 'a', icon: 'info', name: 'حول التطبيق', href: '#about', onOpen: open }]}
      />,
      { dir },
    );
    const link = screen.getByRole('link', { name: 'حول التطبيق' });
    await link.click();
    expect(open).toHaveBeenCalledTimes(1);
    expect(location.hash).toBe('');
    const kept = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
    // The browser's own answer is not wanted in a test.
    const stop = (event: Event) => {
      expect(event.defaultPrevented).toBe(false);
      event.preventDefault();
    };
    document.addEventListener('click', stop, { once: true });
    link.element().dispatchEvent(kept);
    expect(open).toHaveBeenCalledTimes(1);
    await screen.unmount();
  });

  it('opens in place where it waits in several branches, and each branch is its own way', async () => {
    const azaz = vi.fn();
    const screen = await renderDir(
      <WaitingList
        aria-label="ينتظرك"
        items={[
          {
            key: 'overdue',
            icon: 'clock',
            name: 'أقساط متأخرة',
            count: '7',
            places: [
              { key: 's', name: 'فرع الشهباء', count: '5', onOpen: nothing },
              { key: 'z', name: 'فرع اعزاز', count: '2', onOpen: azaz },
            ],
          },
        ]}
      />,
      { dir },
    );
    const row = screen.getByRole('button', { name: /أقساط متأخرة/ });
    await expect.element(row).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('button', { name: /فرع اعزاز/ }).query()).toBeNull();
    await row.click();
    await expect.element(row).toHaveAttribute('aria-expanded', 'true');
    await expectAxeClean(screen.container);
    await userEvent.keyboard('{Tab}{Tab}{Enter}');
    expect(azaz).toHaveBeenCalledTimes(1);
    await row.click();
    await expect.element(row).toHaveAttribute('aria-expanded', 'false');
    await screen.unmount();
  });

  it('says in its place that nothing waits', async () => {
    const screen = await renderDir(
      <WaitingNote icon="check-circle">لا شيء ينتظرك الآن</WaitingNote>,
      { dir },
    );
    await expect.element(screen.getByText('لا شيء ينتظرك الآن')).toBeVisible();
    expect(screen.container.querySelector('button')).toBeNull();
    await expectAxeClean(screen.container);
    await screen.unmount();
  });
});
