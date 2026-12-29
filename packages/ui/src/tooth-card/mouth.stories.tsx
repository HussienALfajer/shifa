// The mouth of @shifa/mouth with the card, the picker and the legend around it (slice B-01-04), as
// a visit will put them together: the approved solid mouth, and the flat one in its place.
import { Mouth, marksOf, mouthWords } from '@shifa/mouth';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { waitFor, within } from 'storybook/test';
import { storyStates } from '../../.storybook/story-states.tsx';
import {
  ADULT,
  DentalChart,
  MIXED,
  MIXED_RECORDS,
  RECORDS,
  say,
} from '../../test/dental-chart.tsx';
import { ChartMark, ToothSign } from '../chart-legend/chart-mark.tsx';

const meta = {
  title: 'Components/Mouth',
  component: DentalChart,
  args: { drawing: 'flat' },
  parameters: {
    // Once, not in eight combinations: the mouth lies on a light sheet from left to right in all of
    // them, and the parts around it have a story each.
    matrix: false,
    docs: {
      description: {
        component:
          'The dental chart’s drawing (`Mouth` of `@shifa/mouth`) with `ToothCard`, `ItemPicker` and `ChartLegend`. Two drawings take the same records and give the same presses: the solid one, and the flat one for a device without WebGL or too weak for it (`useDrawing` chooses, and the person may). The mark on a tooth and the sign beside its number are given by this package (`pieces`), so the legend shows the very same.\n\n**Accessibility.** Every tooth is a button in both drawings, named by its number, its name and all it has, and pressed when it is chosen. One Tab stop for the mouth: the arrow keys go from tooth to tooth, Enter and Space choose. A screen reader needs no picture: the surfaces are buttons on the card.',
      },
    },
  },
} satisfies Meta<typeof DentalChart>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The flat drawing. */
export const Flat: Story = {};
/** The approved, solid drawing. Checked by its play, not by its pixels: a graphics card draws it. */
export const Solid: Story = {
  args: { drawing: 'solid' },
  play: async ({ canvasElement }) => {
    await waitFor(() => within(canvasElement).getByRole('button', { name: /^السن 46/ }), {
      timeout: 20_000,
    });
  },
};

/** A child's mouth with milk and permanent teeth, solid. */
export const SolidMixed: Story = {
  ...Solid,
  args: { drawing: 'solid', teeth: MIXED, start: MIXED_RECORDS, tooth: 75 },
  play: async ({ canvasElement }) => {
    await waitFor(() => within(canvasElement).getByRole('button', { name: /^السن 75/ }), {
      timeout: 20_000,
    });
  },
};
/** The same mouth, flat. */
export const FlatMixed: Story = {
  args: { teeth: MIXED, start: MIXED_RECORDS, tooth: 75 },
};

const states = storyStates((label) => (
  <Mouth
    drawing="flat"
    teeth={ADULT}
    marks={marksOf(ADULT, RECORDS)}
    chosen={[46]}
    words={{ ...mouthWords(say), upper: label, lower: label }}
    labelOf={(n) => `${String(n)} ${label}`}
    pieces={{
      mark: (tone) => <ChartMark tone={tone} />,
      sign: ({ sign, planned }) => <ToothSign sign={sign} planned={planned} />,
    }}
    onPress={() => undefined}
    onFail={() => undefined}
    lens={null}
  />
));
export const LongArabicLabel = states['LongArabicLabel'];
export const MixedDirection = states['MixedDirection'];
export const Zoom200 = states['Zoom200'];
export const ReducedMotion = states['ReducedMotion'];
