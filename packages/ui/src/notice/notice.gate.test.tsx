// RTL gate (slice A-09-05): NoticeItem and NoticeBell in Arabic RTL and English LTR. Unread is said,
// not only tinted; the link leads on; the bell's name carries its number; axe is clean.
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import { NoticeBell, NoticeItem } from './notice.tsx';

const TITLE = 'طلب إلغاء موعد';

describe.each(['rtl', 'ltr'] as const)('NoticeItem gate in %s', (dir) => {
  const unread = dir === 'rtl' ? 'غير مقروء' : 'Unread';

  it('says that it is unread, and stops once read', async () => {
    const item = (now: boolean) => (
      <NoticeItem
        icon="x-circle"
        tone="warning"
        title={TITLE}
        detail="اليوم 12:00"
        at="قبل 11 دقيقة"
        unread={now}
      />
    );
    const first = await renderDir(item(true), { dir });
    await expect.element(first.getByRole('img', { name: unread })).toBeInTheDocument();
    const row = first.container.querySelector('[data-slot="notice-item"]');
    if (!(row instanceof HTMLElement)) throw new Error('no row');
    expect(getComputedStyle(row).backgroundColor).toBe(
      tokenColor('--shifa-color-selection-subtle', row),
    );
    await first.unmount();
    const second = await renderDir(item(false), { dir });
    expect(second.container.textContent).toBe(`${TITLE}اليوم 12:00قبل 11 دقيقة`);
    expect(second.container.querySelector('[role="img"]')).toBeNull();
  });

  it('opens its place from the keyboard', async () => {
    const onOpen = vi.fn((event: { preventDefault: () => void }) => {
      event.preventDefault();
    });
    const screen = await renderDir(
      <NoticeItem
        icon="info"
        title={TITLE}
        at="أمس 13:40"
        link={{ label: 'افتح الموعد', href: '/appointments', onOpen }}
      />,
      { dir },
    );
    const link = screen.getByRole('link', { name: 'افتح الموعد' });
    await expect.element(link).toHaveAttribute('href', '/appointments');
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <>
        {(['neutral', 'info', 'warning', 'danger'] as const).map((tone) => (
          <NoticeItem
            key={tone}
            tone={tone}
            icon="warning"
            title={TITLE}
            detail="اليوم 12:00"
            at="قبل 11 دقيقة"
            unread
            link={{ label: 'افتح الموعد', href: '/appointments' }}
          />
        ))}
        <NoticeBell count={3} />
      </>,
      { dir, theme },
    );
    await expectAxeClean(container);
  });
});

describe.each(['rtl', 'ltr'] as const)('NoticeBell gate in %s', (dir) => {
  it.each([
    [0, 'الإشعارات', 'Notifications', ''],
    [4, 'الإشعارات، 4 غير مقروءة', 'Notifications, 4 unread', '4'],
    [120, 'الإشعارات، 99+ غير مقروءة', 'Notifications, 99+ unread', '99+'],
  ] as const)('%i unread is in its name', async (count, arabic, english, shown) => {
    const onClick = vi.fn();
    const screen = await renderDir(
      <NoticeBell count={count} onClick={onClick} aria-expanded={false} aria-haspopup="dialog" />,
      { dir },
    );
    const bell = screen.getByRole('button', {
      name: dir === 'rtl' ? arabic : english,
      exact: true,
    });
    await bell.click();
    expect(onClick).toHaveBeenCalledTimes(1);
    await expect.element(bell).toHaveAttribute('aria-expanded', 'false');
    expect(screen.container.textContent).toBe(shown);
  });
});
