// SlotPicker stories, as on the approved sheet (owner, 2026-11-30, A04SheetSlotPicker): the free
// times with 10:15 chosen and «أقرب وقت متاح»; nothing chosen; a time just taken; overbooking with
// the taken times shown; the queue shifts with a full one; a 358 px compact phone; loading; no
// time that day with the next free day. Every story renders in the eight combinations of
// direction × theme × density and is checked by axe; the keyboard path is a play story.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { storyStates } from '../../.storybook/story-states.tsx';
import { useDirection } from '../providers/direction-provider.tsx';
import { SlotPicker, type SlotPickerShift, type SlotPickerSlot } from './slot-picker.tsx';

const MORNING = ['09:15', '09:30', '09:45', '10:15', '10:30', '11:00', '11:15', '11:45'];
const FREE: SlotPickerSlot[] = [...MORNING, '12:00', '12:15', '12:30'].map((time) => ({ time }));
const GONE: SlotPickerSlot[] = MORNING.map((time) =>
  time === '10:15' ? { time, state: 'gone' } : { time },
);
const TAKEN: SlotPickerSlot[] = [
  '09:00',
  '09:15',
  '09:30',
  '09:45',
  '10:00',
  '10:15',
  '10:30',
  '10:45',
].map((time) =>
  ['09:00', '09:30', '10:00', '10:15'].includes(time) ? { time, state: 'taken' } : { time },
);

function shifts(rtl: boolean): SlotPickerShift[] {
  return [
    {
      id: 'wed',
      title: rtl ? 'الأربعاء 2 كانون الأول · 17:00–21:00' : 'Wed 2 Dec · 17:00–21:00',
      sub: rtl ? 'دور مسائي · 12 من 30 محجوز' : 'Evening queue · 12 of 30 booked',
      taken: 12,
      capacity: 30,
      next: 13,
      eta: '18:36',
    },
    {
      id: 'mon',
      title: rtl ? 'الاثنين 7 كانون الأول · 17:00–21:00' : 'Mon 7 Dec · 17:00–21:00',
      sub: rtl ? 'دور مسائي · 30 من 30 محجوز' : 'Evening queue · 30 of 30 booked',
      taken: 30,
      capacity: 30,
    },
  ];
}

function Picker({
  slots = FREE,
  start = null,
  earliest = false,
  queue = false,
}: {
  slots?: SlotPickerSlot[];
  start?: string | null;
  earliest?: boolean;
  queue?: boolean;
}) {
  const rtl = useDirection() === 'rtl';
  const [value, setValue] = useState(start);
  return (
    <SlotPicker
      {...(queue ? { mode: 'queue' as const, shifts: shifts(rtl) } : { slots })}
      value={value}
      onValueChange={setValue}
      meta={rtl ? '20 د · كل 15 د' : '20 min · every 15 min'}
      {...(earliest
        ? {
            earliest: {
              label: rtl ? 'أقرب وقت متاح: اليوم 09:15' : 'Earliest free: today 09:15',
              note: rtl ? 'أول وقت حر من الآن، ولو في يوم لاحق' : 'The first free time from now',
              onClick: () => {
                setValue('09:15');
              },
            },
            foot: rtl ? 'الأوقات بتوقيت دمشق.' : 'Times in Damascus time.',
          }
        : {})}
    />
  );
}

const meta = {
  title: 'Components/SlotPicker',
  component: SlotPicker,
  parameters: {
    docs: {
      description: {
        component:
          'The free times of one doctor, type and date, laid flat in the booking form and grouped by part of the day (Time Input’s slot grid, OD-70, OD-73). Pass `slots` («HH:mm», each `free`, `taken` — shown only for «حجز إضافي», dashed in the warning colour — or `gone`, taken meanwhile after 409 `slot_taken`, struck through). `mode="queue"` chooses among `shifts` instead: date and hours, a fill bar, the next number and its expected time, or «ممتلئ». Controlled with `value` and `onValueChange` (a time, or a shift id). `earliest` adds «أقرب وقت متاح» above, `foot` a line below, `meta` the head’s end; `loading` and `empty` (title, description, an action such as the next free day).\n\n**Accessibility.** A `role="group"` named by its label holds one `radiogroup` of the same name; each part of the day is a named `group`. Each time is a `radio` named by its time and state («10:15، حُجز للتو», «09:45، محجوز: حجز إضافي»), written left to right. One Tab stop (the chosen time, else the first); the arrows of the reading direction move and choose in reading order, Space chooses; a gone time or a full shift is skipped and cannot be chosen. `aria-busy` while loading.',
      },
    },
  },
} satisfies Meta<typeof SlotPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 10:15 chosen, «أقرب وقت متاح» and the foot line. */
export const Chosen: Story = { render: () => <Picker start="10:15" earliest /> };

/** Nothing chosen yet. */
export const NoneChosen: Story = { render: () => <Picker /> };

/** 10:15 was taken meanwhile: struck through. */
export const JustTaken: Story = { render: () => <Picker slots={GONE} /> };

/** «حجز إضافي»: the taken times shown, 10:15 chosen. */
export const Overbooking: Story = { render: () => <Picker slots={TAKEN} start="10:15" /> };

/** The queue shifts of the date: the next number, and a full shift. */
export const Queue: Story = { render: () => <Picker queue /> };

/** The phone form: 358 px. */
export const Narrow: Story = {
  render: () => (
    // eslint-disable-next-line shifa/no-hardcoded-design-values -- story fixture: the 358 px phone form of the sheet
    <div style={{ width: 358 }}>
      <Picker start="09:45" />
    </div>
  ),
};

/** Working out the free times. */
export const Loading: Story = { render: () => <SlotPicker slots={[]} loading /> };

/** No time that day: the next free day. */
export const Empty: Story = {
  render: () => (
    <SlotPicker
      slots={[]}
      empty={{
        title: 'لا وقت متاحًا يوم الخميس 3 كانون الأول',
        description: 'أقرب يوم متاح: السبت 5 كانون الأول، 8 أوقات.',
        action: { label: 'السبت 5 كانون الأول', onClick: () => undefined },
      }}
    />
  ),
};

/** The keyboard: Tab lands on the chosen time, the forward arrow chooses the next. */
export const Keyboard: Story = {
  parameters: { matrix: false },
  render: () => <Picker start="09:30" />,
  play: async ({ canvasElement }) => {
    const radios = within(canvasElement).getAllByRole('radio');
    await userEvent.tab();
    await expect(radios[1]).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect(radios[2]).toHaveAttribute('aria-checked', 'true');
  },
};

const states = storyStates((label) => <SlotPicker label={label} meta={label} slots={FREE} />);
export const LongArabicLabel: Story = states['LongArabicLabel'] ?? {};
export const MixedDirection: Story = states['MixedDirection'] ?? {};
export const Zoom200: Story = states['Zoom200'] ?? {};
export const ReducedMotion: Story = states['ReducedMotion'] ?? {};
