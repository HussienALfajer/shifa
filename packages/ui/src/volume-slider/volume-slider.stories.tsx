// VolumeSlider stories, as on the approved sheet (owner, 2026-12-24, A10SheetComponents): in the
// middle, at both ends, disabled, a screen's correction with its sign, and the text states. Every
// story renders in the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { VolumeSlider } from './volume-slider.tsx';

const meta = {
  title: 'Components/VolumeSlider',
  component: VolumeSlider,
  args: { label: 'مستوى الصوت', defaultValue: 80 },
  parameters: {
    docs: {
      description: {
        component:
          'How loud a branch or a time of the day speaks: 10 to 100 in tens, grown from the reading start, with its number beside it. With a negative `min` it is a correction (−50 to +50) and shows its sign. Controlled (`value` with `onValueChange`) or not (`defaultValue`).\n\n**Accessibility.** The browser’s own range field named by `label`: the arrow keys change it by a step (in Arabic the left arrow raises it), Home and End reach its ends. A screen reader hears the value with its percent sign. Say why it is disabled beside it.',
      },
    },
  },
} satisfies Meta<typeof VolumeSlider>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet. */
export const Sheet: Story = {
  render: () => (
    <div className="grid gap-2">
      <VolumeSlider label="مستوى الصوت 80" defaultValue={80} />
      <VolumeSlider label="مستوى الصوت 10" defaultValue={10} />
      <VolumeSlider label="مستوى الصوت 100" defaultValue={100} />
      <VolumeSlider label="مستوى الصوت 40" defaultValue={40} disabled />
      <VolumeSlider label="تصحيح شاشة الصالة" defaultValue={20} min={-50} max={50} />
      <VolumeSlider label="تصحيح شاشة الطابق" defaultValue={-30} min={-50} max={50} />
    </div>
  ),
};

const states = storyStates((label) => <VolumeSlider label={label} defaultValue={60} />);
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
