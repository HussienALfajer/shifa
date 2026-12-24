// TimeButton stories, as on the approved sheet (owner, 2026-12-24, A11SheetComponents): free, chosen,
// taken meanwhile, and the text states. Every story renders in the eight combinations of direction ×
// theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { TimeButton } from './time-button.tsx';

const nothing = () => undefined;

const meta = {
  title: 'Components/TimeButton',
  component: TimeButton,
  args: { time: '09:45', onClick: nothing },
  parameters: {
    docs: {
      description: {
        component:
          'One free time on a patient’s page (A-11a), 44 px high (less in compact density, which no patient page uses). `state` is `free`, `chosen` or `gone` (taken meanwhile: dashed, struck through, not to be pressed). With `href` it is a link, for a page that must work without scripts; with `onClick` a button; with neither a time to read, where booking is by phone. Lay several in a grid of `--shifa-width-20`.\n\n**Accessibility.** A native link or button, reached with Tab and pressed with Enter (a button with Space too). A screen reader hears a chosen button as pressed (`aria-pressed`) and a chosen link as the current one. `label` replaces what is read when the time alone does not say enough («10:30، حُجز للتو»). The time always reads left to right.',
      },
    },
  },
} satisfies Meta<typeof TimeButton>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet, and a time only to read. */
export const Sheet: Story = {
  render: () => (
    <div className="grid grid-cols-4 gap-2">
      <TimeButton time="09:45" onClick={nothing} />
      <TimeButton time="10:15" state="chosen" onClick={nothing} />
      <TimeButton time="10:30" state="gone" label="10:30، حُجز للتو" onClick={nothing} />
      <TimeButton time="11:00" />
    </div>
  ),
};

const states = storyStates((label) => (
  <TimeButton time="10:15" label={`10:15، ${label}`} onClick={nothing} />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
