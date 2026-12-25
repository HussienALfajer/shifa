// QueueCard stories, as on the approved sheet (owner, 2026-12-01, A05SheetQueueCard): live in
// the shift, a delayed doctor with an emergency, «التالي» waiting for the server, before a
// queue-number shift, nobody waiting, an ended shift with an automatic no-show and its undo, read
// only, and a 358 px phone. Every story renders in the eight combinations of direction × theme ×
// density and is checked by axe.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyStates } from '../../.storybook/story-states.tsx';
import { people } from '../../test/fixtures.ts';
import { CallConfirm } from '../call-confirm/call-confirm.tsx';
import { QueueCard, type QueueCardProps } from './queue-card.tsx';

const N = people(12, { seed: 51 }).map((p) => p.name);
const DOCTOR = `د. ${N[0] ?? ''}`;
const ROOMS = [
  { value: 'r1', label: 'العيادة 1' },
  { value: 'r2', label: 'العيادة 2' },
  { value: 'r3', label: 'العيادة 3' },
];

const LIVE: QueueCardProps = {
  doctor: DOCTOR,
  shift: '09:00–13:00 · بالوقت',
  room: 'العيادة 3',
  waitingCount: 4,
  inRoom: { number: 12, name: N[1] ?? '', detail: 'مراجعة · في الغرفة منذ 10:31 (9 د)' },
  waiting: [
    {
      id: 'a',
      number: 13,
      name: N[2] ?? '',
      file: '10233',
      type: 'مراجعة',
      arrival: 'حضر 10:12',
      eta: '10:45',
    },
    {
      id: 'b',
      number: 15,
      name: N[3] ?? '',
      file: '10871',
      type: 'استشارة جديدة',
      arrival: 'حضرت 10:20',
      eta: '11:00',
      marks: [{ kind: 'walk-in' }],
    },
    {
      id: 'c',
      number: 14,
      name: N[4] ?? '',
      file: '10012',
      type: 'مراجعة',
      arrival: 'حضر 10:26 · موعده 10:00',
      eta: '11:15',
      marks: [{ kind: 'late' }],
    },
    {
      id: 'd',
      number: 16,
      name: N[5] ?? '',
      file: '10544',
      type: 'استشارة جديدة',
      arrival: 'حضرت 10:35',
      eta: '11:30',
      marks: [{ kind: 'no-shows', count: 3 }],
    },
  ],
  booked: [
    { id: 'e', time: '10:45', name: N[6] ?? '', file: '10390', type: 'مراجعة' },
    { id: 'f', time: '11:15', name: N[7] ?? '', file: '10466', type: 'استشارة جديدة' },
  ],
  done: 9,
  noShow: 1,
  footnote: 'آخر نداء 10:31',
  rooms: ROOMS,
  roomValue: 'r3',
  shortcut: 'F1',
};

const DELAYED: QueueCardProps = {
  doctor: `د. ${N[8] ?? ''}`,
  shift: '10:00–14:00 · بالوقت',
  room: 'العيادة 2',
  waitingCount: 3,
  delay: 'متأخر 15 د · تأخّر في البدء · سُجّل 10:05',
  inRoom: {
    number: 3,
    name: N[9] ?? '',
    detail: 'استشارة جديدة · في الغرفة منذ 10:36 (4 د)',
    recallCount: 2,
  },
  waiting: [
    {
      id: 'g',
      number: 6,
      name: N[10] ?? '',
      file: '10790',
      type: 'مراجعة',
      arrival: 'حضرت 10:38',
      eta: '10:55',
      marks: [{ kind: 'urgent', reason: 'إصابة' }],
    },
    {
      id: 'h',
      number: 4,
      name: N[11] ?? '',
      file: '10288',
      type: 'مراجعة',
      arrival: 'حضر 10:01',
      eta: '11:10',
      waitedMinutes: 48,
    },
    {
      id: 'i',
      number: 'م17',
      name: N[2] ?? '',
      file: 'م-0012',
      type: 'استشارة جديدة',
      arrival: 'حضرت 10:25',
      eta: '11:30',
      marks: [{ kind: 'walk-in' }, { kind: 'over-capacity' }, { kind: 'pending-sync' }],
    },
  ],
  booked: [{ id: 'j', time: '11:00', name: N[3] ?? '', file: '10301', type: 'مراجعة' }],
  done: 2,
  noShow: 0,
  footnote: 'آخر نداء 10:36',
};

