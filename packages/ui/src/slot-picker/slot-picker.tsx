// SlotPicker «اختيار الوقت» (A-04-01), as the owner approved the sheet on 2026-11-30 ("Shifa
// Screens · Clinic web", page "Proposals", A04SheetSlotPicker): Time Input's slot grid (OD-70 B,
// OD-73) laid flat in the booking form, showing only the free starts of one doctor, type and date,
// grouped by part of the day. The chosen time is filled in the brand colour. With «حجز إضافي»
// the taken times show too, dashed in the warning colour and named so; a time taken meanwhile
// (409 `slot_taken`) is struck through and cannot be chosen. «أقرب وقت متاح» above, a foot line
// below. In queue mode it chooses a queue shift: its date and hours, a fill bar, «الرقم التالي 13»
// and the expected time, or «ممتلئ». Loading, and empty with the next free day.
//
// Behaviour from UI SDK's Radio group: one Tab stop, arrows move and choose in reading order
// (each time is written left to right inside its button), Space chooses; a gone or full option
// is skipped. 44 px times, 32 compact.
import { Radio as BaseRadio, RadioGroup as BaseRadioGroup } from '@ui-sdk/react/radio';
import type { CSSProperties, ReactNode } from 'react';
import { Badge } from '../badge/badge.tsx';
import { Button } from '../button/button.tsx';
import { EmptyState } from '../empty-state/empty-state.tsx';
import { cn } from '../lib/cn.ts';
import { useDirection } from '../providers/direction-provider.tsx';
import { SkeletonText } from '../skeleton/skeleton.tsx';
import { GROUPS, minutesOf, NAMES } from '../time-input/slots.ts';
import { SLOT_WORDS } from './words.ts';

export type SlotPickerSlotState = 'free' | 'taken' | 'gone';

export interface SlotPickerSlot {
  /** "HH:mm" in the branch's zone. */
  time: string;
  /** free (default); taken, offered for «حجز إضافي»; gone, taken meanwhile. */
  state?: SlotPickerSlotState | undefined;
}

export interface SlotPickerShift {
  id: string;
  /** «الأربعاء 2 كانون الأول · 17:00–21:00». */
  title: string;
  /** «دور مسائي · 12 من 30 محجوز». */
  sub?: string | undefined;
  taken: number;
  capacity: number;
  /** The next number and its expected time ("HH:mm"). */
  next?: number | undefined;
  eta?: string | undefined;
  /** «حجز إضافي» allowed: a full shift can still be chosen. */
  overbook?: boolean | undefined;
}

export interface SlotPickerProps {
  /** slots (default) or queue. */
  mode?: 'slots' | 'queue' | undefined;
  /** Names the group and shows above it (default «الأوقات المتاحة» / «أدوار هذا اليوم»). */
  label?: string | undefined;
  /** At the head's end: «20 د · كل 15 د». */
  meta?: string | undefined;
  slots?: readonly SlotPickerSlot[] | undefined;
  shifts?: readonly SlotPickerShift[] | undefined;
  /** The chosen time ("HH:mm") or shift id. */
  value?: string | null | undefined;
  defaultValue?: string | null | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  /** «أقرب وقت متاح: اليوم 09:15» and its note. */
  earliest?: { label: string; note?: string | undefined; onClick: () => void } | undefined;
  /** A line under the times («الأوقات بتوقيت دمشق.»). */
  foot?: string | undefined;
  loading?: boolean | undefined;
  /** Shown instead of the times when there are none. */
  empty?:
    | {
        title: string;
        description?: string | undefined;
        action?: { label: string; onClick: () => void } | undefined;
      }
    | undefined;
  className?: string | undefined;
}

const GRID: CSSProperties = {
  gridTemplateColumns: 'repeat(auto-fill, minmax(var(--shifa-width-19), 1fr))',
};
const SHIFT: CSSProperties = { gridTemplateColumns: 'auto minmax(0, 1fr) auto' };

const FOCUS =
  'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus focus-visible:transition-none';

const SLOT = cn(
  'inline-flex min-h-(--shifa-size-control-md) cursor-pointer items-center justify-center rounded-input border border-border-default bg-bg-surface px-2',
  'in-data-[density=compact]:min-h-(--shifa-size-control-sm)',
  'font-ui text-data leading-heading tabular-nums text-text-default hover:bg-selection-subtle',
  'data-checked:border-brand-primary data-checked:bg-brand-primary data-checked:font-semibold data-checked:text-brand-on-primary',
  FOCUS,
);
const TAKEN =
  'border-dashed border-status-warning-border bg-status-warning-bg text-status-warning-fg data-checked:border-solid data-checked:border-2';
const GONE =
  'cursor-default border-dashed bg-bg-surface text-text-disabled line-through hover:bg-bg-surface';

/** The slots by part of the day, in the order given. */
function byPart(slots: readonly SlotPickerSlot[]) {
  return GROUPS.map((group) => ({
    id: group.id,
    slots: slots.filter((slot) => {
      const minutes = minutesOf(slot.time) ?? -1;
      return minutes >= group.from && minutes < group.to;
    }),
  })).filter((group) => group.slots.length > 0);
}

