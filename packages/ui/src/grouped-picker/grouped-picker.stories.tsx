// GroupedPicker stories, as on the approved sheet (owner, 2026-12-16, A07SheetDecimal): the groups
// with a disabled option and the free-text row, the active row, searching, no result, offline, and
// the text states. Every story renders in the eight combinations and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { userEvent, within } from 'storybook/test';
import { storyStates } from '../../.storybook/story-states.tsx';
import { Callout } from '../callout/callout.tsx';
import {
  GroupedPicker,
  type GroupedPickerGroup,
  type GroupedPickerProps,
} from './grouped-picker.tsx';

const HIT = [{ start: 0, end: 11 }];
const MINE: GroupedPickerGroup = {
  id: 'mine',
  title: 'تشخيصاتي',
  options: [
    {
      value: 'J02.9',
      label: 'التهاب البلعوم الحاد',
      match: HIT,
      code: 'J02.9',
      latin: 'Acute pharyngitis',
      badges: [{ label: 'مفضلتي', tone: 'brand' }],
    },
  ],
};
const CODES: GroupedPickerGroup = {
  id: 'icd',
  title: 'ICD-10',
  options: [
    {
      value: 'J02.0',
      label: 'التهاب البلعوم العقدي',
      match: HIT,
      code: 'J02.0',
      latin: 'Streptococcal pharyngitis',
    },
    {
      value: 'J31.2',
      label: 'التهاب البلعوم المزمن',
      match: HIT,
      code: 'J31.2',
      latin: 'Chronic pharyngitis',
      disabled: true,
      disabledReason: 'مضاف إلى هذه الزيارة',
      badges: [{ label: 'في الزيارة', icon: 'check' }],
    },
  ],
};
const FREE: GroupedPickerProps['freeText'] = {
  label: 'أضف «التهاب البل» نصًا حرًا',
  description: 'يظهر بعلامة «نص حر»',
  onSelect: () => undefined,
};
const BASE: GroupedPickerProps = {
  label: 'ابحث',
  placeholder: 'اسم عربي أو إنجليزي أو رمز مثل J02',
  groups: [MINE, CODES],
  freeText: FREE,
  onSelect: () => undefined,
};

/** The query is held here, as a screen holds it. */
function Held(props: GroupedPickerProps) {
  const [query, setQuery] = useState(props.query ?? '');
  return <GroupedPicker {...props} query={query} onQueryChange={setQuery} />;
}

const meta = {
  title: 'Components/GroupedPicker',
  component: GroupedPicker,
  args: BASE,
  render: (args) => <Held {...args} />,
  parameters: {
    docs: {
      description: {
        component:
          'One search over titled groups of options, for the diagnosis picker. The caller searches (`query` with `onQueryChange`) and passes `groups`; the picker never filters. An option has its `label` with the `match` ranges in bold, and a second line with a `code`, a `latin` name and a `note`; `badges` stand at the end; a `disabled` option gives its `disabledReason`. `freeText` adds the last row, which keeps what was typed. `loading` shows a skeleton, `emptyState` replaces «لا نتيجة», and `notice` holds a Callout (offline). It has no box of its own: put it in a Dialog, full screen on a phone.\n\n**Accessibility.** A combobox over a listbox: focus stays in the field. Up and Down move through every group and skip a disabled option, Home and End go to the first and the last row, Enter picks. After a search the first match is active; the free-text row never is until an arrow reaches it. Escape clears the search, then closes the dialog around it. A screen reader hears the title of a group once, the option with its code and badges, and the number of results.',
      },
    },
  },
} satisfies Meta<typeof GroupedPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A search with matches: the first is active. */
export const Results: Story = { args: { query: 'التهاب البل' } };

/** Before a search: the doctor's own list, nothing active. */
export const BeforeSearch: Story = { args: { groups: [MINE], freeText: undefined } };

/** Searching. */
export const Searching: Story = { args: { query: 'التهاب', loading: true } };

/** No result: the free-text row stays. */
export const NoResult: Story = {
  args: {
    query: 'كلمة',
    groups: [],
    freeText: { ...FREE, label: 'أضف «كلمة» نصًا حرًا', onSelect: () => undefined },
  },
};

/** Offline: only free text. */
export const Offline: Story = {
  args: {
    query: 'كلمة',
    groups: [],
    emptyState: null,
    freeText: { ...FREE, label: 'أضف «كلمة» نصًا حرًا', onSelect: () => undefined },
    notice: (
      <Callout tone="warning" icon="wifi-slash" title="البحث يحتاج اتصالًا">
        أضف التشخيص نصًا حرًا الآن.
      </Callout>
    ),
  },
};

/** The arrows cross from one group to the next. */
export const Keyboard: Story = {
  parameters: { matrix: false },
  args: { query: 'التهاب البل' },
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole('combobox');
    input.focus();
    await userEvent.keyboard('{ArrowDown}');
  },
};

const states = storyStates((label) => (
  <GroupedPicker
    {...BASE}
    label={label}
    groups={[
      {
        id: 'mine',
        title: label,
        options: [
          {
            value: 'one',
            label,
            code: 'J02.9',
            latin: 'Acute pharyngitis, unspecified',
            badges: [{ label: 'مفضلتي', tone: 'brand' }],
          },
        ],
      },
    ]}
  />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
