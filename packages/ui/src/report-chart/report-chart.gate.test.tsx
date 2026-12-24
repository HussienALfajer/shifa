// Report chart (A-12-05, sheet A12SheetComponents approved by the owner 2026-12-24): two series
// readable without colour (outlined, filled); a bar opens its rows; days run from left to right in
// both directions with one Tab stop, and the read line says the column's figures.
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { people } from '../../test/fixtures.ts';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import { ReportChart, type ReportChartItem } from './report-chart.tsx';

const [ONE, TWO] = people(2, { prefix: 'د. ' }).map((p) => p.name) as [string, string];
const usd = (n: number) => `${n.toFixed(2)} دولار`;
const value = (amount: number, rows = true) => ({ amount, text: usd(amount), rows });
const SERIES = ['الإيراد', 'التحصيل'];
const GROUPS: ReportChartItem[] = [
  { key: 'a', label: ONE, values: [value(400), value(200)] },
  { key: 'b', label: TWO, values: [value(100), value(0, false)] },
];
const DAYS: ReportChartItem[] = Array.from({ length: 30 }, (_, i) => ({
  key: `2026-11-${String(i + 1).padStart(2, '0')}`,
  label: `${String(i + 1).padStart(2, '0')}/11`,
  values: [value(10 + i), value(i, i > 0)],
}));
const HINT = 'مرّر على يوم لتقرأ أرقامه، واضغطه لترى صفوفه.';

describe.each(['rtl', 'ltr'] as const)('Report chart in %s', (dir) => {
  it('bars: outlined and filled, as long as their amounts, each opening its rows', async () => {
    const open = vi.fn();
    const screen = await renderDir(
      <ReportChart
        aria-label="حسب الطبيب"
        kind="bars"
        series={SERIES}
        items={GROUPS}
        onOpen={open}
      />,
      { dir },
    );
    const fills = [...screen.container.querySelectorAll('[data-slot="report-fill"]')];
    const [issued, collected] = fills;
    if (issued === undefined || collected === undefined) throw new Error('no bars');
    const brand = tokenColor('--shifa-color-brand-primary', issued);
    expect(getComputedStyle(issued).backgroundColor).not.toBe(brand);
    expect(getComputedStyle(issued).borderTopColor).toBe(brand);
    expect(getComputedStyle(collected).backgroundColor).toBe(brand);
    const width = (el: Element) => el.getBoundingClientRect().width;
    expect(width(issued) / width(collected)).toBeCloseTo(2, 1);

    await screen.getByRole('button', { name: `${ONE}، التحصيل: 200.00 دولار` }).click();
    expect(open).toHaveBeenLastCalledWith('a', 1);
    // Nothing collected: a figure to read, not a button to press.
    expect(screen.getByRole('button').elements()).toHaveLength(3);
    await expectAxeClean(screen.container);
    await screen.unmount();
  });

  it('time: left to right, one Tab stop, the arrows move and the read line follows', async () => {
    const open = vi.fn();
    const screen = await renderDir(
      <>
        <h2>الإيراد</h2>
        <ReportChart
          aria-label="حسب اليوم"
          kind="time"
          series={SERIES}
          items={DAYS}
          hint={HINT}
          topLabel={usd(39)}
          onOpen={open}
        />
      </>,
      { dir },
    );
    const columns = screen.getByRole('button').elements() as HTMLElement[];
    const left = (el: HTMLElement | undefined) => el?.getBoundingClientRect().left ?? 0;
    expect(left(columns[0])).toBeLessThan(left(columns[29]));
    expect(columns.filter((c) => c.tabIndex === 0)).toEqual([columns[29]]);
    const read = () => screen.container.querySelector('[data-slot="report-read"]')?.textContent;
    // The pointer may rest where an earlier test left it: off the plot, the hint is back.
    await screen.getByRole('heading').hover();
    expect(read()).toBe(HINT);

    await userEvent.tab();
    await userEvent.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(columns[28]);
    expect(read()).toBe('29/11: الإيراد 38.00 دولار · التحصيل 28.00 دولار');
    await userEvent.keyboard('{Enter}');
    expect(open).toHaveBeenLastCalledWith('2026-11-29', 1);
    // The first day collected nothing: its rows are the invoices.
    await userEvent.keyboard('{Home}{Enter}');
    expect(open).toHaveBeenLastCalledWith('2026-11-01', 0);
    await expectAxeClean(screen.container);
    await screen.unmount();
  });

  it('one series has no legend, and a figure below zero draws no bar', async () => {
    const screen = await renderDir(
      <ReportChart
        aria-label="التحصيل"
        kind="bars"
        series={['التحصيل']}
        items={[
          { key: 'a', label: ONE, values: [value(50)] },
          { key: 'b', label: TWO, values: [{ amount: -20, text: usd(-20), rows: true }] },
        ]}
      />,
      { dir },
    );
    const fills = [...screen.container.querySelectorAll('[data-slot="report-fill"]')];
    expect(fills[1]?.getBoundingClientRect().width).toBeLessThan(5);
    // Without `onOpen` nothing is a control.
    expect(screen.container.querySelector('button')).toBeNull();
    await expect.element(screen.getByText('-20.00 دولار')).toBeVisible();
    await expectAxeClean(screen.container);
    await screen.unmount();
  });
});
