// WeekStrip stories, as on the approved sheet (owner, 2026-11-30, A04SheetWeekStrip): a doctor's
// week with the other branch, a conflict (409 `shift_overlap`), a temporary week with no other
// branch (Ramadan, to 24:00), a doctor without hours, loading, and a 358 px phone. Every story
// renders in the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { WeekStrip, type WeekStripSegment } from './week-strip.tsx';

const AM: WeekStripSegment = { from: '09:00', to: '13:00', kind: 'slot' };
const PM: WeekStripSegment = { from: '17:00', to: '21:00', kind: 'queue' };
const R: WeekStripSegment = { from: '10:00', to: '14:00', kind: 'slot' };
const N: WeekStripSegment = { from: '20:30', to: '23:30', kind: 'queue' };

const WEEK: WeekStripSegment[][] = [
  [AM],
  [AM],
  [AM, PM],
  [AM, { from: '17:00', to: '20:00', kind: 'other' }],
  [AM, PM],
  [AM, { from: '16:00', to: '19:00', kind: 'other' }],
  [],
];
const CONFLICT: WeekStripSegment[][] = [
  [AM],
  [AM],
  [AM, PM],
  [
    AM,
    { from: '16:00', to: '20:00', kind: 'conflict' },
    { from: '17:00', to: '20:00', kind: 'other' },
  ],
  [AM, PM],
  [AM, { from: '16:00', to: '19:00', kind: 'other' }],
  [],
];
const RAMADAN: WeekStripSegment[][] = [[R], [R], [N], [R], [N], [R], []];
const EMPTY: WeekStripSegment[][] = [[], [], [], [], [], [], []];

const meta = {
  title: 'Components/WeekStrip',
  component: WeekStrip,
  args: { days: WEEK },
  parameters: {
    docs: {
      description: {
        component:
          'A doctor’s week at a glance, on the hours form: seven lanes from Saturday on the branch’s hours (`from` 8 to `to` 24 by default), each with its `days[i]` segments: `slot` (by time, the brand colour), `queue` (by queue number, dashed), `other` (the doctor’s hours in another branch, hatched, read only; name it with `otherLabel`) and `conflict` (danger). A legend (by time and by queue always, other branch and conflict when present, as drawn) and the week’s days and hours; segments outside the axis are cut to it, their words keep their own times (`summary` replaces it, an empty string hides it). A tick every 2 hours, every 4 when compact or narrower than 480 px. `loading` shows a placeholder.\n\n**Accessibility.** A `role="group"` named by its title («الأسبوع في لمحة», `label`); no keyboard interaction, nothing inside takes focus. Each lane is a `role="img"` with its whole day in words («الثلاثاء: بالوقت 09:00–13:00، فرع آخر 17:00–20:00», «الجمعة: لا عمل»); the axis is hidden from screen readers, the legend and the summary are read as text. `aria-busy` while loading.',
      },
    },
  },
} satisfies Meta<typeof WeekStrip>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Dr Samer's week with his other branch. */
export const Week: Story = {};

/** A conflict with the other branch (409 `shift_overlap`). */
export const Conflict: Story = { args: { days: CONFLICT } };

/** A temporary week (Ramadan, to 24:00) with no other branch. */
export const Temporary: Story = { args: { days: RAMADAN } };

/** A doctor without hours. */
export const Empty: Story = { args: { days: EMPTY, summary: 'لا ساعات بعد' } };

/** Loading. */
export const Loading: Story = { args: { days: [], loading: true } };

/** A 358 px phone: a tick every 4 hours. */
export const Narrow: Story = {
  render: (args) => (
    // eslint-disable-next-line shifa/no-hardcoded-design-values -- story fixture: the 358 px phone of the sheet
    <div style={{ width: 358 }}>
      <WeekStrip {...args} />
    </div>
  ),
};

const states = storyStates((label) => <WeekStrip days={WEEK} label={label} otherLabel={label} />);
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
