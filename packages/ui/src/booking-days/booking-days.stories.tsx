// BookingDays stories, as on the approved sheet (owner, 2026-12-24, A11SheetComponents): a week with a
// chosen day, a holiday and a full day, the strip of a phone, and the text states. Every story renders
// in the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { type BookingDay, BookingDays } from './booking-days.tsx';

const WEEK: BookingDay[] = [
  { date: '2026-12-24', weekday: 'الخميس', day: '24', free: '9 أوقات' },
  { date: '2026-12-25', weekday: 'الجمعة', day: '25', closed: 'holiday' },
  { date: '2026-12-26', weekday: 'السبت', day: '26', free: '12 وقتًا' },
  { date: '2026-12-27', weekday: 'الأحد', day: '27', free: '3 أوقات' },
  { date: '2026-12-28', weekday: 'الاثنين', day: '28', free: 'وقت واحد' },
  { date: '2026-12-29', weekday: 'الثلاثاء', day: '29', closed: 'full' },
  { date: '2026-12-30', weekday: 'الأربعاء', day: '30', free: 'وقتان' },
];

const meta = {
  title: 'Components/BookingDays',
  component: BookingDays,
  args: { days: WEEK, defaultValue: '2026-12-26' },
  parameters: {
    docs: {
      description: {
        component:
          'The days a patient may book (A-11a). Each `day` brings its weekday, its number and how many times are `free`, in words from the caller; `closed` (`holiday`, `full`) keeps it from being chosen and says why. Seven stand in a row; on a phone the strip scrolls sideways. `value` with `onValueChange`, or `defaultValue`.\n\n**Accessibility.** A radio group named «الأيام» (or `label`): one Tab stop, the arrows move and choose in reading order and pass over closed days, Space chooses. A screen reader hears each day whole: its name, number and free times, or why it is closed. The chosen day also says «مختار», never by colour alone.',
      },
    },
  },
} satisfies Meta<typeof BookingDays>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet. */
export const Sheet: Story = {};

/** A 358 px phone: the strip scrolls. */
export const Narrow: Story = {
  render: () => (
    <div className="flex w-(--shifa-width-90) max-w-full">
      <BookingDays days={WEEK} defaultValue="2026-12-24" className="min-w-0 sm:flex" />
    </div>
  ),
};

const states = storyStates((label) => (
  <BookingDays days={WEEK.slice(0, 3)} defaultValue="2026-12-24" label={label} />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
