'use client';
// Parts the steps of a booking and «مواعيدي» share (slice A-11a-05, drawings `A11Book`, `A11My`): the
// title that takes the focus as the step changes, the choice cards, the buttons under a step, the
// number's tiles and the times.
import type { NextFree } from '@shifa/contracts';
import { Button, Callout, cn, EmptyState, Icon, TimeButton } from '@shifa/ui/booking';
import { type ReactNode, useEffect, useRef, useSyncExternalStore } from 'react';
import { ltr } from '../lib/ltr.ts';
import { phoneIn } from '../lib/say.ts';
import { clockIn, dateIn } from '../lib/time.ts';
import { callHref, H1, LinkButton } from '../ui/bits.tsx';
import { pickOf } from './beginning.ts';
import type { Pick } from './draft.ts';
import { dayOf, numberWhen, text, timeOf } from './when.ts';

let shownBefore = false;

/** A new step begins at its title, for the eye and for a screen reader. */
export function Title({ children, className }: { children: ReactNode; className?: string }) {
  const at = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // The page itself opens as any page does.
    if (shownBefore) {
      at.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    }
    shownBefore = true;
  }, []);
  return (
    <h1 ref={at} tabIndex={-1} className={cn(H1, 'break-words outline-none', className)}>
      {children}
    </h1>
  );
}

export const CAPTION = 'm-0 text-caption leading-body text-text-muted';
export const ACTS = 'flex flex-col gap-2 sm:flex-row sm:flex-wrap';

export const CARD = cn(
  'flex w-full items-center justify-between gap-3 rounded-control border border-border-strong bg-bg-surface px-4 py-3 text-start font-ui text-body text-text-default',
);
export const PRESS = cn(
  'cursor-pointer hover:bg-selection-subtle',
  'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus',
);

/** One of a few, as a card: a type, a person, a number beside the times. */
export function Choice({
  chosen,
  onChoose,
  title,
  note,
}: {
  chosen: boolean;
  onChoose: () => void;
  title: ReactNode;
  note?: ReactNode;
}) {
  return (
    <Button
      size="lg"
      aria-pressed={chosen}
      onClick={onChoose}
      {...(chosen ? { endIcon: 'check-circle' as const } : {})}
      className={cn(
        'w-full justify-between gap-3 px-4 py-3 text-start text-body font-regular',
        chosen && 'border-brand-primary bg-selection-default hover:bg-selection-default',
      )}
    >
      <span className="flex min-w-0 flex-col leading-body">
        <b className="font-semibold break-words">{title}</b>
        {note !== undefined && note !== '' && (
          <small className="text-caption leading-body text-text-muted">{note}</small>
        )}
      </span>
    </Button>
  );
}

/** The step's own button, then «رجوع». */
export function StepActs({ children, onBack }: { children: ReactNode; onBack?: () => void }) {
  return (
    <div className={ACTS}>
      {children}
      {onBack && (
        <Button variant="ghost" size="lg" onClick={onBack}>
          {text('back')}
        </Button>
      )}
    </div>
  );
}

export function CallUs({
  phone,
  variant,
  size,
}: {
  phone: string | null;
  variant?: 'primary' | 'secondary';
  size?: 'md' | 'lg';
}) {
  if (phone === null) return null;
  return (
    <LinkButton
      href={callHref(phone)}
      icon="phone"
      {...(variant === undefined ? {} : { variant })}
      {...(size === undefined ? {} : { size })}
    >
      {text('callClinic')}
    </LinkButton>
  );
}

