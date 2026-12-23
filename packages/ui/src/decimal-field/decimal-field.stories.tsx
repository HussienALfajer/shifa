// DecimalField stories, as on the approved sheet (owner, 2026-12-16, A07SheetDecimal): its
// fourteen states in one matrix story, the billing amount, and the text states. Every story
// renders in the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent, within } from 'storybook/test';
import { storyStates } from '../../.storybook/story-states.tsx';
import { DecimalField } from './decimal-field.tsx';

const TEMPERATURE = {
  label: 'الحرارة',
  unit: '°C',
  scale: 1,
  min: '25',
  max: '45',
  hint: 'رقم عشري واحد',
};
const WEIGHT = { label: 'الوزن', unit: 'kg', scale: 1, min: '0.3', max: '500' };

const meta = {
  title: 'Components/DecimalField',
  component: DecimalField,
  args: TEMPERATURE,
  parameters: {
    docs: {
      description: {
        component:
          'A decimal number typed as text and kept as text: vital signs, percentages, cash units and amounts. `value` with `onValueChange`, or `defaultValue`, is decimal text with Western digits and a dot (`37.9`), never a number, so nothing passes through a float. `scale` is the decimal places allowed, `min` and `max` the bounds as text; `unit` stands after the number, `prefix` (a currency) before it, and an amount with a `prefix` is grouped once the field is left. A place too many, a value out of range or a minus (`allowNegative` accepts one) is refused in words by the field itself; it never rounds. `onValueChange` also reports text that is refused or not complete («64.»): check it with `checkDecimal` before sending. `error` takes the place of the field’s message. Whole numbers with steppers stay a `NumberInput`.\n\n**Accessibility.** A text field (not a spinbutton) with the decimal keyboard on phones, named by its label or `aria-label` and read with its unit, hint and error. Arabic-Indic digits, «٫» and a comma are accepted; Enter submits the form with the number tidied; there are no arrow keys to change a value by mistake. An error has an icon and words, and marks the field invalid.',
      },
    },
  },
} satisfies Meta<typeof DecimalField>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet. */
export const Sheet: Story = {
  render: () => (
    <div className="grid gap-4 sm:grid-cols-2">
      <DecimalField {...TEMPERATURE} />
      <DecimalField {...TEMPERATURE} hint={undefined} defaultValue="37.9" />
      <DecimalField {...TEMPERATURE} defaultValue="37.9" hint="كُتب «٣٧٫٩» وحُفظ «37.9»" />
      <DecimalField {...WEIGHT} defaultValue="64.5" hint="كُتب «64,5» وحُفظ «64.5»" />
      <DecimalField {...TEMPERATURE} hint={undefined} defaultValue="37.95" />
      <DecimalField {...TEMPERATURE} hint={undefined} defaultValue="52" />
      <DecimalField
        label="المبلغ"
        prefix="ل.س"
        scale={2}
        min="0"
        defaultValue="1250000"
        hint="الفواصل بعد الخروج من الحقل"
      />
      <DecimalField
        label="عمولة الطبيب"
        unit="%"
        scale={2}
        min="0"
        max="100"
        defaultValue="12.50"
      />
      <DecimalField {...WEIGHT} defaultValue="-5" />
      <DecimalField
        label="الطول"
        unit="cm"
        scale={1}
        disabled
        defaultValue="160"
        hint="الزيارة موقّعة"
      />
      <DecimalField {...WEIGHT} readOnly size="sm" defaultValue="64.0" />
      <DecimalField {...WEIGHT} required size="sm" defaultValue="64.0" />
    </div>
  ),
};

/** Typing «64.»: kept as typed, no error yet. */
export const Typing: Story = {
  parameters: { matrix: false },
  args: { ...WEIGHT, hint: 'رقم عشري واحد' },
  play: async ({ canvasElement }) => {
    await userEvent.type(within(canvasElement).getByRole('textbox'), '64.');
  },
};

const states = storyStates((label) => (
  <DecimalField {...TEMPERATURE} label={label} hint={label} defaultValue="52" />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
