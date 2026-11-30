// SwatchPicker stories, as on the approved sheet (owner, 2026-11-30, A04SheetSwatchPicker): the
// eight booking palette colours with their names and usage counts, «نيلي» chosen; none chosen (a
// new type); disabled (a support session); a 358 px phone form in two columns. Every story renders
// in the eight combinations of direction × theme × density and is checked by axe; the keyboard
// path is a play story.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { storyStates } from '../../.storybook/story-states.tsx';
import { useDirection } from '../providers/direction-provider.tsx';
import { type BookingHue, SwatchPicker } from './swatch-picker.tsx';

const COUNTS = { teal: 1, blue: 1, plum: 1, rose: 1, amber: 1, olive: 1 } as const;

function Picker({ start, disabled }: { start: BookingHue | null; disabled?: boolean }) {
  const rtl = useDirection() === 'rtl';
  const [value, setValue] = useState(start);
  return (
    <SwatchPicker
      value={value}
      onValueChange={setValue}
      counts={COUNTS}
      hint={
        rtl
          ? 'ألوان لوحة الحجز الثابتة. الرقم: كم نوعًا يستعمل اللون.'
          : 'The fixed booking palette. The number: how many types use it.'
      }
      {...(disabled === undefined ? {} : { disabled })}
    />
  );
}

const meta = {
  title: 'Components/SwatchPicker',
  component: SwatchPicker,
  parameters: {
    docs: {
      description: {
        component:
          'The colour of an appointment type: one of the eight fixed booking palette colours (`BOOKING_HUES`), each swatch with its name written on it and, at its end, how many types use it (`counts`; a colour may repeat). The chosen swatch has a thick focus-coloured ring and heavier text. Four columns, two when narrower than 400 px. Controlled with `value` and `onValueChange` (null for none yet), or `defaultValue`; `disabled` for a read-only session; `label` (default «اللون») and `hint`.\n\n**Accessibility.** A `role="radiogroup"` named by its visible label; each swatch a `radio` named by its colour and its count («برقوقي، يستعمله 2»), so the choice never rests on seeing the colour. One Tab stop (the chosen colour, else the first); the arrows of the reading direction move and choose, Space chooses. Disabled swatches take no choice.',
      },
    },
  },
} satisfies Meta<typeof SwatchPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** «نيلي» chosen, with the usage counts and the hint. */
export const Chosen: Story = { render: () => <Picker start="indigo" /> };

/** A new type with no colour yet. */
export const NoneChosen: Story = { render: () => <Picker start={null} /> };

/** A support session sees and cannot change. */
export const Disabled: Story = { render: () => <Picker start="plum" disabled /> };

/** The phone form: 358 px, two columns. */
export const Narrow: Story = {
  render: () => (
    // eslint-disable-next-line shifa/no-hardcoded-design-values -- story fixture: the 358 px phone form of the sheet
    <div style={{ width: 358 }}>
      <Picker start="olive" />
    </div>
  ),
};

/** The keyboard: Tab lands on the chosen colour, the forward arrow chooses the next. */
export const Keyboard: Story = {
  parameters: { matrix: false },
  render: () => <Picker start="indigo" />,
  play: async ({ canvasElement }) => {
    const radios = within(canvasElement).getAllByRole('radio');
    await userEvent.tab();
    await expect(radios[2]).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect(radios[3]).toHaveAttribute('aria-checked', 'true');
  },
};

const states = storyStates((label) => <SwatchPicker label={label} defaultValue="teal" />);
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
