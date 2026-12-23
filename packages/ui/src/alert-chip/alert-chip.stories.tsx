// AlertChip stories, as on the approved sheet (owner, 2026-12-16, A07SheetAlertChip): every kind
// and severity, what the patient said, the compact form, the list with «+N», and the text states.
// Every story renders in the eight combinations of direction × theme × density, checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent, within } from 'storybook/test';
import { storyStates } from '../../.storybook/story-states.tsx';
import { DOCTORS } from '../../test/fixtures.ts';
import { AlertChip, AlertChipList, type AlertChipListItem } from './alert-chip.tsx';

const ALERTS: AlertChipListItem[] = [
  { id: '1', kind: 'allergy', severity: 'critical', label: 'بنسلين' },
  { id: '2', kind: 'chronic', severity: 'warning', label: 'ارتفاع ضغط الدم' },
  { id: '3', kind: 'anticoagulant', severity: 'warning', label: 'وارفارين' },
  { id: '4', kind: 'flagged', severity: 'info', label: 'يخاف من الإبر' },
  { id: '5', kind: 'pregnancy', severity: 'info', detail: 'الولادة المتوقعة 03/2027' },
  {
    id: '6',
    kind: 'allergy',
    severity: 'warning',
    label: 'سلفا',
    source: 'self_reported',
  },
];

const meta = {
  title: 'Components/AlertChip',
  component: AlertChip,
  args: { kind: 'allergy', severity: 'critical', label: 'بنسلين' },
  parameters: {
    docs: {
      description: {
        component:
          'What must be seen first about a patient: an allergy, a chronic disease, an anticoagulant, a pregnancy, a flagged note, or one of the two statements about allergies («لا حساسية معروفة», «لم تُسجَّل الحساسية»). `kind` gives the icon and the word, `severity` the colour; `critical` (a severe allergy) is the only red. `label` is the agent, disease or note and `detail` what follows it. `source="self_reported"` is dashed and says that nobody confirmed it. `compact` keeps the icon and the label for a narrow header. `onSelect` makes it a button that opens the history. `AlertChipList` takes `alerts` in any order, puts the critical ones first, shows `max` (4) and opens the rest from «+N»; a critical alert is never behind it. An alert cannot be dismissed.\n\n**Accessibility.** The kind and «شديدة» are words, never colour alone; the compact form still says them to a screen reader. A chip without `onSelect` has no keyboard interaction; with it, Tab reaches it and Enter or Space opens it. The list is named «تنبيهات المريض»; «+N» is a button that says how many are left, opens a popover and closes with Escape.',
      },
    },
  },
} satisfies Meta<typeof AlertChip>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet. */
export const Sheet: Story = {
  render: () => (
    <div className="flex flex-col items-start gap-3">
      {ALERTS.map(({ id, ...alert }) => (
        <AlertChip key={id} {...alert} />
      ))}
      <AlertChip
        kind="no_known_allergy"
        severity="none"
        detail={`${DOCTORS[0]?.name ?? ''} 03/2025`}
      />
      <AlertChip kind="allergy_not_recorded" severity="none" />
    </div>
  ),
};

/** The narrow header of the doctor's tablet and phone. */
export const Compact: Story = {
  render: () => <AlertChipList alerts={ALERTS} compact />,
};

/** The patient's header: four, and «+N». */
export const List: Story = {
  render: () => <AlertChipList alerts={ALERTS} onSelect={() => undefined} />,
};

/** The rest, opened. */
export const ListOpen: Story = {
  parameters: { matrix: false },
  render: () => <AlertChipList alerts={ALERTS} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button'));
  },
};

const states = storyStates((label) => (
  <AlertChipList
    alerts={[
      { id: '1', kind: 'allergy', severity: 'critical', label },
      { id: '2', kind: 'chronic', severity: 'warning', label, detail: label },
    ]}
  />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
