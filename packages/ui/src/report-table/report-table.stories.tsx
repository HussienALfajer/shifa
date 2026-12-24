// Report table stories, as on the approved sheet (owner, 2026-12-24, A12SheetComponents): figures
// that open rows, a warning, a total, and a long table cut to its first rows. Every story renders in
// the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { people } from '../../test/fixtures.ts';
import { Badge } from '../badge/badge.tsx';
import { ReportTable, type ReportTableRow } from './report-table.tsx';

const nothing = () => undefined;
const NAMES = people(16, { prefix: 'د. ' }).map((p) => p.name);
const COLUMNS = ['الطبيب', 'الملغى', 'الإيراد', 'السابق'];
const ROWS: ReportTableRow[] = [
  {
    key: 'a',
    label: NAMES[0] ?? '',
    sub: 'فرع الشهباء',
    cells: [
      { text: '80.00 دولار' },
      { text: '3,077.81 دولار', onOpen: nothing },
      { text: '1,788.64 دولار', tone: 'muted' },
    ],
  },
  {
    key: 'b',
    label: NAMES[1] ?? '',
    badge: <Badge tone="warning">متأخر</Badge>,
    cells: [
      { text: 'ناقص 2.00 دولار', tone: 'warning' },
      { text: '—' },
      { text: '—', tone: 'muted' },
    ],
  },
];

const meta = {
  title: 'Components/ReportTable',
  component: ReportTable,
  parameters: {
    docs: {
      description: {
        component:
          'A report’s groups with their figures. A figure with `onOpen` is underlined and opens the rows behind it; `sub` shows the amount in its own currency, `tone` mutes or warns. Below 768 px every row is a card naming each figure, and «—» is left out. More rows than `cap` (and a few) wait behind «أظهر الباقي». `total` is the server’s: the table adds nothing.\n\n**Accessibility.** A table named by `caption`, with each `role` written out so a screen reader still hears rows and columns in the phone’s cards. Each figure with rows is a button named «column، row: figure», reached with Tab. A table wider than its place scrolls inside its own region, a Tab stop moved with the Arrow keys.',
      },
    },
  },
  args: { caption: 'حسب الطبيب', columns: COLUMNS, rows: ROWS },
} satisfies Meta<typeof ReportTable>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Figures, a warning, a total and a note. */
export const Table: Story = {
  args: {
    total: {
      label: 'المجموع',
      cells: [{ text: '82.00 دولار' }, { text: '3,077.81 دولار' }, { text: '1,788.64 دولار' }],
    },
    note: 'كل صف بعملة فاتورته.',
  },
};

/** Sixteen rows, twelve shown. */
export const Long: Story = {
  args: {
    rows: NAMES.map((label, i) => ({
      key: String(i),
      label,
      cells: [
        { text: '—' },
        { text: `${String(900 - i * 40)}.00 دولار`, onOpen: nothing },
        { text: '—' },
      ],
    })),
  },
};

const states = storyStates((label) => (
  <ReportTable
    caption={label}
    columns={[label, 'الإيراد']}
    rows={[{ key: 'a', label, sub: label, cells: [{ text: '3,077.81', onOpen: nothing }] }]}
    note={label}
  />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
