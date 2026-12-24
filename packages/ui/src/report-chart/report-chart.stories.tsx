// Report chart stories, as on the approved sheet (owner, 2026-12-24, A12SheetComponents): groups
// with two series, days at rest and with one read, one series. Every story renders in the eight
// combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';
import { storyStates } from '../../.storybook/story-states.tsx';
import { people } from '../../test/fixtures.ts';
import { useDirection } from '../providers/direction-provider.tsx';
import { ReportChart, type ReportChartItem } from './report-chart.tsx';

const nothing = () => undefined;
const NAMES = people(3, { prefix: 'د. ' }).map((p) => p.name);
const AMOUNTS = [
  [3077.81, 3060.67],
  [2620.69, 2282.78],
  [258.1, 0],
];
const usd = (n: number) => `${n.toLocaleString('en-US', { minimumFractionDigits: 2 })} دولار`;
const value = (amount: number) => ({ amount, text: usd(amount), rows: amount > 0 });

const GROUPS: ReportChartItem[] = AMOUNTS.map((pair, i) => ({
  key: String(i),
  label: NAMES[i] ?? '',
  values: pair.map(value),
}));
const DAYS: ReportChartItem[] = Array.from({ length: 30 }, (_, i) => {
  const issued = 120 + ((i * 97) % 390);
  const day = String(i + 1).padStart(2, '0');
  return {
    key: `2026-11-${day}`,
    label: `${day}/11`,
    values: [value(issued), value(Math.round(issued * (0.4 + ((i * 7) % 6) / 10)))],
  };
});

const meta = {
  title: 'Components/ReportChart',
  component: ReportChart,
  parameters: {
    docs: {
      description: {
        component:
          'A report’s figures as bars, for one or two series in one hue: the first of two outlined, the last filled, so it reads without colour. `kind="bars"` compares groups, their figures written beside the bars; `kind="time"` puts days or months from left to right in both directions and reads the one under the pointer above the plot. `amount` sets a length and nothing else; every written figure is given ready to read.\n\n**Accessibility.** A `role="group"` named by the required `aria-label`. A bar with rows is a button named «group، series: figure». A time chart has one Tab stop (the newest day first): Left and Right move to the day at that side, Home and End to the first and last; each column is named by its day and figures. The legend’s marks, the grid and the axis are decorative.',
      },
    },
  },
  args: { 'aria-label': 'الإيراد والتحصيل', kind: 'bars', series: ['الإيراد'], items: [] },
} satisfies Meta<typeof ReportChart>;

export default meta;
type Story = StoryObj<typeof meta>;

function Chart({
  kind,
  items,
  one = false,
}: {
  kind: 'bars' | 'time';
  items: ReportChartItem[];
  one?: boolean;
}) {
  const rtl = useDirection() === 'rtl';
  const series = rtl ? ['الإيراد', 'التحصيل'] : ['Issued', 'Collected'];
  return (
    <ReportChart
      aria-label={rtl ? 'الإيراد والتحصيل' : 'Issued and collected'}
      kind={kind}
      series={one ? series.slice(1) : series}
      items={one ? items.map((item) => ({ ...item, values: item.values.slice(1) })) : items}
      hint={
        rtl
          ? 'مرّر على يوم لتقرأ أرقامه، واضغطه لترى صفوفه.'
          : 'Point at a day to read it; press it for its rows.'
      }
      {...(kind === 'time' ? { topLabel: usd(509) } : {})}
      onOpen={nothing}
    />
  );
}

/** Groups: a figure beside each bar, each bar opening its rows. */
export const Groups: Story = { render: () => <Chart kind="bars" items={GROUPS} /> };

/** A month of days, nothing under the pointer. */
export const Days: Story = { render: () => <Chart kind="time" items={DAYS} /> };

/** One series: filled, with no legend. */
export const OneSeries: Story = { render: () => <Chart kind="bars" items={GROUPS} one /> };

/** A day reached from the keyboard, its figures read above the plot. */
export const ReadDay: Story = {
  parameters: { matrix: false },
  render: () => <Chart kind="time" items={DAYS} />,
  play: async ({ canvasElement }) => {
    canvasElement.querySelectorAll<HTMLElement>('[data-slot="report-plot"] button')[15]?.focus();
    await waitFor(async () => {
      await expect(canvasElement.querySelector('[data-slot="report-read"]')?.textContent).toContain(
        '16/11: ',
      );
    });
  },
};

const states = storyStates((label) => (
  <ReportChart
    aria-label={label}
    kind="bars"
    series={[label, 'التحصيل']}
    items={GROUPS.map((item) => ({ ...item, label }))}
    onOpen={nothing}
  />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
