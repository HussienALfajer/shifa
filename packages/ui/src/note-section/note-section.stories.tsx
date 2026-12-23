// NoteSection stories, as on the approved sheet (owner, 2026-12-16, A07SheetUpload): empty with its
// phrases, written, copied from the last visit, an error, signed, and the text states. Every story
// renders in the eight combinations of direction × theme × density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { storyStates } from '../../.storybook/story-states.tsx';
import { DOCTORS } from '../../test/fixtures.ts';
import { type NotePhrase, NoteSection, type NoteSectionProps } from './note-section.tsx';

const PHRASES: NotePhrase[] = [
  { id: '1', label: 'ألم حلق مع حرارة', mine: true },
  { id: '2', label: 'مراجعة نتيجة', mine: true },
  { id: '3', label: 'سعال جاف' },
  { id: '4', label: 'صداع نصفي' },
  { id: '5', label: 'ألم بطني', disabled: true },
];
const BASE: NoteSectionProps = {
  title: 'الشكوى الرئيسية',
  required: true,
  value: '',
  phrases: PHRASES,
  onPhrase: () => undefined,
  onCopyPrevious: () => undefined,
};

/** The text is held here, as a screen holds it; a pressed phrase goes in at the caret. */
function Held(props: NoteSectionProps) {
  const [value, setValue] = useState(props.value);
  return (
    <NoteSection
      {...props}
      value={value}
      onValueChange={setValue}
      onPhrase={(id, { start, end }) => {
        const label = PHRASES.find((phrase) => phrase.id === id)?.label ?? '';
        setValue(`${value.slice(0, start)}${label}${value.slice(end)}`);
      }}
    />
  );
}

const meta = {
  title: 'Components/NoteSection',
  component: NoteSection,
  args: BASE,
  render: (args) => <Held {...args} />,
  parameters: {
    docs: {
      description: {
        component:
          'One section of a visit’s note. `title` names the text and `required` marks a section needed to sign. The caller holds the text (`value` with `onValueChange`). `phrases` are the ready phrases, the doctor’s own (`mine`) first; `onPhrase` gives the pressed one with the selection of the text, and the caller inserts it (`textareaRef` places the caret after it). `onCopyPrevious` shows «نفس الزيارة السابقة», and `copyDisabled` keeps it in its place while it cannot be used (offline, a copy on its way); after a copy pass `copied` with where the text came from and `onUndo`, and drop it once the text is edited. `readOnly` shows a signed section as text, with `emptyText` when nothing was written.\n\n**Accessibility.** A group with a heading that names the text field; the asterisk is read «لازم للتوقيع». The phrases are a toolbar with one Tab stop: Left and Right follow the direction, Home and End go to its ends, Enter or Space presses; a disabled phrase is reachable and does nothing. A copied text is announced and read with the field. An error has an icon and words.',
      },
    },
  },
} satisfies Meta<typeof NoteSection>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Empty, with its phrases. */
export const Empty: Story = {};

/** Written, with a hint. */
export const Written: Story = {
  args: { value: 'ألم في الحلق منذ يومين مع حرارة.', hint: 'سبب الحجز: ألم في الحلق' },
};

/** Copied from the last visit, not reviewed yet. */
export const Copied: Story = {
  args: {
    value: 'التهاب بلعوم متكرر.',
    copied: {
      text: `منسوخ من زيارة 18/11/2026 · ${DOCTORS[0]?.name ?? ''} · راجعه قبل التوقيع.`,
      onUndo: () => undefined,
    },
  },
};

/** Signing found it empty. */
export const Missing: Story = { args: { error: 'اكتب الشكوى الرئيسية قبل التوقيع.' } };

/** Signed: a section with its text, and one left empty. */
export const Signed: Story = {
  render: () => (
    <div>
      <NoteSection
        title="الشكوى الرئيسية"
        value={'ألم في الحلق منذ يومين.\nلا ضيق نفس.'}
        readOnly
      />
      <NoteSection title="الفحص السريري" value="" readOnly />
    </div>
  ),
};

const states = storyStates((label) => (
  <NoteSection
    {...BASE}
    title={label}
    value={label}
    phrases={[{ id: '1', label, mine: true }]}
    copied={{ text: label, onUndo: () => undefined }}
  />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