const meta = {
  title: 'Components/QueueCard',
  component: QueueCard,
  args: LIVE,
  parameters: {
    // The card is a region named by its doctor. The matrix draws the same card eight times, so the
    // names repeat across copies; a board has one card per doctor, and queue-card.test.tsx keeps
    // the WCAG rules on.
    a11y: { config: { rules: [{ id: 'landmark-unique', enabled: false }] } },
    docs: {
      description: {
        component:
          'One doctor’s queue of today’s shift on «الدور اليوم» (A-05). The head (`doctor`, `shift`, `room`, `waitingCount`, `badge`, the card menu: `rooms` with `onRoomChange`, then `onCardAction` with `walk-in`, `delay`, `back-to-waiting`, `print`), the `delay` line, `inRoom` with the number large in the locked in-room colours and its `recallCount`, «التالي: 13» naming the number it calls (`onNext`, `busy` while the server answers; «إنهاء الحالي» when nobody waits; `shortcut` is the board’s key) and «إعادة نداء» (`onRecall`), the `waiting` list in the server’s order with its `marks` in words (emergency with a line at the start, walk-in, over capacity, late, no-shows, waiting to sync, booked online, a similar chart, awaiting approval; a long-wait mark past 45 `waitedMinutes`), each row’s menu (`onRowAction`: `call`, `urgent`, `move`, `skip`, `ticket`, `no-show`), `booked` with «حضر» (`onArrive`; none while the booking awaits approval) and no-shows with their undo (`onUndoNoShow`), the footer counts (`done`, `noShow`, `footnote`). `vitals` on a patient shows «العلامات الحيوية» (`onVitals`), with «قيست العلامات» once `taken`. `readOnly` shows no other control; `ended` keeps only the undo.\n\n**Accessibility.** A region named «دور د. …» with an `h3`; each list is an `ol` named by its section; a number is a `role="img"` named «الرقم 13». Tab reaches the card menu, «التالي» (Enter), «إعادة نداء», each row’s menu (arrow keys inside, Escape closes) and «حضر»; `aria-keyshortcuts` announces the board’s F key. «التالي» is `aria-busy` while the server answers. The delay line is a `role="status"`. Marks are words, never colour alone.',
      },
    },
  },
} satisfies Meta<typeof QueueCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** In the shift (by time), light and comfortable on the sheet. */
export const Live: Story = {};

/** A delayed doctor, an emergency, a long wait, an offline walk-in over capacity. */
export const Delayed: Story = { args: DELAYED };

/** For the assistant (A-07-12): «العلامات الحيوية» on each patient, taken of the one in the room. */
export const Vitals: Story = {
  args: {
    ...LIVE,
    waitingCount: 2,
    inRoom: { ...LIVE.inRoom, number: 12, name: N[1] ?? '', id: 'z', vitals: 'taken' },
    waiting: LIVE.waiting.slice(0, 2).map((entry) => ({ ...entry, vitals: 'due' as const })),
  },
};

/** What booked patients answered to their reminder (A-09-06, drawn on A09Replies). */
export const Replies: Story = {
  args: {
    ...LIVE,
    booked: [
      { id: 'j', time: '11:15', name: N[3] ?? '', marks: [{ kind: 'confirmed-whatsapp' }] },
      { id: 'k', time: '11:45', name: N[4] ?? '', marks: [{ kind: 'unclear-reply' }] },
      { id: 'l', time: '12:00', name: N[5] ?? '', marks: [{ kind: 'cancel-requested' }] },
      {
        id: 'm',
        time: '12:15',
        name: N[6] ?? '',
        marks: [{ kind: 'online', source: 'app' }, { kind: 'similar' }],
      },
      {
        id: 'n',
        time: '12:30',
        name: N[7] ?? '',
        marks: [{ kind: 'online', source: 'web' }, { kind: 'awaiting-approval' }],
      },
    ],
  },
};

