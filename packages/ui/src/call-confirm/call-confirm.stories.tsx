// CallConfirm stories, as on the approved sheet (owner, 2026-12-24, A10SheetComponents): with the
// recall beside it, under it on a narrow card, words alone, and the text states. Every story renders
// in the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { CallConfirm } from './call-confirm.tsx';

const recall = { label: 'إعادة نداء 13', onClick: () => undefined };

const meta = {
  title: 'Components/CallConfirm',
  component: CallConfirm,
  args: { text: 'لا رد من «شاشة الصالة» منذ 15 ث.', recall },
  parameters: {
    docs: {
      description: {
        component:
          'No screen said that a call was heard (A-10, criterion 22). `text` names the cause and the remedy: a disconnected screen (call the patient yourself), blocked sound (press the screen once), no answer. `recall` is the button beside the words, or under them with `actionPlace="below"` on a narrow card; without it only the words are drawn, for somebody who only reads. Draw it only while the call is unconfirmed: it goes with a late result, a heard recall or the next call.\n\n**Accessibility.** A `role="status"` named by its title: a screen reader says it when it appears, without taking the focus; so `text` never holds a running count. The recall is a native button (Enter or Space) named with the number.',
      },
    },
  },
} satisfies Meta<typeof CallConfirm>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet. */
export const Sheet: Story = {
  render: () => (
    <div className="grid gap-3">
      <CallConfirm text="لا رد من «شاشة الصالة» منذ 15 ث." recall={recall} />
      <CallConfirm text="ظهر الرقم على «شاشة الصالة» دون صوت." recall={recall} />
      <CallConfirm
        text="«شاشة الصالة» غير متصلة. نادِ المريض بنفسك."
        recall={recall}
        actionPlace="below"
        actionSize="md"
      />
      <CallConfirm text="«شاشة الصالة» غير متصلة." />
    </div>
  ),
};

const states = storyStates((label) => <CallConfirm text={label} recall={{ ...recall, label }} />);
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
