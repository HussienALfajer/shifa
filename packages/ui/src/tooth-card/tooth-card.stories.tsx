// The tooth card (slice B-01-04), as on the approved dental chart (design/screens/dental-chart,
// 2026-12-28): no tooth, a back tooth with what its surfaces hold, a front tooth, an empty place.

import { marksOf, ToothPicture } from '@shifa/mouth';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { storyStates } from '../../.storybook/story-states.tsx';
import { ADULT, cardOf, RECORDS } from '../../test/dental-chart.tsx';
import { Button } from '../button/button.tsx';
import { ToothCard, type ToothCardProps } from './tooth-card.tsx';

const MARKS = marksOf(ADULT, RECORDS);
const none = () => undefined;
const picture = (n: number) => {
  const marks = MARKS[n];
  return marks === undefined ? undefined : (
    <ToothPicture drawing="flat" n={n} marks={marks} picked={[]} onSurface={none} canvas={null} />
  );
};
const of = (n: number): ToothCardProps => ({
  ...cardOf(n, MARKS[n], RECORDS),
  picture: picture(n),
});

/** The choice is held here, as a screen holds it. */
function Held(props: ToothCardProps) {
  const [picked, setPicked] = useState(props.picked ?? []);
  return <ToothCard {...props} picked={picked} onPickedChange={setPicked} />;
}

const meta = {
  title: 'Components/ToothCard',
  component: ToothCard,
  args: of(16),
  render: (args) => <Held {...args} />,
  parameters: {
    docs: {
      description: {
        component:
          'The tooth chosen on the dental chart: its number and name, a picture of it enlarged, and its `surfaces` as buttons for the next record (`picked` with `onPickedChange`). A surface shows by the marks of the legend what it already `held`s. `together` adds one press for several surfaces (MOD), on a back tooth only. `tooth: null` says how to choose one, and a `gone` tooth has no surfaces. `action` stands at the end of the head; `children` under the surfaces, for what is recorded.\n\n**Accessibility.** A named group with a heading. The surfaces are toggle buttons in a named group: Tab reaches each, Enter and Space press it. A screen reader hears the surface in the dentist’s word and in plain words, then what it holds. The picture is decoration.',
      },
    },
  },
} satisfies Meta<typeof ToothCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A back tooth with a filling on three surfaces. */
export const BackTooth: Story = {};
/** Surfaces chosen for the next record, one of them holding something. */
export const Picked: Story = { args: { ...of(14), picked: ['O', 'M'] } };
/** A front tooth: a biting edge, and no MOD. */
export const FrontTooth: Story = {
  args: { ...of(23), action: <Button size="sm">اشرح هذا السن</Button> },
};
/** No tooth stands here. */
export const Gone: Story = { args: of(28) };
/** Nothing chosen yet. */
export const Empty: Story = { args: { tooth: null, picture: undefined } };

const states = storyStates((label) => (
  <ToothCard {...of(16)} tooth={{ number: '16', name: label }} />
));
export const LongArabicLabel = states['LongArabicLabel'];
export const MixedDirection = states['MixedDirection'];
export const Zoom200 = states['Zoom200'];
export const ReducedMotion = states['ReducedMotion'];
