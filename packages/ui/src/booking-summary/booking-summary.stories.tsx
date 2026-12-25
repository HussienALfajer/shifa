// BookingSummary stories, as on the approved sheet (owner, 2026-12-24, A11SheetComponents): kept, almost
// over, and kept until an hour, and the text states. The clock stands still, so a screenshot is the
// same each time. Every story renders in the eight combinations of direction × theme × density and is
// checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { BookingSummary } from './booking-summary.tsx';

const nothing = () => undefined;
const atZero = () => 0;
const WHEN = 'الخميس 24/12/2026، 10:15';
const TYPE = 'استشارة جديدة';

const meta = {
  title: 'Components/BookingSummary',
  component: BookingSummary,
  args: { title: WHEN, detail: TYPE, endsAt: 275_000, now: atZero, onChange: nothing },
  parameters: {
    docs: {
      description: {
        component:
          'The time a patient chose, at the top of every booking step (A-11a). `title` and `detail` are words from the caller; `endsAt` (the device’s own milliseconds) starts the count «محجوز لك 4:35», which warns under a minute; `endsAtTime` shows the hour instead of the count. `onPhase` tells the page `held`, `soon` and `ended`; `onChange` adds «غيّر».\n\n**Accessibility.** The button is reached with Tab; `changeLabel` says what it changes. The ticking count is hidden from a screen reader, which hears it at five minutes, at one minute and at the end. The warning is said in words, not by its colour alone.',
      },
    },
  },
} satisfies Meta<typeof BookingSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet. */
export const Sheet: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <BookingSummary title={WHEN} detail={TYPE} endsAt={275_000} now={atZero} onChange={nothing} />
      <BookingSummary title={WHEN} detail={TYPE} endsAt={48_000} now={atZero} onChange={nothing} />
      <BookingSummary
        title={WHEN}
        detail={TYPE}
        endsAt={600_000}
        endsAtTime="09:52"
        now={atZero}
        onChange={nothing}
      />
      <BookingSummary title={WHEN} detail={TYPE} />
    </div>
  ),
};

const states = storyStates((label) => (
  <BookingSummary title={label} detail={TYPE} endsAt={275_000} now={atZero} onChange={nothing} />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
