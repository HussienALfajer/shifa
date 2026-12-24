// DoctorCard stories, as on the approved sheet (owner, 2026-12-24, A11SheetComponents): with a time,
// with numbers, without online booking, on a slow line, and the text states. Every story renders in
// the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { DOCTORS } from '../../test/fixtures.ts';
import { buttonClasses } from '../button/look.ts';
import { DoctorCard, type DoctorCardProps } from './doctor-card.tsx';

const book = (words: string, variant: 'primary' | 'secondary' = 'primary') => (
  <a href="#doctor" className={`${buttonClasses({ variant })} no-underline`}>
    {words}
  </a>
);
const DOCTOR: DoctorCardProps = {
  name: DOCTORS[0]?.name ?? '',
  specialty: 'طب عام',
  verified: 'موثّق',
  branch: 'فرع الشهباء',
  next: { label: 'أقرب موعد', value: 'غدًا الخميس 09:15' },
  fee: 'المعاينة 150,000 ل.س',
  action: book('احجز'),
};

const meta = {
  title: 'Components/DoctorCard',
  component: DoctorCard,
  args: DOCTOR,
  parameters: {
    docs: {
      description: {
        component:
          'A doctor on the clinic’s public page (A-11a, criterion 8). `next` is the nearest free time («أقرب موعد») or the day’s numbers («الدور اليوم»); leave it out when online booking is off. `loading` stands in its place while the time is on its way. `verified` is the words of the mark, `fee` the price as the clinic chose to show it, `action` one link drawn with `buttonClasses`. It holds no hook, so `@shifa/ui/server` offers it to a page rendered on the server.\n\n**Accessibility.** An article whose heading is the doctor’s name (`headingLevel`, 3 by default); the portrait is decorative. No keyboard interaction of its own: only the action takes the focus, and the caller names it with the doctor when the page holds several. The waiting place is a status that a screen reader hears once.',
      },
    },
  },
} satisfies Meta<typeof DoctorCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet. */
export const Sheet: Story = {
  render: () => (
    <div className="grid gap-4 sm:grid-cols-2">
      <DoctorCard {...DOCTOR} />
      <DoctorCard
        {...DOCTOR}
        name={DOCTORS[1]?.name ?? ''}
        specialty="عظمية"
        next={{ label: 'الدور اليوم', value: 'الآن 12 · التالي في الحجز 31' }}
        fee="السعر في العيادة"
        action={book('خذ رقمًا')}
      />
      <DoctorCard
        {...DOCTOR}
        name={DOCTORS[2]?.name ?? ''}
        next={undefined}
        action={book('التفاصيل', 'secondary')}
      />
      <DoctorCard {...DOCTOR} name={DOCTORS[3]?.name ?? ''} loading="جارٍ تحميل أقرب موعد" />
    </div>
  ),
};

const states = storyStates((label) => (
  <DoctorCard {...DOCTOR} name={label} branch={label} fee={label} />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
