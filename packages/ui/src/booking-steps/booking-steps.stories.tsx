// BookingSteps stories, as on the approved sheet (owner, 2026-12-24, A11SheetComponents): the second and
// the last step, and the text states. Every story renders in the eight combinations of direction ×
// theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { BookingSteps } from './booking-steps.tsx';

const meta = {
  title: 'Components/BookingSteps',
  component: BookingSteps,
  args: { step: 2, label: 'لمن الموعد' },
  parameters: {
    docs: {
      description: {
        component:
          'Where a patient stands in a booking (A-11a): a bar for each step and the words «الخطوة 2 من 4: لمن الموعد». `step` counts from 1, `total` is 4 by default, `label` names the step. For a short path that goes forward one step at a time; not for tabs.\n\n**Accessibility.** It takes no focus: no keyboard interaction. The bars are hidden from a screen reader; the sentence under them says the same, so nothing hangs on the colour. The caller moves the focus to the new step’s heading.',
      },
    },
  },
} satisfies Meta<typeof BookingSteps>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet. */
export const Sheet: Story = {
  render: () => (
    <div className="flex flex-col gap-5">
      <BookingSteps step={2} label="لمن الموعد" />
      <BookingSteps step={4} label="المراجعة" />
    </div>
  ),
};

const states = storyStates((label) => <BookingSteps step={3} label={label} />);
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
