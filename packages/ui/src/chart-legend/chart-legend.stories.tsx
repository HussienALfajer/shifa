// The dental chart's marks and signs, and the legend that says them (slice B-01-04), as on the
// approved chart (design/screens/dental-chart, 2026-12-28).
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { legendOf, RECORDS, say } from '../../test/dental-chart.tsx';
import { ChartLegend, type ChartLegendItem } from './chart-legend.tsx';
import type { ChartMarkTone, ToothSignName } from './chart-mark.tsx';
import { ToothSign } from './chart-mark.tsx';

const TONES: readonly ChartMarkTone[] = [
  'caries',
  'fill',
  'crown',
  'canal',
  'implant',
  'extracted',
  'missing',
  'planned',
  'out',
];
const SIGNS: readonly ToothSignName[] = [
  'fracture',
  'root_remnant',
  'periapical_lesion',
  'mobility',
  'impacted',
  'partly_erupted',
  'watch',
  'steel_crown',
  'veneer',
  'post_core',
  'pulpotomy',
  'sealant',
  'fluoride_varnish',
  'space_maintainer',
  'note',
];
const EVERY: ChartLegendItem[] = [
  ...TONES.map((mark) => ({ mark, label: say(`mark_${mark}`) })),
  ...SIGNS.map((sign) => ({ sign, label: say(sign === 'note' ? 'note' : `item_${sign}`) })),
];

const meta = {
  title: 'Components/ChartLegend',
  component: ChartLegend,
  args: { items: legendOf(RECORDS) },
  parameters: {
    docs: {
      description: {
        component:
          'What the marks and signs on a mouth mean, under it. Pass only what is on the mouth now, each with its word. `ChartMark` and `ToothSign` are the same pictures as on the mouth, on the tooth card and in the item picker. Each has a shape of its own, and what is planned is striped or dashed, so none is told by its colour alone.\n\n**Accessibility.** A named list of words; no keyboard interaction. The pictures are hidden from a screen reader: wherever one stands alone, the control under it says the word in its name.',
      },
    },
  },
} satisfies Meta<typeof ChartLegend>;

export default meta;
type Story = StoryObj<typeof meta>;

/** What is on one mouth. */
export const OnThisMouth: Story = {};
/** Every mark and every sign. */
export const Every: Story = { args: { items: EVERY } };
/** The signs of what is planned, and the size of the item picker. */
export const PlannedSigns: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      {SIGNS.map((sign) => (
        <ToothSign key={sign} sign={sign} planned size="tile" />
      ))}
    </div>
  ),
};

const states = storyStates((label) => <ChartLegend items={[{ mark: 'planned', label }]} />);
export const LongArabicLabel = states['LongArabicLabel'];
export const MixedDirection = states['MixedDirection'];
export const Zoom200 = states['Zoom200'];
export const ReducedMotion = states['ReducedMotion'];
