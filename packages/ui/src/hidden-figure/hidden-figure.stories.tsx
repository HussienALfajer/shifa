// Hidden figure stories, as on the approved sheet (owner, 2026-12-26, A13SheetComponents). Every story
// renders in the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { useDirection } from '../providers/direction-provider.tsx';
import { HiddenFigure, type HiddenFigureState } from './hidden-figure.tsx';

const nothing = () => undefined;

const meta = {
  title: 'Components/HiddenFigure',
  component: HiddenFigure,
  parameters: {
    docs: {
      description: {
        component:
          'An amount that nobody beside the screen sees before «إظهار». The component holds no amount: ask the server for it only in `onShow`, pass it while it is shown, and drop it in `onHide`, when the page is left or hidden, and after a while. The states are hidden, loading, shown, failed and unavailable (offline).\n\n**Accessibility.** One button in every state, named by its word and the figure («إظهار: المقبوض اليوم»), pressed with Enter or Space, so the focus stays on it. The figure is a polite live region: a screen reader reads the amount once it is shown, so the caller must hide it as for the eye.',
      },
    },
  },
  args: {
    label: 'المقبوض اليوم',
    state: { kind: 'hidden' },
    onShow: nothing,
    onHide: nothing,
  },
} satisfies Meta<typeof HiddenFigure>;

export default meta;
type Story = StoryObj<typeof meta>;

const ENGLISH = {
  hidden: 'Hidden',
  show: 'Show',
  hide: 'Hide',
  loading: 'Loading the amount',
  failed: 'The amount could not be loaded',
  retry: 'Try again',
};

function Sheet() {
  const rtl = useDirection() === 'rtl';
  const states: HiddenFigureState[] = [
    { kind: 'hidden' },
    { kind: 'loading' },
    {
      kind: 'shown',
      value: rtl ? '458.22 دولار' : 'USD 458.22',
      lines: [rtl ? '265.00 دولار + 21,790.00 ل.س' : 'USD 265.00 + SYP 21,790.00'],
    },
    { kind: 'failed' },
    { kind: 'unavailable', reason: rtl ? 'يحتاج إلى الإنترنت' : 'Needs the internet' },
  ];
  return (
    <div className="flex flex-col gap-3">
      {states.map((state) => (
        <HiddenFigure
          key={state.kind}
          label={rtl ? 'المقبوض اليوم' : 'Received today'}
          scope={rtl ? 'من فرع الشهباء' : 'From Shahba'}
          state={state}
          {...(rtl ? {} : { words: ENGLISH })}
          onShow={nothing}
          onHide={nothing}
        />
      ))}
    </div>
  );
}

/** Hidden, loading, shown, failed and offline. */
export const States: Story = { render: () => <Sheet /> };

const states = storyStates((label) => (
  <HiddenFigure
    label={label}
    state={{ kind: 'shown', value: '458.22', lines: [label] }}
    onShow={nothing}
    onHide={nothing}
  />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
