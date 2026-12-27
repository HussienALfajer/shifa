// Branch lines stories, as on the approved home page (owner, 2026-12-26, A13Home). Every story renders in
// the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { useDirection } from '../providers/direction-provider.tsx';
import { type BranchLine, BranchLines } from './branch-lines.tsx';

const nothing = () => undefined;
const HEADS = {
  name: 'الفرع',
  figures: ['في الانتظار', 'انتهى'],
  waiting: 'بنود تنتظرك',
} as const;

const meta = {
  title: 'Components/BranchLines',
  component: BranchLines,
  parameters: {
    docs: {
      description: {
        component:
          'The day of each branch on one line: two figures, or one sentence in their place, and what waits there. A press goes to that branch. Leave `onOpen` out where nothing may be switched (offline, a support session): the line is then plain text. On a phone the name stands alone on its line and each figure says what it is.\n\n**Accessibility.** A list of buttons, each named by its branch and every figure with its name; the heads of the columns are hidden from a screen reader. Tab moves between the lines, Enter or Space goes to the branch.',
      },
    },
  },
  args: { 'aria-label': 'الفروع', heads: HEADS, waitingShort: 'تنتظرك', lines: [] },
} satisfies Meta<typeof BranchLines>;

export default meta;
type Story = StoryObj<typeof meta>;

function Sheet({ still }: { still: boolean }) {
  const rtl = useDirection() === 'rtl';
  const line = (key: string, name: string, figures: BranchLine['figures'], waiting: string) => ({
    key,
    name,
    figures,
    waiting,
    ...(still ? {} : { onOpen: nothing }),
  });
  return (
    <BranchLines
      aria-label={rtl ? 'الفروع' : 'Branches'}
      heads={
        rtl ? HEADS : { name: 'Branch', figures: ['Waiting', 'Done'], waiting: 'Items for you' }
      }
      waitingShort={rtl ? 'تنتظرك' : 'For you'}
      lines={[
        line('s', rtl ? 'فرع الشهباء' : 'Shahba', ['6', '7'], '13'),
        line('z', rtl ? 'فرع اعزاز' : 'Azaz', rtl ? 'لا دوام اليوم' : 'Closed today', '6'),
      ]}
    />
  );
}

/** Lines that go to their branch, and the same as plain text. */
export const Lines: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <Sheet still={false} />
      <Sheet still />
    </div>
  ),
};

const states = storyStates((label) => (
  <BranchLines
    aria-label={label}
    heads={HEADS}
    waitingShort="تنتظرك"
    lines={[{ key: 'a', name: label, figures: ['6', '7'], waiting: '13', onOpen: nothing }]}
  />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
