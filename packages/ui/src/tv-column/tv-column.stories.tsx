// TvColumn stories, as on the approved sheet (owner, 2026-12-01, A05SheetTv): four rooms of the
// waiting-room display (a delayed doctor, a doctor not started yet), the rooms-only setting, and
// the same at 1280×720. Always dark. Every story renders in the eight combinations of direction ×
// theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { DOCTORS } from '../../test/fixtures.ts';
import { TvColumn, type TvColumnProps } from './tv-column.tsx';

const name = (i: number) => DOCTORS[i]?.name ?? '';
const ROOMS: TvColumnProps[] = [
  { room: 'العيادة 1', doctor: name(0), now: 8, next: [9, 10, 11], waiting: 3 },
  { room: 'العيادة 2', doctor: name(1), now: 3, next: [6, 4, 5], delay: 'متأخر 15 د', waiting: 3 },
  { room: 'العيادة 3', doctor: name(2), now: 12, next: [13, 15, 14], waiting: 4 },
  {
    room: 'العيادة 4',
    doctor: name(3),
    now: null,
    nowLabel: 'تبدأ 11:00',
    next: [1],
    waiting: 1,
    quiet: true,
  },
];

function Row({ rooms, small = false }: { rooms: TvColumnProps[]; small?: boolean }) {
  return (
    <div className={small ? 'tv-720' : undefined}>
      <div className="tv flex tv-gap-6 bg-bg-app tv-p-5" data-theme="dark">
        {rooms.map((r) => (
          <TvColumn key={r.room} {...r} className="flex-1" />
        ))}
      </div>
    </div>
  );
}

const meta = {
  title: 'Components/TvColumn',
  component: TvColumn,
  args: ROOMS[1] ?? { room: '' },
  parameters: {
    // A column is a region named by its room. The matrix draws the same column eight times, so the
    // names repeat across copies; a screen has one column per room.
    a11y: { config: { rules: [{ id: 'landmark-unique', enabled: false }] } },
    docs: {
      description: {
        component:
          'One room on the waiting-room display (A-05), always dark: the `room` (or `doctor` under it; absent when the branch shows rooms only), «الآن» with `now` large (184 px on 1080p; a dash when null), `nowLabel` («تبدأ 11:00»), «التالي» with the first three of `next`, the `delay` badge and the `waiting` count; `quiet` mutes the number before the shift. Sizes are counts of the TV unit: `tv-720` on the screen makes them two thirds for 1280×720.\n\n**Accessibility.** A `role="region"` named by the room; a screen reader reads its numbers as text; no keyboard interaction, nothing inside takes focus. Contrast at least 7:1 on the dark surface for reading across the hall.',
      },
    },
  },
} satisfies Meta<typeof TvColumn>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One room with a delay. */
export const Column: Story = {};

/** Four rooms at 1920×1080: one delayed, one not started. */
export const Screen: Story = {
  parameters: { matrix: false },
  render: () => <Row rooms={ROOMS} />,
};

/** Rooms only, at 1280×720. */
export const RoomsOnly720: Story = {
  parameters: { matrix: false },
  render: () => <Row small rooms={ROOMS.map((r) => ({ ...r, doctor: undefined }))} />,
};

const states = storyStates((label) => <TvColumn room={label} doctor={label} now={3} next={[6]} />);
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
