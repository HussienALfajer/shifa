// NoticeItem and NoticeBell stories, as on the approved sheet (owner, 2026-12-24,
// A09SheetComponents) and in the panel of A09Bell: unread, read, with a link, the bell with none, a
// few and more than 99, and the text states. Every story renders in the eight combinations of
// direction × theme × density, checked by axe.
import { createRandom, fullName, generatePersonName } from '@shifa/testing';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { NoticeBell, NoticeItem } from './notice.tsx';

const random = createRandom(906);
const person = (sex: 'female' | 'male') =>
  fullName(generatePersonName(random, { sex, adult: true, region: 'aleppo' }));
const HER = person('female');
const HIM = person('male');

const meta = {
  title: 'Components/NoticeItem',
  component: NoticeItem,
  args: { icon: 'x-circle', title: `${HER} تطلب إلغاء موعدها`, at: 'قبل 11 دقيقة' },
  parameters: {
    docs: {
      description: {
        component:
          'One notice of the clinic (A-09): `tone` and `icon` say its kind, `title`, `detail` and `at` its words, `unread` tints it and adds a dot, `link` leads to its place. `NoticeBell` is the header button with `count` unread ones (none at 0, «99+» above 99); give it `aria-expanded` and `aria-haspopup` for the panel it opens. The rows have no border: the list around them draws the lines.\n\n**Accessibility.** The dot is an image that a screen reader names «غير مقروء», so unread is not only a tint. The link is reached with Tab and followed with Enter. The bell is a button whose name carries its number («الإشعارات، 4 غير مقروءة»), pressed with Enter or Space.',
      },
    },
  },
} satisfies Meta<typeof NoticeItem>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet, and the rows of the panel. */
export const Sheet: Story = {
  render: () => (
    <div className="flex max-w-(--shifa-width-120) flex-col gap-4">
      <div className="flex flex-col divide-y divide-border-default overflow-hidden rounded-surface border border-border-default bg-bg-surface">
        <NoticeItem
          tone="warning"
          icon="x-circle"
          title={`${HER} تطلب إلغاء موعدها`}
          detail="اليوم 12:00"
          at="قبل 11 دقيقة"
          unread
          link={{ label: 'افتح الموعد', href: '#appointment' }}
        />
        <NoticeItem
          tone="danger"
          icon="warning"
          title="أُوقف واتساب العيادة 24 ساعة"
          detail="نبّه واتساب الرقم. الرسائل تذهب إلى الاستقبال."
          at="اليوم 08:12"
          link={{ label: 'افتح واتساب العيادة', href: '#whatsapp' }}
        />
        <NoticeItem icon="check" title={`${HIM} طلب إلغاء موعده`} at="أمس 13:40" />
        <NoticeItem tone="neutral" icon="clock" title="4 رسائل اقترب وقتها" at="أمس 09:00" />
      </div>
      <div className="flex gap-6">
        <NoticeBell count={0} />
        <NoticeBell count={4} />
        <NoticeBell count={120} />
      </div>
    </div>
  ),
};

const states = storyStates((label) => (
  <NoticeItem
    icon="info"
    title={label}
    detail={label}
    at="قبل 11 دقيقة"
    unread
    link={{ label: 'افتح الموعد', href: '#appointment' }}
  />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
