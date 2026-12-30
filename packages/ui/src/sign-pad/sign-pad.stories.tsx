// SignPad stories, as on the approved drawings of treatment plans (design/screens/dental-plans,
// 2026-12-29): empty, signed, and the text states.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { storyStates } from '../../.storybook/story-states.tsx';
import { SignPad, type SignPadStroke } from './sign-pad.tsx';

/** A made-up scribble: nobody's signature. */
const INK: readonly SignPadStroke[] = [
  { points: [150, 128, 182, 62, 204, 118, 236, 70, 262, 126, 300, 84, 338, 120, 392, 96] },
  { points: [214, 40, 216, 41] },
  { points: [170, 152, 300, 146, 430, 150] },
];

function Held({ label = 'توقيع المريض', start = [] }: { label?: string; start?: typeof INK }) {
  const [value, setValue] = useState(start);
  return <SignPad label={label} value={value} onValueChange={setValue} />;
}

const meta = {
  title: 'Components/SignPad',
  component: SignPad,
  args: { label: 'توقيع المريض', value: [], onValueChange: () => undefined },
  parameters: {
    docs: {
      description: {
        component:
          'The box a patient signs in, with a finger, a pen or a mouse. It gives strokes in the box’s own units (600 by 180), never a picture, so what is kept does not depend on the screen and paper draws it sharp. Whether there is enough ink to be a signature is the caller’s rule. Clear it when what is signed for changes: a signature stands for what the person saw.\n\n**Accessibility.** The box is an image: a screen reader hears whose signature it is and whether it is signed; the button that clears it is reached with Tab. Drawing has no way by keyboard, so the screen always offers one that needs none beside it (an answer confirmed in words). Scrolling with a finger starts outside the box.',
      },
    },
  },
} satisfies Meta<typeof SignPad>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Empty, and signed. */
export const Sheet: Story = {
  render: () => (
    <div className="flex max-w-(--shifa-size-dialog) flex-col gap-6">
      <Held />
      <Held label="توقيع ولي الأمر" start={INK} />
    </div>
  ),
};

const states = storyStates((label) => <Held label={label} start={INK} />);
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