export function SlotPicker({
  mode = 'slots',
  label,
  meta,
  slots = [],
  shifts = [],
  value,
  defaultValue,
  onValueChange,
  earliest,
  foot,
  loading = false,
  empty,
  className,
}: SlotPickerProps) {
  const dir = useDirection();
  const words = SLOT_WORDS[dir];
  const name = label ?? (mode === 'queue' ? words.queueLabel : words.label);
  const shown = !loading && empty === undefined;

  const group = (children: ReactNode, extra?: string) => (
    <BaseRadioGroup
      aria-label={name}
      {...(value === undefined ? {} : { value })}
      {...(defaultValue === undefined ? {} : { defaultValue })}
      onValueChange={(next: string | null) => {
        if (next !== null) onValueChange?.(next);
      }}
      className={cn('flex flex-col', extra)}
    >
      {children}
    </BaseRadioGroup>
  );

  return (
    <div
      role="group"
      // Named only while there are no times to choose: the radio group carries the name then,
      // so it is not heard twice.
      {...(shown ? {} : { 'aria-label': name })}
      aria-busy={loading || undefined}
      className={cn('flex flex-col gap-3 font-ui text-text-default', className)}
    >
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="text-data font-medium leading-heading">{name}</span>
        <span className="flex-1" />
        {meta !== undefined && (
          <span className="text-caption leading-heading text-text-muted">{meta}</span>
        )}
      </div>
      {earliest !== undefined && !loading && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" startIcon="clock" onClick={earliest.onClick}>
            {earliest.label}
          </Button>
          {earliest.note !== undefined && (
            <span className="text-caption leading-heading text-text-muted">{earliest.note}</span>
          )}
        </div>
      )}
      {loading && (
        <>
          <span className="sr-only">{words.loading}</span>
          <SkeletonText lines={3} />
        </>
      )}
      {!loading && empty !== undefined && (
        <EmptyState
          icon="calendar"
          title={empty.title}
          description={empty.description}
          {...(empty.action === undefined
            ? {}
            : {
                actions: (
                  <Button variant="primary" onClick={empty.action.onClick}>
                    {empty.action.label}
                  </Button>
                ),
              })}
        />
      )}
      {shown &&
        mode === 'slots' &&
        group(
          byPart(slots).map((part) => (
            <div
              key={part.id}
              role="group"
              aria-label={NAMES[dir][part.id]}
              className="flex flex-col gap-2"
            >
              <span
                aria-hidden="true"
                className="text-caption font-medium leading-heading text-text-muted"
              >
                {NAMES[dir][part.id]}
              </span>
              <div style={GRID} className="grid gap-2">
                {part.slots.map((slot) => (
                  <BaseRadio
                    key={slot.time}
                    value={slot.time}
                    {...(slot.state === 'gone' ? { disabled: true } : {})}
                    aria-label={words.slotName(slot.time, slot.state ?? 'free')}
                    className={cn(
                      SLOT,
                      slot.state === 'taken' && TAKEN,
                      slot.state === 'gone' && GONE,
                    )}
                  >
                    <span dir="ltr">{slot.time}</span>
                  </BaseRadio>
                ))}
              </div>
            </div>
          )),
          'gap-3',
        )}
      {shown &&
        mode === 'queue' &&
        group(
          shifts.map((shift) => {
            const full = shift.taken >= shift.capacity && shift.overbook !== true;
            const pct =
              shift.capacity > 0
                ? Math.min(100, Math.round((shift.taken / shift.capacity) * 100))
                : 100;
            return (
              <BaseRadio
                key={shift.id}
                value={shift.id}
                {...(full ? { disabled: true } : {})}
                style={SHIFT}
                className={cn(
                  'group/shift grid cursor-pointer items-center gap-3 rounded-control border border-border-default bg-bg-surface px-4 py-3 text-start',
                  'font-ui text-text-default hover:bg-selection-subtle',
                  'data-checked:border-2 data-checked:border-brand-primary data-checked:bg-selection-default',
                  'data-disabled:cursor-default data-disabled:bg-bg-surface-raised',
                  FOCUS,
                )}
              >
                <span
                  aria-hidden="true"
                  className="inline-flex size-5 items-center justify-center rounded-pill border-2 border-border-strong group-data-checked/shift:border-brand-primary"
                >
                  <span className="hidden size-2 rounded-pill bg-brand-primary group-data-checked/shift:block" />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <strong className="text-data font-semibold leading-heading">{shift.title}</strong>
                  {shift.sub !== undefined && (
                    <span className="text-caption leading-heading text-text-muted">
                      {shift.sub}
                    </span>
                  )}
                  <span aria-hidden="true" className="h-1 overflow-hidden rounded-pill bg-bg-app">
                    <span
                      style={{ width: `${String(pct)}%` }}
                      className={cn(
                        'block h-full',
                        full ? 'bg-status-warning-fg' : 'bg-brand-primary',
                      )}
                    />
                  </span>
                </span>
                <span className="flex flex-col items-end gap-0.5">
                  {full ? (
                    <Badge tone="warning">{words.full}</Badge>
                  ) : (
                    shift.next !== undefined && (
                      <>
                        <span className="text-caption leading-heading text-text-muted">
                          {words.next}
                        </span>
                        <b className="text-heading-sm leading-heading tabular-nums">{shift.next}</b>
                        {shift.eta !== undefined && (
                          <bdi dir="ltr" className="text-caption leading-heading text-text-muted">
                            ~{shift.eta}
                          </bdi>
                        )}
                      </>
                    )
                  )}
                </span>
              </BaseRadio>
            );
          }),
          'gap-2',
        )}
      {foot !== undefined && !loading && (
        <span className="text-caption leading-heading text-text-muted">{foot}</span>
      )}
    </div>
  );
}
