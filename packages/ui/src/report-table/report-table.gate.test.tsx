// Report table (A-12-05, sheet A12SheetComponents approved by the owner 2026-12-24): figures open
// their rows, a warning is written and coloured, the total is the one given, a long table shows the
// rest on a press, and on a phone every row is a card that still reads as a table.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { people } from '../../test/fixtures.ts';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import { ReportTable, type ReportTableRow } from './report-table.tsx';

const [ONE, TWO] = people(2, { prefix: 'د. ' }).map((p) => p.name) as [string, string];
const COLUMNS = ['الطبيب', 'الملغى', 'الإيراد', 'السابق'];
const rows = (open: () => void): ReportTableRow[] => [
  {
    key: 'a',
    label: ONE,
    sub: 'فرع الشهباء',
    cells: [
      { text: '80.00 دولار' },
      { text: '3,077.81 دولار', onOpen: open },
      { text: '1,788.64 دولار', tone: 'muted' },
    ],
  },
  {
    key: 'b',
    label: TWO,
    cells: [
      { text: 'ناقص 2.00 دولار', tone: 'warning' },
      { text: '—' },
      { text: '—', tone: 'muted' },
    ],
  },
];
const TOTAL = {
  label: 'المجموع',
  // Not the rows' sum: the table must show what it is given.
  cells: [{ text: '1.00 دولار' }, { text: '2.00 دولار' }, { text: '3.00 دولار' }],
};

afterEach(async () => {
  await page.viewport(1280, 800);
});

describe.each(['rtl', 'ltr'] as const)('Report table in %s', (dir) => {
  it('opens a figure’s rows and shows the given total', async () => {
    const open = vi.fn();
    const screen = await renderDir(
      <ReportTable caption="حسب الطبيب" columns={COLUMNS} rows={rows(open)} total={TOTAL} />,
      { dir },
    );
    await screen.getByRole('button', { name: `الإيراد، ${ONE}: 3,077.81 دولار` }).click();
    expect(open).toHaveBeenCalledOnce();
    expect(screen.container.querySelector('tfoot')?.textContent).toContain('2.00 دولار');
    const warning = screen.getByRole('cell', { name: 'ناقص 2.00 دولار' }).element();
    expect(getComputedStyle(warning).color).toBe(
      tokenColor('--shifa-color-status-warning-fg', warning),
    );
    await expectAxeClean(screen.container);
    await screen.unmount();
  });

  it('on a phone every row is a card naming its figures, and leaves out what has none', async () => {
    await page.viewport(390, 844);
    const screen = await renderDir(
      <ReportTable caption="حسب الطبيب" columns={COLUMNS} rows={rows(vi.fn())} total={TOTAL} />,
      { dir },
    );
    expect(screen.getByRole('row').elements()).toHaveLength(4);
    const second = screen.getByRole('rowheader', { name: TWO }).element().closest('tr');
    const seen = [...(second?.querySelectorAll('td') ?? [])].filter(
      (cell) => getComputedStyle(cell).display !== 'none',
    );
    expect(seen.map((cell) => cell.textContent)).toEqual(['الملغىناقص 2.00 دولار']);
    const figure = screen.getByRole('button', { name: /الإيراد/ }).element();
    expect(figure.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
    await expectAxeClean(screen.container);
    await screen.unmount();
  });

  it('a long table shows its first rows, then the rest', async () => {
    const long = Array.from({ length: 20 }, (_, i) => ({
      key: String(i),
      label: `بند ${String(i + 1)}`,
      cells: [{ text: String(i) }],
    }));
    const screen = await renderDir(
      <ReportTable
        caption="بنود"
        columns={['البند', 'العدد']}
        rows={long}
        cap={12}
        note="ملاحظة"
      />,
      { dir },
    );
    expect(screen.getByRole('rowheader').elements()).toHaveLength(12);
    await screen.getByRole('button', { name: /\(8\)/ }).click();
    expect(screen.getByRole('rowheader').elements()).toHaveLength(20);
    await expect.element(screen.getByText('ملاحظة')).toBeVisible();
    await expectAxeClean(screen.container);
    await screen.unmount();
  });

  it('three rows more than the first show at once', async () => {
    const long = Array.from({ length: 15 }, (_, i) => ({
      key: String(i),
      label: `بند ${String(i + 1)}`,
      cells: [{ text: String(i) }],
    }));
    const screen = await renderDir(
      <ReportTable caption="بنود" columns={['البند', 'العدد']} rows={long} />,
      { dir },
    );
    expect(screen.getByRole('rowheader').elements()).toHaveLength(15);
    expect(screen.container.querySelector('button')).toBeNull();
    await screen.unmount();
  });
});
