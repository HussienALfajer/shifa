// Waiting list stories, as on the approved sheet (owner, 2026-12-26, A13SheetComponents). Every story
// renders in the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { useDirection } from '../providers/direction-provider.tsx';
import { WaitingList, WaitingNote } from './waiting-list.tsx';

const nothing = () => undefined;

const meta = {
  title: 'Components/WaitingList',
  component: WaitingList,
  parameters: {
    docs: {
      description: {
        component:
          'What waits for a person, one row each: its name, a small line, how many, and the page that lists them. An item that waits in several branches opens in place and names them. Use `WaitingNote` in its place when nothing waits or the list can not be read. Give `href` where the row only opens a page; leave it out where something happens first, such as a change of branch.\n\n**Accessibility.** A list of links and buttons, each named by its words and count; Tab moves between them, Enter opens (Space too on a button). An item with several branches is a button with `aria-expanded`, and its branches are a list named by the item.',
      },
    },
  },
  args: { 'aria-label': 'ينتظرك', items: [] },
} satisfies Meta<typeof WaitingList>;

export default meta;
type Story = StoryObj<typeof meta>;

function Sheet() {
  const rtl = useDirection() === 'rtl';
  return (
    <div className="flex flex-col gap-4">
      <WaitingList
        aria-label={rtl ? 'ينتظرك' : 'Waiting for you'}
        items={[
          {
            key: 'requests',
            icon: 'calendar-plus',
            name: rtl ? 'طلبات الحجز' : 'Booking requests',
            detail: rtl ? 'أقدمها منذ 40 د' : 'Oldest 40 min ago',
            count: '2',
            href: '#requests',
            onOpen: nothing,
          },
          {
            key: 'drawer',
            icon: 'archive',
            name: rtl
              ? 'صندوقك ما زال مفتوحًا من يوم سابق'
              : 'Your drawer is still open from an earlier day',
            detail: rtl ? 'فُتح الأربعاء 02/12 · عُدّه وأغلقه' : 'Opened Wednesday 02/12',
            onOpen: nothing,
          },
          {
            key: 'overdue',
            icon: 'clock',
            name: rtl ? 'أقساط متأخرة' : 'Overdue installments',
            detail: rtl ? 'أقدمها منذ 24 يومًا' : 'Oldest 24 days ago',
            count: '7',
            places: [
              { key: 's', name: rtl ? 'فرع الشهباء' : 'Shahba', count: '5', onOpen: nothing },
              { key: 'z', name: rtl ? 'فرع اعزاز' : 'Azaz', count: '2', onOpen: nothing },
            ],
          },
        ]}
      />
      <WaitingNote icon="check-circle">
        {rtl ? 'لا شيء ينتظرك الآن' : 'Nothing waits for you now'}
      </WaitingNote>
    </div>
  );
}

/** A row that opens a page, one without a count, one spread over branches, and nothing waiting. */
export const Rows: Story = { render: () => <Sheet /> };

/** The item of several branches, opened in place. */
export const Opened: Story = {
  render: () => <Sheet />,
  play: async ({ canvas, userEvent }) => {
    for (const row of await canvas.findAllByRole('button', { expanded: false }))
      await userEvent.click(row);
  },
};

const states = storyStates((label) => (
  <WaitingList
    aria-label={label}
    items={[{ key: 'a', icon: 'clock', name: label, detail: label, count: '7', onOpen: nothing }]}
  />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
