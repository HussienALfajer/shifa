// The components of A-04 (sheets approved by the owner 2026-11-30, A-04-01) as data for the
// design-system bundle: only JSON crosses from a Design canvas into the bundle's React
// (bundle-entry.tsx), so callbacks become local state and actions become their labels.
import { useState } from 'react';
import {
  type BookingHue,
  type CalendarGridProps,
  CalendarGrid as CodeCalendarGrid,
  SlotPicker as CodeSlotPicker,
  SwatchPicker as CodeSwatchPicker,
  type SlotPickerProps,
  type SwatchPickerProps,
} from '../../src/index.ts';

const nothing = () => undefined;

export type CalendarGridData = Omit<
  CalendarGridProps,
  'onBook' | 'onOpen' | 'onPickDay' | 'empty'
> & {
  empty?: { title: string; description?: string; action?: string };
};

export function CalendarGrid({ empty, ...rest }: CalendarGridData) {
  return (
    <CodeCalendarGrid
      {...rest}
      {...(empty === undefined
        ? {}
        : {
            empty: {
              title: empty.title,
              ...(empty.description === undefined ? {} : { description: empty.description }),
              ...(empty.action === undefined
                ? {}
                : { action: { label: empty.action, onClick: nothing } }),
            },
          })}
      // A drawing's blocks and bands lead nowhere: a press stays on the board.
      onBook={nothing}
      onOpen={(_id, event) => {
        event?.preventDefault();
      }}
      onPickDay={nothing}
    />
  );
}

export type SlotPickerData = Omit<
  SlotPickerProps,
  'value' | 'onValueChange' | 'earliest' | 'empty'
> & {
  earliest?: { label: string; note?: string };
  empty?: { title: string; description?: string; action?: string };
};

export function SlotPicker({ defaultValue, earliest, empty, ...rest }: SlotPickerData) {
  const [value, setValue] = useState<string | null>(defaultValue ?? null);
  return (
    <CodeSlotPicker
      {...rest}
      value={value}
      onValueChange={setValue}
      {...(earliest === undefined ? {} : { earliest: { ...earliest, onClick: nothing } })}
      {...(empty === undefined
        ? {}
        : {
            empty: {
              title: empty.title,
              ...(empty.description === undefined ? {} : { description: empty.description }),
              ...(empty.action === undefined
                ? {}
                : { action: { label: empty.action, onClick: nothing } }),
            },
          })}
    />
  );
}

export type SwatchPickerData = Omit<SwatchPickerProps, 'value' | 'onValueChange'>;

export function SwatchPicker({ defaultValue, ...rest }: SwatchPickerData) {
  const [value, setValue] = useState<BookingHue | null>(defaultValue ?? null);
  return <CodeSwatchPicker {...rest} value={value} onValueChange={setValue} />;
}
