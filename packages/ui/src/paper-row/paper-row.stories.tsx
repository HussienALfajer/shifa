// PaperRow stories, as on the approved sheet (owner, 2026-12-24, A11SheetComponents): every state, a
// phone's width, and the text states. Every story renders in the eight combinations of direction ×
// theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { PaperRow } from './paper-row.tsx';

const nothing = () => undefined;

const meta = {
  title: 'Components/PaperRow',
  component: PaperRow,
  args: { title: 'الهوية', state: 'ready', detail: 'صورة · 1.8 م.ب', onPick: nothing },
  parameters: {
    docs: {
      description: {
        component:
          'One paper of a doctor’s verification (A-11a, criterion 2). `state` gives its words, its colour and its one action: `missing` («أضف»), `uploading`, `ready` («بدّل»), `rejected` before it was sent («اختر غيرها»), `returned` by the platform («أضف صورة جديدة»), `in_review` and `accepted` (no action). `detail` is what it is, how far it has gone or why it was refused; `note` what the platform wrote. `thumbnail` is an object URL of the picture chosen on this device: a paper already sent is never shown again. `onPick` opens the file chooser; without it the row is only read.\n\n**Accessibility.** A group named by the paper. Its button is named with the paper («أضف: ترخيص المزاولة»), reached with Tab and pressed with Enter or Space. A screen reader hears a change of state once, politely, and not each percent. Every state has words and an icon, never colour alone.',
      },
    },
  },
} satisfies Meta<typeof PaperRow>;

export default meta;
type Story = StoryObj<typeof meta>;

const rows = (
  <div className="flex flex-col gap-3">
    <PaperRow title="ترخيص المزاولة" state="missing" onPick={nothing} />
    <PaperRow title="شهادة الطب" state="uploading" detail="يُرفع: 60٪ من 4.2 م.ب" />
    <PaperRow title="الهوية" state="ready" detail="صورة · 1.8 م.ب" onPick={nothing} />
    <PaperRow
      title="شهادة الطب"
      state="rejected"
      detail="حجمها 14 م.ب، والحد 10."
      onPick={nothing}
    />
    <PaperRow
      title="ترخيص المزاولة"
      state="returned"
      detail="أُعيدت اليوم 09:05"
      note="كتب فريق شفاء: «رقم الترخيص غير مقروء»."
      onPick={nothing}
    />
    <PaperRow title="شهادة الطب" state="in_review" detail="PDF · 2.1 م.ب" />
    <PaperRow title="الهوية" state="accepted" detail="صورة · 1.8 م.ب" />
  </div>
);

/** The states of the sheet. */
export const Sheet: Story = { render: () => rows };

/** A phone: the badge and the button go under the words. */
export const Narrow: Story = {
  render: () => <div className="w-(--shifa-width-80) max-w-full">{rows}</div>,
};

const states = storyStates((label) => (
  <PaperRow title={label} state="returned" detail={label} note={label} onPick={nothing} />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
