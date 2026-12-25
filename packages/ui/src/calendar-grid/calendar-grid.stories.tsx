// CalendarGrid stories, as on the approved sheet (owner, 2026-11-30, A04SheetCalendarGrid): a day
// with the now line (blocks in the booking colours, extra, confirmed, two at once, leave); evening
// queues, one full; a doctor's week (today, a day off); room columns; the month; read only; a
// 358 px phone; loading and empty. The matrix stories hold two columns, which fit its ~570 px cells;
// the sheet's three-doctor day and five-day week are the `…Wide` stories at full width. Every story
// renders in the eight combinations of direction × theme × density and is checked by axe; the
// keyboard path is a play story.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { storyStates } from '../../.storybook/story-states.tsx';
import { useDensity } from '../density/density-provider.tsx';
import { useDirection } from '../providers/direction-provider.tsx';
import { useTheme } from '../providers/theme-provider.tsx';
import { CalendarGrid, type CalendarGridProps } from './calendar-grid.tsx';
import { BASEL, LINA, month, name, QUEUES, ROOMS, SAMER, WEEK } from './story-data.ts';

const noop = () => undefined;

/**
 * The calendar as a screen holds it. A screen has one calendar region; the matrix draws eight,
 * so each takes its cell's direction, theme and density into its name (axe landmark-unique).
 */
function Calendar(props: CalendarGridProps) {
  const cell = `${useDirection()} ${useTheme()} ${useDensity()}`;
  return <CalendarGrid {...props} aria-label={`${props['aria-label']} · ${cell}`} />;
}

const meta = {
  title: 'Components/CalendarGrid',
  component: CalendarGrid,
  render: (args) => <Calendar {...args} />,
  args: {
    'aria-label': 'التقويم',
    columns: [LINA, BASEL],
    from: 9,
    to: 14,
    now: '10:40',
    onOpen: noop,
    onBook: noop,
  },
  parameters: {
    docs: {
      description: {
        component:
          'The appointments calendar: hours in rows (`from`–`to`, the branch’s time) and one column per doctor (a day), per day (a week, `dayNumber`, `today`) or per room (`icon`). Each column holds working bands (`work`: white, a press calls `onBook` with the column, the hours and the pressed time `at`, unless `readOnly`), `shades` (leave and closures, hatched with a word), `blocks` (an appointment in its type’s booking colour: time, name and type; `extra` dashed with «حجز إضافي»; `confirmed` with a check; `awaiting` with a clock; `lane` 0 and 1 for two at once) and `queues` (a queue shift «12 من 30» with its numbers; the count in the warning colour when full), or `offLabel` for a day off. `now` draws the now line. 64 px an hour, 48 compact; columns keep 150 px and the grid scrolls sideways. A block or queue with `href` is a link, else a button; `onOpen` gets its id (and, for a link, the click event to route in the app). `view="month"` shows `weeks` of days from Saturday with counts, marks and a fill bar; `onPickDay` gets the date. `loading` and `empty`.\n\n**Accessibility.** A region named by `aria-label` (one per screen). Each column is a `group` named by its title; each block a link or button named in reading order («10:15 name، type، حجز إضافي، مؤكد»), its visible words in that order; a short block shows only its time and name. Each queue is a `group` named by its count with a button of the same name; each working band a button «موعد جديد مع … بين 09:00 و13:00». Tab follows time within a column; Up and Down move within a column, the reading direction’s arrows to the item nearest in time in the neighbour column. The hour labels and the now line are hidden from screen readers. The month is a `grid` with weekday column headers: one Tab stop (today), the arrows move a day in the reading direction, Up and Down a week, Home and End to the week’s ends, Enter or Space picks the day. `aria-busy` while loading.',
      },
    },
  },
} satisfies Meta<typeof CalendarGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A day: two doctors, the now line at 10:40, leave after 12:00. */
export const Day: Story = {};

/** The sheet's day of three doctors at full width. */
export const DayWide: Story = {
  parameters: { matrix: false },
  args: { columns: [LINA, BASEL, SAMER] },
};

/** Evening queues: «12 من 30», and a full one with an extra number. */
export const Queues: Story = { args: { from: 17, to: 21, now: undefined, columns: QUEUES } };

/** One doctor's week: today and a day off (the matrix's two columns). */
export const Week: Story = {
  args: { from: 9, to: 13, now: undefined, columns: WEEK.slice(3) },
};

/** The sheet's five-day week at full width: a day of leave too. */
export const WeekWide: Story = {
  parameters: { matrix: false },
  args: { from: 9, to: 13, now: undefined, columns: WEEK },
};

/** A column per room, chair or device: its icon, the doctor in each block. */
export const Rooms: Story = {
  args: { from: 9, to: 12, now: undefined, columns: ROOMS.slice(1) },
};

/** The month view. */
export const Month: Story = {
  args: { view: 'month', 'aria-label': 'كانون الأول 2026', weeks: month(), onPickDay: noop },
};

/** Read only (accounting, a support session): working hours do not book. */
export const ReadOnly: Story = {
  args: { columns: [LINA], to: 12, now: undefined, readOnly: true },
};

/** A doctor's phone: one column at 358 px. */
export const Narrow: Story = {
  render: (args) => (
    // eslint-disable-next-line shifa/no-hardcoded-design-values -- story fixture: the 358 px phone of the sheet
    <div style={{ width: 358 }}>
      <Calendar {...args} columns={[LINA]} to={12} />
    </div>
  ),
};

/** Loading the appointments. */
export const Loading: Story = { args: { loading: true } };

/** No working hours yet. */
export const Empty: Story = {
  args: {
    columns: [],
    empty: {
      title: 'لم تُضبط أوقات العمل بعد',
      description: 'لا يُحجز موعد قبل أن تُضبط أوقات عمل الأطباء في هذا الفرع.',
      action: { label: 'اضبط أوقات العمل', onClick: noop },
    },
  },
};

/** The keyboard: down a column, then across to the nearest in time. */
export const Keyboard: Story = {
  parameters: { matrix: false },
  args: { readOnly: true },
  play: async ({ canvasElement }) => {
    const buttons = within(canvasElement).getAllByRole('button');
    buttons[0]?.focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(buttons[1]).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect(document.activeElement?.getAttribute('aria-label')).toContain(name(5));
  },
};

const states = storyStates((label) => (
  <Calendar
    aria-label={label}
    from={9}
    to={11}
    columns={[
      {
        id: 'x',
        title: label,
        sub: label,
        work: [{ from: '09:00', to: '11:00' }],
        blocks: [{ id: 'x1', from: '09:00', to: '10:00', title: label, sub: label, hue: 'indigo' }],
      },
    ]}
  />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
