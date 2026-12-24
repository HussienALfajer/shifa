// MessageState stories, as on the approved sheet (owner, 2026-12-24, A09SheetComponents): every
// state, one with its reason, and the text states. Every story renders in the eight combinations of
// direction × theme × density, checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { MessageState, type MessageStateKind } from './message-state.tsx';

const STATES: readonly MessageStateKind[] = [
  'sent',
  'delivered',
  'read',
  'waiting',
  'failed',
  'maybe',
  'dropped',
  'manual',
  'called',
];

const meta = {
  title: 'Components/MessageState',
  component: MessageState,
  args: { state: 'sent' },
  parameters: {
    docs: {
      description: {
        component:
          'What became of one message (A-09): `sent`, `delivered` and `read` are ticks beside their word; `waiting`, `failed`, `maybe` (WhatsApp did not say whether it went out), `dropped` (its reason went), `manual` and `called` (a member did it) are badges. `reason` says why under it; `label` replaces the words.\n\n**Accessibility.** Text with decorative icons and no keyboard interaction: a screen reader hears the words, never "tick, tick". The colour is never alone.',
      },
    },
  },
} satisfies Meta<typeof MessageState>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet. */
export const Sheet: Story = {
  render: () => (
    <div className="flex flex-wrap items-start gap-4">
      {STATES.map((state) => (
        <MessageState key={state} state={state} />
      ))}
      <MessageState state="failed" reason="الرقم ليس على واتساب" />
    </div>
  ),
};

const states = storyStates((label) => <MessageState state="failed" label={label} reason={label} />);
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
