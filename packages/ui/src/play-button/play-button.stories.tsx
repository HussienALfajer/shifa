// PlayButton stories, as on the approved sheet (owner, 2026-12-24, A10SheetComponents): at rest,
// playing, disabled, large, and the text states. Every story renders in the eight combinations of
// direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { PlayButton } from './play-button.tsx';

const nothing = () => undefined;

const meta = {
  title: 'Components/PlayButton',
  component: PlayButton,
  args: { playing: false, onPlay: nothing, onStop: nothing },
  parameters: {
    docs: {
      description: {
        component:
          'Listening to one clip or a whole call: «استمع», and «أوقفه» while it sounds (`playing`), with a line along its foot that fills over `durationMs`. The caller plays the sound and says when it ended. `label` gives other words at rest, `subject` names what is played in a list of many, `size="lg"` is for the page’s main listening.\n\n**Accessibility.** A native `button` pressed with Enter or Space; its words change with what the next press does. A screen reader hears the word, then the `subject`. The line stands still under reduced motion.',
      },
    },
  },
} satisfies Meta<typeof PlayButton>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet; playing without a length, so the picture stands still. */
export const Sheet: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <PlayButton playing={false} onPlay={nothing} onStop={nothing} />
      <PlayButton playing onPlay={nothing} onStop={nothing} />
      <PlayButton playing={false} onPlay={nothing} onStop={nothing} disabled />
      <PlayButton playing={false} onPlay={nothing} onStop={nothing} size="lg" />
    </div>
  ),
};

const states = storyStates((label) => (
  <PlayButton playing={false} onPlay={nothing} onStop={nothing} label={label} />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
