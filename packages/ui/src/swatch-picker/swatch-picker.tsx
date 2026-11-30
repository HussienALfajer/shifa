// SwatchPicker (A-04-01), as the owner approved the sheet on 2026-11-30 ("Shifa Screens · Clinic
// web", page "Proposals", A04SheetSwatchPicker): the colour of an appointment type, one of the
// eight fixed booking palette colours. Each swatch carries its Arabic name (spec gap 32), so the
// choice never rests on seeing the colour, and at its end how many types use it (a colour may
// repeat). The chosen swatch has the thick focus-coloured ring and heavier text. Four columns,
// two when the picker is narrower than 400 px; 44 px swatches, 32 compact.
//
// Behaviour from UI SDK's Radio group: one Tab stop (the chosen colour, else the first), arrows
// move and choose in the reading direction, Space chooses. Disabled (a support session) takes no
// choice. Colours from the `--shifa-color-booking-*` tokens only.
import { Radio as BaseRadio, RadioGroup as BaseRadioGroup } from '@ui-sdk/react/radio';
import { useId } from 'react';
import { BOOKING_HUES, type BookingHue, HUE_CLASSES, HUE_NAMES } from '../lib/booking-hues.ts';
import { cn } from '../lib/cn.ts';
import { useDirection } from '../providers/direction-provider.tsx';

export { BOOKING_HUES, type BookingHue } from '../lib/booking-hues.ts';

export interface SwatchPickerProps {
  /** Shown above the swatches and names the group (default «اللون» / «Colour»). */
  label?: string | undefined;
  /** A line under the swatches. */
  hint?: string | undefined;
  /** The chosen colour, when the parent owns it; null for none yet. */
  value?: BookingHue | null | undefined;
  defaultValue?: BookingHue | null | undefined;
  onValueChange?: ((hue: BookingHue) => void) | undefined;
  /** How many types use each colour now. */
  counts?: Partial<Record<BookingHue, number>> | undefined;
  disabled?: boolean | undefined;
  className?: string | undefined;
}

const WORDS = {
  rtl: { label: 'اللون', used: (name: string, n: number) => `${name}، يستعمله ${String(n)}` },
  ltr: { label: 'Colour', used: (name: string, n: number) => `${name}, used by ${String(n)}` },
} as const;

const SWATCH = cn(
  'flex min-h-(--shifa-size-target-min) cursor-pointer items-center gap-2 rounded-input border px-2',
  'in-data-[density=compact]:min-h-(--shifa-size-control-sm)',
  'font-ui text-caption leading-heading text-start',
  'data-checked:font-semibold data-checked:outline-2 data-checked:outline-offset-1 data-checked:outline-border-focus',
  'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-border-focus',
  'data-disabled:cursor-not-allowed data-disabled:opacity-55',
);

const isHue = (value: string): value is BookingHue =>
  (BOOKING_HUES as readonly string[]).includes(value);

export function SwatchPicker({
  label,
  hint,
  value,
  defaultValue,
  onValueChange,
  counts,
  disabled,
  className,
}: SwatchPickerProps) {
  const dir = useDirection();
  const words = WORDS[dir];
  const names = HUE_NAMES[dir];
  const labelId = useId();
  return (
    <div className={cn('@container flex flex-col gap-2 font-ui text-text-default', className)}>
      <span id={labelId} className="text-data font-medium leading-heading">
        {label ?? words.label}
      </span>
      <BaseRadioGroup
        aria-labelledby={labelId}
        {...(value === undefined ? {} : { value })}
        {...(defaultValue === undefined ? {} : { defaultValue })}
        {...(disabled === true ? { disabled: true } : {})}
        onValueChange={(next: string | null) => {
          if (next !== null && isHue(next)) onValueChange?.(next);
        }}
        className="grid grid-cols-2 gap-2 @swatch-row:grid-cols-4"
      >
        {BOOKING_HUES.map((hue) => {
          const used = counts?.[hue] ?? 0;
          return (
            <BaseRadio
              key={hue}
              value={hue}
              aria-label={used > 0 ? words.used(names[hue], used) : names[hue]}
              className={cn(SWATCH, HUE_CLASSES[hue])}
            >
              <span>{names[hue]}</span>
              {used > 0 && (
                <span aria-hidden="true" className="ms-auto tabular-nums">
                  {used}
                </span>
              )}
            </BaseRadio>
          );
        })}
      </BaseRadioGroup>
      {hint !== undefined && (
        <span className="text-caption leading-heading text-text-muted">{hint}</span>
      )}
    </div>
  );
}
