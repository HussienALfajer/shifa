// Setup steps stories, as on the approved sheet (owner, 2026-12-26, A13SheetComponents). Every story
// renders in the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { useDirection } from '../providers/direction-provider.tsx';
import { SetupSteps } from './setup-steps.tsx';

const nothing = () => undefined;

const meta = {
  title: 'Components/SetupSteps',
  component: SetupSteps,
  parameters: {
    // A region named by its title; the matrix draws it eight times. A page has one, checked in
    // setup-steps.gate.test.tsx.
    a11y: { config: { rules: [{ id: 'landmark-unique', enabled: false }] } },
    docs: {
      description: {
        component:
          'What a new clinic still lacks: the steps done in one line, and each step left with its number and the page that does it. Pass only what the server worked out; there is nothing to tick. Folded, it keeps its title and how far it got. Leave the whole of it out once every step is done.\n\n**Accessibility.** A region named by its title. The fold is a button with `aria-expanded`; each step is a link (or a button without an address) named by its number, title and small line. Tab moves between them, Enter opens.',
      },
    },
  },
  args: {
    title: 'تجهيز العيادة',
    summary: 'اكتمل 1 من 2',
    steps: [],
    folded: false,
    onFoldedChange: nothing,
  },
} satisfies Meta<typeof SetupSteps>;

export default meta;
type Story = StoryObj<typeof meta>;

function Sheet({ folded }: { folded: boolean }) {
  const rtl = useDirection() === 'rtl';
  return (
    <SetupSteps
      title={rtl ? 'تجهيز العيادة' : 'Setting up the clinic'}
      summary={rtl ? 'اكتمل 1 من 3' : '1 of 3 done'}
      done={rtl ? 'تمّ: الطبيب' : 'Done: a doctor'}
      steps={[
        {
          key: 'hours',
          number: '2',
          title: rtl ? 'حدّد أوقات عمل طبيب' : 'Set a doctor’s hours',
          detail: rtl ? 'لا يُحجز موعد قبلها' : 'Nothing is booked before them',
          href: '#hours',
          onOpen: nothing,
        },
        {
          key: 'service',
          number: '3',
          title: rtl ? 'أضف خدمة بسعر' : 'Add a service with a price',
          detail: rtl ? 'لتصدر أول فاتورة' : 'For the first invoice',
          href: '#service',
          onOpen: nothing,
        },
      ]}
      folded={folded}
      onFoldedChange={nothing}
      {...(rtl ? {} : { foldLabel: 'Hide the steps', unfoldLabel: 'Show the steps' })}
    />
  );
}

/** One step done and two left; the same folded. */
export const Steps: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <Sheet folded={false} />
      <Sheet folded />
    </div>
  ),
};

const states = storyStates((label) => (
  <SetupSteps
    title={label}
    summary={label}
    done={label}
    steps={[{ key: 'a', number: '2', title: label, detail: label, onOpen: nothing }]}
    folded={false}
    onFoldedChange={nothing}
  />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
