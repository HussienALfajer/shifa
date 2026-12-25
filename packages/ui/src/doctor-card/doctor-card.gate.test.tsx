// RTL gate (slice A-11a-03): DoctorCard in Arabic RTL and English LTR. The name is a heading, the
// portrait stands at the reading start, a picture that fails leaves the initials, a time on its way
// is said, nothing is drawn for what is missing; axe is clean in both themes.
import { describe, expect, it } from 'vitest';
import { DOCTORS } from '../../test/fixtures.ts';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { DoctorCard } from './doctor-card.tsx';

const NAME = DOCTORS[0]?.name ?? '';
const FULL = {
  name: NAME,
  specialty: 'طب عام',
  verified: 'موثّق',
  branch: 'فرع الشهباء',
  next: { label: 'أقرب موعد', value: 'غدًا الخميس 09:15' },
  fee: 'المعاينة 150,000 ل.س',
  action: <a href="/d1">احجز</a>,
};

describe.each(['rtl', 'ltr'] as const)('DoctorCard gate in %s', (dir) => {
  it('reads from the portrait to the action', async () => {
    const screen = await renderDir(<DoctorCard {...FULL} />, { dir });
    await expect.element(screen.getByRole('heading', { level: 3, name: NAME })).toBeVisible();
    await expect.element(screen.getByText('موثّق')).toBeVisible();
    await expect.element(screen.getByRole('link', { name: 'احجز' })).toBeVisible();
    const box = (selector: string) => {
      const rect = screen.container.querySelector(selector)?.getBoundingClientRect();
      if (!rect) throw new Error(`no ${selector}`);
      return rect;
    };
    expect(box('[data-slot=portrait]').left > box('h3').left).toBe(dir === 'rtl');
    expect(box('a').top).toBeGreaterThan(box('h3').bottom);
  });

  it('keeps the initials under a picture that fails', async () => {
    const screen = await renderDir(<DoctorCard {...FULL} photo="data:image/png;base64,AAAA" />, {
      dir,
    });
    const portrait = screen.container.querySelector('[data-slot=portrait]');
    expect(portrait?.textContent.trim()).not.toBe('');
    expect(portrait?.getAttribute('aria-hidden')).toBe('true');
  });

  it('says that the time is on its way, and draws no empty part', async () => {
    const waiting = await renderDir(<DoctorCard {...FULL} loading="جارٍ تحميل أقرب موعد" />, {
      dir,
    });
    await expect
      .element(waiting.getByRole('status', { name: 'جارٍ تحميل أقرب موعد' }))
      .toBeInTheDocument();
    expect(waiting.container.textContent).not.toContain('09:15');
    await waiting.unmount();
    const bare = await renderDir(<DoctorCard name={NAME} specialty="أسنان" />, { dir });
    expect(bare.container.querySelector('article')?.children).toHaveLength(1);
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(<DoctorCard {...FULL} headingLevel={2} />, {
      dir,
      theme,
    });
    await expectAxeClean(container);
  });
});
