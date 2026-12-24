// SoundState and SoundResult stories, as on the approved sheet (owner, 2026-12-24,
// A10SheetComponents): every state of a screen's sound, every result of a call, and the text states.
// Every story renders in the eight combinations of direction × theme × density, checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { SoundResult, type SoundResultKind, SoundState } from './sound-state.tsx';

const RESULTS: readonly SoundResultKind[] = [
  'voice',
  'partial',
  'chime',
  'silent',
  'quiet',
  'muted',
  'missed',
  'undone',
  'none',
  'shown',
];

const meta = {
  title: 'Components/SoundState',
  component: SoundState,
  args: { state: 'on' },
  parameters: {
    docs: {
      description: {
        component:
          'How a waiting-room screen sounds now (A-10): `on`, `blocked` (amber: somebody must press the screen), `downloading` with its `percent`, `quiet` and `muted` with `until`, `show_only`, `off` and `unknown`. `label` says something else for a moment («تختبر الآن…»). `SoundResult` is the same chip for what one screen did with one call: `voice`, `partial`, `chime`, `silent`, `quiet`, `muted`, `missed`, `undone`, `shown` (it only shows) and `none` (no confirmation).\n\n**Accessibility.** Text with a decorative icon and no keyboard interaction: a screen reader hears the words. The colour is never alone. «سُمع» means that the device said it played the sound.',
      },
    },
  },
} satisfies Meta<typeof SoundState>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every state of a screen's sound. */
export const Sheet: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <SoundState state="on" />
      <SoundState state="blocked" />
      <SoundState state="downloading" percent={60} />
      <SoundState state="quiet" until="11:00" />
      <SoundState state="muted" until="10:55" />
      <SoundState state="show_only" />
      <SoundState state="unknown" />
      <SoundState state="off" />
      <SoundState state="on" label="تختبر الآن…" />
    </div>
  ),
};

/** What one screen did with one call. */
export const Results: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      {RESULTS.map((result) => (
        <SoundResult key={result} result={result} />
      ))}
    </div>
  ),
};

const states = storyStates((label) => <SoundState state="blocked" label={label} />);
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
