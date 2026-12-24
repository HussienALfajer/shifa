// VolumeSlider (slice A-10-04), as the owner approved the sheet on 2026-12-24 ("Shifa Screens · Clinic
// web", page "Proposals", A10SheetComponents): how loud a branch speaks, or how much one screen
// differs from it. The browser's own range field, so the arrows, Home and End and a screen reader
// work as everywhere; it grows from the reading start. The number stands beside it.
import { type CSSProperties, useState } from 'react';
import { Icon } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';

export interface VolumeSliderProps {
  /** The name read for it («مستوى الصوت العام»). */
  label: string;
  value?: number | undefined;
  defaultValue?: number | undefined;
  onValueChange?: ((value: number) => void) | undefined;
  /** 10 by default; −50 for a correction. */
  min?: number | undefined;
  /** 100 by default; 50 for a correction. */
  max?: number | undefined;
  /** 10 by default. */
  step?: number | undefined;
  disabled?: boolean | undefined;
  /** Ids of a hint or an error beside it. */
  'aria-describedby'?: string | undefined;
  className?: string | undefined;
}

/** A correction carries its sign, so that «+10%» is not read as a volume. */
const shown = (value: number, signed: boolean) =>
  `${signed && value > 0 ? '+' : ''}${String(value).replace('-', '\u2212')}%`;

export function VolumeSlider({
  label,
  value,
  defaultValue,
  onValueChange,
  min = 10,
  max = 100,
  step = 10,
  disabled = false,
  'aria-describedby': describedBy,
  className,
}: VolumeSliderProps) {
  // Without a value a correction starts at none, not at the strongest cut.
  const [own, setOwn] = useState(defaultValue ?? Math.max(min, 0));
  const now = value ?? own;
  const text = shown(now, min < 0);
  const fill = `${String(((now - min) / (max - min)) * 100)}%`;
  return (
    <div
      data-slot="volume-slider"
      className={cn(
        'flex min-h-(--shifa-size-target-min) min-w-0 items-center gap-3 font-ui text-text-default',
        disabled && 'text-text-disabled',
        className,
      )}
    >
      <Icon name="volume-small" size="md" />
      <input
        type="range"
        aria-label={label}
        aria-valuetext={text}
        {...(describedBy === undefined ? {} : { 'aria-describedby': describedBy })}
        min={min}
        max={max}
        step={step}
        value={now}
        disabled={disabled}
        onChange={(event) => {
          const next = event.currentTarget.valueAsNumber;
          setOwn(next);
          onValueChange?.(next);
        }}
        style={{ '--volume-fill': fill } as CSSProperties}
        className="volume-range min-w-0 flex-1"
      />
      {/* The field says its own value. A disabled one still shows a value worth reading: muted, not
          the disabled grey, which is too faint for text. */}
      <span
        aria-hidden="true"
        className={cn(
          'w-12 shrink-0 text-end text-data leading-heading font-semibold tabular-nums',
          disabled && 'text-text-muted',
        )}
      >
        <bdi dir="ltr">{text}</bdi>
      </span>
    </div>
  );
}
