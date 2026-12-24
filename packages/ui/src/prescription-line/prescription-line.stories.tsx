// PrescriptionLine stories, as on the approved sheet (owner, 2026-12-23, A08SheetComponents): every
// state, a phone's width, and the text states. Every story renders in the eight combinations of
// direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import {
  PrescriptionLine,
  PrescriptionLineList,
  type PrescriptionLineProps,
} from './prescription-line.tsx';

const nothing = () => undefined;
const TOOLS = { onEdit: nothing, onRemove: nothing, onAcknowledge: nothing };
const REASONS = ['تناوله سابقًا دون تفاعل', 'الفائدة أكبر من الخطر', 'لا بديل مناسب'];
const PARACETAMOL: PrescriptionLineProps = {
  index: 1,
  name: 'Paracetamol',
  strength: '500 mg',
  form: 'مضغوطات',
  instruction: 'حبة واحدة · 3 مرات يوميًا · بعد الطعام · لمدة 5 أيام',
  quantity: 15,
  ...TOOLS,
};
const AMOXICILLIN: PrescriptionLineProps = {
  index: 3,
  name: 'Amoxicillin',
  strength: '500 mg',
  form: 'كبسولات',
  instruction: 'كبسولة واحدة · 3 مرات يوميًا · لمدة 7 أيام',
  quantity: 21,
  reasons: REASONS,
  alert: {
    kind: 'match',
    title: 'حساسية مسجّلة: بنسلين (شديدة)',
    text: 'أموكسيسيلين من مجموعة البنسلينات. سُجّل: طفح وضيق نفس.',
  },
  ...TOOLS,
};
const CEFIXIME: PrescriptionLineProps = {
  ...AMOXICILLIN,
  index: 4,
  name: 'Cefixime',
  strength: '400 mg',
  instruction: 'كبسولة واحدة · مرة يوميًا · لمدة 7 أيام',
  quantity: 7,
  alert: {
    kind: 'related',
    title: 'قد يتشارك مع حساسية بنسلين',
    text: 'سيفيكسيم من مجموعة قريبة: السيفالوسبورينات.',
  },
};

const meta = {
  title: 'Components/PrescriptionLine',
  component: PrescriptionLine,
  args: PARACETAMOL,
  render: (args) => (
    <PrescriptionLineList>
      <PrescriptionLine {...args} />
    </PrescriptionLineList>
  ),
  parameters: {
    docs: {
      description: {
        component:
          'One drug of a prescription, inside `PrescriptionLineList`, as it will be printed: its place (`index`), `name`, `strength`, `form`, the `instruction` as a sentence, `quantity` and `note`. `missing` stands in place of the instruction while the line cannot be issued. `badges` say what was not checked, a duplicate or where it was copied from. `alert` is a match with a recorded allergy (`match`, red) or a related group (`related`, amber): the doctor removes the drug or goes on with a reason (`onAcknowledge`), ready (`reasons`) or written; `acknowledged` is that decision once made. `move` and `onMove` show the two arrows. `editing` opens `children`, the caller’s editor, under the line. `readOnly` takes every tool away.\n\n**Accessibility.** An item of an ordered list. Each tool is a button named with the drug («عدّل Paracetamol»), reached with Tab and pressed with Enter or Space; the edit button says whether the editor is open (aria-expanded). A new allergy box is an alert that a screen reader announces at once; its first button removes the drug, and going on stays disabled until there is a reason. Kinds of alert differ by icon and words, never by colour alone.',
      },
    },
  },
} satisfies Meta<typeof PrescriptionLine>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The states of the sheet. */
export const Sheet: Story = {
  render: () => (
    <PrescriptionLineList>
      <PrescriptionLine {...PARACETAMOL} />
      <PrescriptionLine
        {...PARACETAMOL}
        index={2}
        note="مع كأس ماء كامل"
        move={{ up: true, down: true }}
        onMove={nothing}
      />
      <PrescriptionLine {...AMOXICILLIN} />
      <PrescriptionLine {...CEFIXIME} />
      <PrescriptionLine
        {...AMOXICILLIN}
        index={5}
        acknowledged={{ reason: 'تناوله سابقًا دون تفاعل', by: '10:49' }}
      />
      <PrescriptionLine
        index={6}
        name="عسل وليمون"
        form="أقراص استحلاب"
        instruction="قرص واحد · 4 مرات يوميًا · لمدة 5 أيام"
        badges={[
          { label: 'من أدوية العيادة', tone: 'outline' },
          { label: 'الحساسية: لم تُفحص تلقائيًا', tone: 'warning' },
        ]}
        {...TOOLS}
      />
      <PrescriptionLine {...PARACETAMOL} index={7} quantity={undefined} missing="ينقص: المدة" />
      <PrescriptionLine
        {...PARACETAMOL}
        index={8}
        badges={[
          { label: 'أُزيل من القائمة الحالية', tone: 'warning' },
          { label: 'الدواء نفسه مكرر في الوصفة', tone: 'warning' },
        ]}
      />
      <PrescriptionLine {...PARACETAMOL} index={9} readOnly />
    </PrescriptionLineList>
  ),
};

/** A 358 px phone: the tools go under the words. */
export const Narrow: Story = {
  render: () => (
    // eslint-disable-next-line shifa/no-hardcoded-design-values -- story fixture: the 358 px phone of the sheet
    <div style={{ width: 358 }}>
      <PrescriptionLineList>
        <PrescriptionLine
          {...PARACETAMOL}
          name="Aluminium hydroxide + Magnesium hydroxide + Simeticone"
          strength="200 mg + 200 mg + 25 mg/5 mL"
          form="معلّق"
        />
        <PrescriptionLine {...AMOXICILLIN} index={2} />
      </PrescriptionLineList>
    </div>
  ),
};

const states = storyStates((label) => (
  <PrescriptionLineList>
    <PrescriptionLine
      {...AMOXICILLIN}
      index={1}
      note={label}
      alert={{ kind: 'related', title: label, text: label }}
    />
  </PrescriptionLineList>
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