/** Arrived by the code on the waiting-room screen (A-11b-06, drawn on A11bArrival). */
export const SelfArrived: Story = {
  args: {
    ...LIVE,
    waitingCount: 2,
    waiting: LIVE.waiting
      .slice(0, 2)
      .map((entry, i) =>
        i === 0 ? entry : { ...entry, marks: [{ kind: 'self-arrived' as const, at: '11:28' }] },
      ),
    onNotHere: () => undefined,
  },
};

/** «التالي» waits for the server. */
export const Busy: Story = { args: { ...DELAYED, busy: true } };

/** Before a queue-number shift: the room not open yet. */
export const BeforeShift: Story = {
  args: {
    ...LIVE,
    shift: '11:00–15:00 · بأرقام الدور (20)',
    room: 'العيادة 4',
    waitingCount: 1,
    badge: { label: 'تبدأ 11:00', tone: 'info' },
    inRoom: undefined,
    roomEmpty: 'لم تبدأ الفترة بعد.',
    waiting: [
      {
        id: 'k',
        number: 1,
        name: N[4] ?? '',
        file: '10611',
        type: 'استشارة',
        arrival: 'حضرت 10:32',
        eta: '11:00',
      },
    ],
    booked: [
      { id: 'l', time: '~11:12', number: 2, name: N[5] ?? '', file: '10660', type: 'استشارة' },
    ],
    bookedTitle: 'لم يحضروا بعد · 5 (يظهر 1)',
    done: 0,
    noShow: 0,
    footnote: '6 من 20 محجوز',
  },
};

/** Nobody waiting. */
export const Empty: Story = {
  args: {
    ...LIVE,
    waitingCount: 0,
    inRoom: undefined,
    roomEmpty: 'الغرفة فارغة.',
    waiting: [],
    waitingEmpty: 'لا أحد في الانتظار الآن.',
    booked: [{ id: 'm', time: '11:00', name: N[6] ?? '', file: '10455', type: 'مراجعة' }],
    done: 11,
    noShow: 0,
    footnote: '',
  },
};

/** The shift ended: an automatic no-show with its undo. */
export const Ended: Story = {
  args: {
    ...LIVE,
    ended: true,
    shift: '09:00–13:00',
    waitingCount: undefined,
    badge: { label: 'انتهت الفترة', tone: 'neutral' },
    inRoom: undefined,
    roomEmpty: 'انتهت الفترة. لم يبقَ أحد في الانتظار.',
    waiting: [],
    booked: [
      {
        id: 'n',
        time: '12:40',
        name: N[7] ?? '',
        file: '10520',
        type: 'إجراء صغير',
        noShow: { auto: '14:00' },
      },
    ],
    bookedTitle: 'خرجوا بـ«لم يحضر» · 1',
    done: 18,
    noShow: 1,
    footnote: 'التراجع ممكن اليوم',
  },
};

/** Nobody confirmed that the call was heard (A10QueueCard, approved 2026-12-24). */
export const Unheard: Story = {
  args: {
    ...LIVE,
    callNotice: (
      <CallConfirm
        text="«شاشة الصالة» غير متصلة. نادِ المريض بنفسك."
        actionPlace="below"
        actionSize="md"
        recall={{ label: 'إعادة نداء 12', onClick: () => undefined }}
      />
    ),
  },
};

/** Read only (accounting, a support session). */
export const ReadOnly: Story = { args: { ...LIVE, readOnly: true } };

/** A 358 px phone. */
export const Narrow: Story = {
  args: DELAYED,
  render: (args) => (
    // eslint-disable-next-line shifa/no-hardcoded-design-values -- story fixture: the 358 px phone of the sheet
    <div style={{ width: 358 }}>
      <QueueCard {...args} />
    </div>
  ),
};

const states = storyStates((label) => (
  <QueueCard
    {...LIVE}
    doctor={label}
    shift={label}
    waiting={[{ id: 'x', number: 13, name: label, type: label, eta: '10:45' }]}
  />
));
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
