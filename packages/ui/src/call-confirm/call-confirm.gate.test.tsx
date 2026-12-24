// RTL gate (slice A-10-04): CallConfirm in Arabic RTL and English LTR. A named status that takes no
// focus; the recall beside the words or under them; words alone for a reader; axe is clean.
import { describe, expect, it, vi } from 'vitest';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { CallConfirm } from './call-confirm.tsx';

const TEXT = '«شاشة الصالة» غير متصلة. نادِ المريض بنفسك.';

describe.each(['rtl', 'ltr'] as const)('CallConfirm gate in %s', (dir) => {
  it('says what happened and recalls', async () => {
    const onClick = vi.fn();
    const screen = await renderDir(
      <CallConfirm text={TEXT} recall={{ label: 'إعادة نداء 13', onClick }} />,
      { dir },
    );
    const status = screen.getByRole('status', {
      name: dir === 'rtl' ? 'لم يؤكَّد سماع النداء' : 'The call was not confirmed heard',
    });
    await expect.element(status.getByText(TEXT)).toBeInTheDocument();
    expect(document.activeElement).toBe(document.body);
    await screen.getByRole('button', { name: 'إعادة نداء 13' }).click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('puts the recall at the end of the line, or under the words', async () => {
    const recall = { label: 'إعادة نداء', onClick: () => undefined };
    const place = (container: Element) => {
      const button = container.querySelector('button')?.getBoundingClientRect();
      const words = container.querySelector('strong')?.getBoundingClientRect();
      if (!button || !words) throw new Error('nothing drawn');
      return { button, words };
    };
    const beside = await renderDir(<CallConfirm text="لا رد." recall={recall} />, { dir });
    const line = place(beside.container);
    expect(line.button.left < line.words.left).toBe(dir === 'rtl');
    expect(line.button.top).toBeLessThan(line.words.bottom);
    await beside.unmount();
    const below = await renderDir(
      <CallConfirm text="لا رد." recall={recall} actionPlace="below" actionSize="md" />,
      { dir },
    );
    const under = place(below.container);
    expect(under.button.top).toBeGreaterThan(under.words.bottom);
    expect(under.button.height).toBeGreaterThanOrEqual(44);
  });

  it('draws the words alone for somebody who only reads', async () => {
    const screen = await renderDir(<CallConfirm text={TEXT} title="لم يُسمع" />, { dir });
    expect(screen.container.querySelector('button')).toBeNull();
    await expect.element(screen.getByRole('status', { name: 'لم يُسمع' })).toBeInTheDocument();
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <CallConfirm text={TEXT} recall={{ label: 'إعادة نداء 13', onClick: () => undefined }} />,
      { dir, theme },
    );
    await expectAxeClean(container);
  });
});
