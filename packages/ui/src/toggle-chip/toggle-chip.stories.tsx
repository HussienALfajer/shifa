// ToggleChip stories, as drawn on the approved prescription screen (owner, 2026-12-23): a set of
// choices, one's own quick adds, and the text states.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { storyStates } from '../../.storybook/story-states.tsx';
import { ToggleChip } from './toggle-chip.tsx';

const nothing = () => undefined;

const meta = {
  title: 'Components/ToggleChip',
  component: ToggleChip,
  args: { children: 'بعد الطعام', onClick: nothing },
  parameters: {
    docs: {
      description: {
        component:
          'A small rounded choice among a few ready ones («3 مرات», «بعد الطعام»), or a quick add of something of one’s own (`tone="mine"`, gold, with `icon="plus"`). `pressed` makes it a toggle that says its state; leave it out for a plain button. Put a set inside an element with `role="group"` and a name. For one choice of two or three that always holds, use SegmentedControl; for a filter that can be removed, Badge.\n\n**Accessibility.** A button, reached with Tab and pressed with Enter or Space; with `pressed` a screen reader hears whether it is on (aria-pressed). The pressed look is a thicker word and a darker edge, not colour alone. It is 44 px high under a finger.',
      },
    },
  },
} satisfies Meta<typeof ToggleChip>;

export default meta;
type Story = StoryObj<typeof meta>;

function Choices() {
  const [picked, setPicked] = useState('بعد الطعام');
  return (
    <div role="group" aria-label="التوقيت" className="flex flex-wrap gap-2">
      {['بلا توقيت', 'قبل الطعام', 'مع الطعام', 'بعد الطعام', 'عند النوم'].map((label) => (
        <ToggleChip
          key={label}
          pressed={picked === label}
          onClick={() => {
            setPicked(label);
          }}
        >
          {label}
        </ToggleChip>
      ))}
    </div>
  );
}

/** As in the line editor, and the doctor's favourites. */
export const Sheet: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <Choices />
      <div role="group" aria-label="مفضلتي" className="flex flex-wrap gap-2">
        <ToggleChip tone="mine" icon="plus" onClick={nothing}>
          <bdi dir="ltr">Paracetamol 500 mg</bdi>
        </ToggleChip>
        <ToggleChip tone="mine" icon="plus" disabled onClick={nothing}>
          <bdi dir="ltr">Loratadine 10 mg</bdi>
        </ToggleChip>
      </div>
    </div>
  ),
};

const states = storyStates((label) => (
  <ToggleChip pressed onClick={nothing}>
    {label}
  </ToggleChip>
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