export interface Tile {
  label: string;
  value: string;
  mine?: boolean;
}
/** «الآن 12», «دورك 31», «الوقت المتوقع 11:50». */
export function Tiles({ tiles }: { tiles: readonly Tile[] }) {
  return (
    <dl className="m-0 grid auto-cols-fr grid-flow-col gap-2 text-center">
      {tiles.map(({ label, value, mine }) => (
        <div
          key={label}
          className={cn(
            'flex flex-col gap-1 rounded-control bg-bg-surface-raised px-2 py-4 text-caption leading-body text-text-muted',
            mine && 'bg-selection-default',
          )}
        >
          <dt>{label}</dt>
          <dd
            dir="ltr"
            className="m-0 text-heading-md leading-heading font-bold text-text-default tabular-nums"
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export const tileNumber = (value: number | null | undefined): string =>
  value === null || value === undefined ? '–' : String(value);

/** The appointment in large letters: «الخميس 24/12/2026، 10:15». */
export function BigWhen({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-control bg-selection-subtle p-4">
      <b className="text-heading-md leading-heading font-semibold tabular-nums">{title}</b>
      {children !== undefined && <span className="text-data leading-body">{children}</span>}
    </div>
  );
}

export function Times({
  zone,
  times,
  chosen,
  onPick,
  label,
}: {
  zone: string;
  times: readonly string[];
  chosen?: string | undefined;
  onPick: (at: string) => void;
  label?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      {label !== undefined && (
        <span className="text-caption leading-body text-text-muted">{label}</span>
      )}
      <div className="site-times grid gap-2">
        {times.map((at) => (
          <TimeButton
            key={at}
            time={clockIn(zone, new Date(at))}
            state={at === chosen ? 'chosen' : 'free'}
            onClick={() => {
              onPick(at);
            }}
          />
        ))}
      </div>
    </div>
  );
}

/** The nearest free times beside one that went, by day; a number says itself in words. */
export function Nearest({
  zone,
  nearest,
  onPick,
}: {
  zone: string;
  nearest: readonly NextFree[];
  onPick: (pick: Pick) => void;
}) {
  const days = new Map<string, string[]>();
  for (const next of nearest) {
    if (next.kind !== 'slot' || next.startsAt === undefined) continue;
    const date = dateIn(zone, new Date(next.startsAt));
    days.set(date, [...(days.get(date) ?? []), next.startsAt]);
  }
  const numbers = nearest.filter((next) => next.kind === 'queue');
  if (days.size === 0 && numbers.length === 0) return <p className="m-0">{text('noNear')}</p>;
  return (
    <>
      {[...days].map(([date, times]) => (
        <Times
          key={date}
          zone={zone}
          times={times}
          label={dayOf(zone, date)}
          onPick={(startsAt) => {
            onPick({ startsAt });
          }}
        />
      ))}
      {numbers.map((next) => {
        const pick = pickOf(next);
        const { date = '', nextNumber = 0, expectedAt = '' } = next;
        if (pick === null || nextNumber === 0 || expectedAt === '') return null;
        return (
          <Choice
            key={`${date}${next.shiftId ?? ''}`}
            chosen={false}
            title={numberWhen(zone, { number: nextNumber, date, expectedAt })}
            onChoose={() => {
              onPick(pick);
            }}
          />
        );
      })}
    </>
  );
}

const watch = (changed: () => void) => {
  window.addEventListener('online', changed);
  window.addEventListener('offline', changed);
  return () => {
    window.removeEventListener('online', changed);
    window.removeEventListener('offline', changed);
  };
};
export const useOnline = (): boolean =>
  useSyncExternalStore(
    watch,
    () => navigator.onLine,
    () => true,
  );

export function Offline({ children }: { children: ReactNode }) {
  return (
    <p
      role="status"
      className="m-0 flex items-center gap-3 rounded-control border border-status-warning-border bg-status-warning-bg px-4 py-2 text-data leading-body text-status-warning-fg"
    >
      <Icon name="wifi-slash" />
      <span>
        <strong className="font-semibold">{text('offlineTitle')}</strong> {children}
      </span>
    </p>
  );
}

export function PageFailed({ phone, onRetry }: { phone: string | null; onRetry: () => void }) {
  return (
    <EmptyState
      icon="warning"
      headingLevel={1}
      title={text('errorTitle')}
      description={
        phone === null ? text('errorBody') : text('errorBodyPhone', { phone: phoneIn(phone) })
      }
      actions={
        <Button variant="primary" onClick={onRetry}>
          {text('tryAgain')}
        </Button>
      }
    />
  );
}

/** «محاولات كثيرة من هذا الجهاز», with when to try again. */
export function TooMany({
  zone,
  until,
  phone,
}: {
  zone: string;
  until: string | undefined;
  phone: string | null;
}) {
  const at = phone === null ? {} : { phone: phoneIn(phone) };
  return (
    <Callout tone="warning" icon="clock" title={text('manyTitle')}>
      {until === undefined
        ? text(phone === null ? 'manySoonNoPhone' : 'manySoon', at)
        : text(phone === null ? 'manyBodyNoPhone' : 'manyBody', {
            ...at,
            time: timeOf(zone, until),
          })}
    </Callout>
  );
}

export const codeWords = (code: string): string =>
  ltr(`${code.slice(0, 3)} ${code.slice(3)}`.trim());
