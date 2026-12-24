// MessageTaskRow stories, as on the approved sheet (owner, 2026-12-24, A09SheetComponents) and in
// the list of A09Tasks: every state wide and at a phone's width, and the text states. Every story
// renders in the eight combinations of direction × theme × density, checked by axe.
import { createRandom, fullName, generatePersonName, generatePhone } from '@shifa/testing';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { type MessageTask, MessageTaskRow, type MessageTaskState } from './message-task-row.tsx';

const random = createRandom(907);
const person = (sex: 'female' | 'male') =>
  fullName(generatePersonName(random, { sex, adult: true, region: 'aleppo' }));
const nothing = () => undefined;
const TEL = `tel:${generatePhone(createRandom(908), 'SY')}`;
const EVERY = { onOpen: nothing, onDone: nothing, onNotSent: nothing, onTakeOver: nothing };

const TASK: MessageTask = {
  time: '11:30',
  left: 'بعد 48 د',
  name: person('male'),
  event: 'تأخّر الطبيب 30 د',
  doctor: `د. ${person('male')}`,
  why: { text: 'لم يراسل العيادة' },
  takenBy: { name: person('male'), at: '10:41' },
};

const meta = {
  title: 'Components/MessageTaskRow',
  component: MessageTaskRow,
  args: { task: TASK },
  parameters: {
    docs: {
      description: {
        component:
          'A message that a member sends by hand or tells by phone (A-09). `task` holds the hour, how far it is, the patient, what it is about and `why` it did not go out by itself. `state`: `idle`; `asking` after «افتح واتساب» («هل أُرسلت؟», `onDone` or `onNotSent`); `taken` by a colleague (`takenBy`, `onTakeOver`); `callOnly` (no WhatsApp). `offline`, beside any state: what the server has to hear waits for the network, the call goes on. `callHref` is a `tel:` link; an action whose callback is not given is not drawn; `disabled` turns every action off for a reader. The actions stand beside the words from 640 px of its own width, under them below. The list around it draws the lines.\n\n**Accessibility.** A group that a screen reader names by the patient. The actions are buttons and a phone link, reached with Tab and pressed with Enter or Space. When the state changes after a press, the focus goes to the first new action; the question is the name of the group around its two answers. Why and who are words with an icon, never the colour alone.',
      },
    },
  },
} satisfies Meta<typeof MessageTaskRow>;

export default meta;
type Story = StoryObj<typeof meta>;

const LIST =
  'flex flex-col divide-y divide-border-default overflow-hidden rounded-surface border border-border-default bg-bg-surface';

const ROWS: readonly (readonly [MessageTaskState | 'offline', MessageTask])[] = [
  ['idle', TASK],
  ['asking', { ...TASK, name: person('female') }],
  ['taken', { ...TASK, name: person('female') }],
  [
    'callOnly',
    {
      ...TASK,
      name: person('male'),
      event: 'إلغاء من العيادة',
      why: { text: 'أوقف الرسائل: اتصال فقط', tone: 'warning' },
    },
  ],
  [
    'offline',
    {
      ...TASK,
      name: person('female'),
      event: 'نقل الموعد',
      why: { text: 'لم تُرسل', tone: 'danger' },
    },
  ],
];

const list = (
  <div className={LIST}>
    {ROWS.map(([state, task]) => (
      <MessageTaskRow
        key={state}
        task={task}
        state={state === 'offline' ? 'idle' : state}
        offline={state === 'offline'}
        callHref={TEL}
        {...EVERY}
        onDismiss={nothing}
      />
    ))}
  </div>
);

/** Every state, in a list. */
export const Sheet: Story = { render: () => list };

/** A 358 px phone. */
export const Narrow: Story = {
  render: () => (
    // eslint-disable-next-line shifa/no-hardcoded-design-values -- story fixture: the 358 px phone of the sheet
    <div style={{ width: 358 }}>{list}</div>
  ),
};

const states = storyStates((label) => (
  <MessageTaskRow
    task={{ ...TASK, name: label, event: label, doctor: undefined }}
    callHref={TEL}
    {...EVERY}
    onDismiss={nothing}
  />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
