// CallFlash stories, as on the approved sheet (owner, 2026-12-01, A05SheetTv): a call filling the
// waiting-room display, calls queued behind it, and the 1280×720 size. Shown long enough to look
// at; the frame does not breathe under reduced motion. Every story renders in the eight
// combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { CallFlash, type CallFlashProps } from './call-flash.tsx';

/** The screen the call covers: positioned, at the TV's proportions. */
function Screen({ small = false, ...props }: CallFlashProps & { small?: boolean }) {
  return (
    <div className={small ? 'tv-720' : undefined}>
      <div
        className="tv relative tv-h-270 tv-w-480 max-w-full overflow-hidden bg-bg-app"
        data-theme="dark"
      >
        <CallFlash {...props} />
      </div>
    </div>
  );
}

const CALL = { id: 'c1', number: 13, to: 'العيادة 3' };

const meta = {
  title: 'Components/CallFlash',
  component: CallFlash,
  args: { call: CALL, duration: 3_600_000 },
  render: (args) => <Screen {...args} />,
  parameters: {
    // A TV component: always dark and screen-sized, so one copy at the page's width; both
    // directions are tested in call-flash.test.tsx.
    matrix: false,
    docs: {
      description: {
        component:
          'A called number on the waiting-room display (A-05): it covers its positioned parent (the screen) for `duration` (8000 ms by default) on the brand colour inside a gold frame: «الرقم», the number (448 px on 1080p), «← العيادة 3», and `queued` calls named at the bottom. `onDone` runs with the call’s id when it ends; the same `call.id` again (a reconnect replaying it) is reported done at once and never shown twice. The speaking screen (A-10-04) keeps its own time with `duration={null}`: the call stays while it is given. `sounds` shows the moving bars, `call.recall` «إعادة نداء», `test` the calmer sound test. Always dark; the frame breathes twice, never under reduced motion.\n\n**Accessibility.** A `role="alert"`, so a screen reader says the number and the room at once; no keyboard interaction. The call is also spoken and chimed by the screen (A-05-12).',
      },
    },
  },
} satisfies Meta<typeof CallFlash>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A call at 1920×1080 (scaled to the frame). */
export const Call: Story = {};

/** Calls queued behind it. */
export const Queued: Story = {
  args: {
    queued: [
      { number: 7, to: 'العيادة 1' },
      { number: 4, to: 'العيادة 2' },
    ],
  },
};

/** Heard: the bars move (A-10-04). */
export const Heard: Story = { args: { sounds: true } };

/** The same number called again. */
export const Recall: Story = { args: { call: { ...CALL, recall: true }, sounds: true } };

/** A sound test: it calls nobody. */
export const Test: Story = {
  args: { call: { id: 't1', number: 1, to: '' }, sounds: true, test: true },
};

/** At 1280×720. */
export const Small: Story = { render: (args) => <Screen small {...args} /> };

const states = storyStates((label) => (
  <Screen call={{ id: 'x', number: 13, to: label }} duration={3_600_000} />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
