// VitalTile stories, as on the approved sheet (owner, 2026-12-16, A07SheetAlertChip): each mark, not
// measured, the line of the last values, the line alone, and the text states. Every story renders
// in the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { Sparkline, VitalTile, type VitalTileProps } from './vital-tile.tsx';

const PRESSURE: VitalTileProps = {
  label: 'ضغط الدم',
  value: '130/85',
  unit: 'mmHg',
  mark: 'high',
  trend: ['118/76', '122/80', '120/78', '126/82', '130/85'],
  meta: 'آخر 5 زيارات',
};

const meta = {
  title: 'Components/VitalTile',
  component: VitalTile,
  args: PRESSURE,
  parameters: {
    docs: {
      description: {
        component:
          'One vital sign of a visit. `value` is decimal text as the server sent it («37.9», or a pair «130/85»), with its `unit`. `mark` compares it with the range of the patient’s age: `high` and `low` (amber, a word and an arrow), `normal`, `unclassified` (no agreed range) and `not_measured` («—»). `range` adds the usual range, `trend` the last values (oldest first, five at most) as a line, and `meta` says what the line covers. `Sparkline` is that line alone, for a row that has its own text; it draws nothing with fewer than two values.\n\n**Accessibility.** A group named by the vital sign, with no keyboard interaction. A mark is a word, never colour alone. A screen reader hears the value with its unit, «لم تُقَس» for a dash, and the numbers of the line («آخر 5 قيم: …»). Values and the line read left to right in Arabic too.',
      },
    },
  },
} satisfies Meta<typeof VitalTile>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet. */
export const Sheet: Story = {
  render: () => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <VitalTile {...PRESSURE} />
      <VitalTile
        label="الأكسجين"
        value="91"
        unit="SpO₂ %"
        mark="low"
        trend={['97', '91']}
        meta="آخر زيارتين"
      />
      <VitalTile
        label="النبض"
        value="88"
        unit="/min"
        mark="normal"
        trend={['76', '80', '78', '84', '88']}
        meta="آخر 5 زيارات"
      />
      <VitalTile label="الحرارة" value="37.9" unit="°C" mark="high" range="36.1–37.2" />
      <VitalTile label="الطول" value="160" unit="cm" mark="unclassified" meta="أول قياس" />
      <VitalTile label="الوزن" value={null} unit="kg" mark="not_measured" />
    </div>
  ),
};

/** The line alone, beside the last value in the vitals dialog. */
export const LineAlone: Story = {
  render: () => (
    <p className="m-0 flex items-center gap-2 text-caption text-text-muted">
      <Sparkline values={['36.8', '37.0', '36.9', '37.4', '37.9']} />
      سابقًا 37.4
    </p>
  ),
};

const states = storyStates((label) => <VitalTile {...PRESSURE} label={label} meta={label} />);
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
