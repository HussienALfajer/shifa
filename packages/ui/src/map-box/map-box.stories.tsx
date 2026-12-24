// MapBox stories, as on the approved sheet (owner, 2026-12-24, A11SheetComponents): before it is asked
// for, open with a drawn stand-in for the app's map, and the text states. Every story renders in the
// eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { Button } from '../button/button.tsx';
import { MapBox } from './map-box.tsx';

const meta = {
  title: 'Components/MapBox',
  component: MapBox,
  args: { label: 'خريطة فرع الشهباء' },
  parameters: {
    docs: {
      description: {
        component:
          'The frame a map stands in (A-11a, criteria 9 and 45). Until the person asks, `ask` holds the button and `note` why nothing was loaded; then the app gives its own map as `children` and the frame adds the credit that OpenStreetMap’s licence asks for. `tall` for the opened map. This package draws no map. It holds no hook, so `@shifa/ui/server` offers it too.\n\n**Accessibility.** A screen reader hears a group named by `label` («خريطة فرع الشهباء»). It takes no keys of its own: the button and the map inside bring theirs, and the address always stands in words beside the map.',
      },
    },
  },
} satisfies Meta<typeof MapBox>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The two states of the sheet. */
export const Sheet: Story = {
  render: () => (
    <div className="grid gap-4 sm:grid-cols-2">
      <MapBox
        label="خريطة فرع الشهباء"
        ask={<Button>أظهر الخريطة</Button>}
        note="تُحمَّل عند الطلب فقط."
      />
      <MapBox label="خريطة فرع الجميلية" tall>
        <div className="size-full bg-status-success-bg" />
      </MapBox>
    </div>
  ),
};

const states = storyStates((label) => (
  <MapBox label={label} ask={<Button>{label}</Button>} note={label} />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
