// Small parts the clinic's page and the doctor's share (slice A-11a-03): a card, a fact with its
// icon, the phone and share buttons, the way there and the week's hours.
import type { GeoPin, PublicBranch } from '@shifa/contracts';
import { mapsLink } from '@shifa/map/points';
import { buttonClasses, buttonIconSize, cn, Icon, type IconName, MapBox } from '@shifa/ui/server';
import type { ReactNode } from 'react';
import { phoneWords } from '../lib/say.ts';
import { ltr, text } from '../lib/text.ts';
import { type Clock, hoursRows } from '../lib/time.ts';
import { MapOpener } from './map-opener.tsx';
import { ShareLink } from './share-link.tsx';

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={cn(
        'flex flex-col gap-4 rounded-surface border border-(--shifa-card-border) bg-(--shifa-card-bg) p-4 shadow-card sm:p-6',
        className,
      )}
    >
      {children}
    </section>
  );
}

export const H2 = 'm-0 text-heading-sm leading-heading font-semibold';
export const H1 = 'm-0 text-heading-md leading-heading font-bold';
export const TEXT_LINK = cn(
  'w-fit text-data leading-body font-medium text-brand-primary no-underline',
  'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus',
);

export interface LinkButtonProps {
  href: string;
  children: ReactNode;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  wide?: boolean;
}

/** A link that looks like a button: it works without scripts. */
export function LinkButton({
  href,
  children,
  icon,
  variant = 'secondary',
  size = 'md',
  label,
  wide = false,
}: LinkButtonProps) {
  return (
    <a
      href={href}
      aria-label={label}
      className={cn(buttonClasses({ variant, size }), wide && 'w-full')}
    >
      {icon !== undefined && <Icon name={icon} size={buttonIconSize(size)} />}
      {children}
    </a>
  );
}

export const callHref = (phone: string): string => `tel:${phone}`;

export function CallButton({ phone, wide }: { phone: string | null; wide?: boolean }) {
  if (phone === null) return null;
  return (
    <LinkButton
      href={callHref(phone)}
      icon="phone"
      {...(wide === undefined ? {} : { wide })}
    >
      {text(wide === undefined ? 'call' : 'callClinic')}
    </LinkButton>
  );
}

export function Share({ url, title }: { url: string; title: string }) {
  return (
    <ShareLink
      url={url}
      title={title}
      copied={text('shareCopied')}
      className={buttonClasses({ variant: 'ghost', size: 'md' })}
    >
      <Icon name="share" size={buttonIconSize('md')} />
      {text('share')}
    </ShareLink>
  );
}

export function Directions({
  pin,
  branch,
  agent,
  size = 'md',
}: {
  pin: GeoPin | null;
  branch: string;
  agent: string;
  size?: 'sm' | 'md';
}) {
  if (pin === null) return null;
  return (
    <LinkButton
      href={mapsLink(pin, agent)}
      icon="arrow-forward"
      size={size}
      label={text('directionsTo', { branch })}
    >
      {text('directions')}
    </LinkButton>
  );
}

/** Rows with an icon at their start and a line between them. */
export function Facts({ children }: { children: ReactNode }) {
  return <ul className="m-0 flex list-none flex-col p-0">{children}</ul>;
}

export function Fact({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <li className="flex gap-3 border-t border-border-default py-3 text-data leading-body first:border-t-0 first:pt-0 last:pb-0">
      <Icon name={icon} className="mt-1 text-icon-muted" />
      <span className="flex min-w-0 flex-col gap-0.5">{children}</span>
    </li>
  );
}

/** «فرع الشهباء», its address and what stands near it (criterion 55). */
export function BranchFact({ branch }: { branch: PublicBranch }) {
  return (
    <Fact icon="buildings">
      <b className="font-semibold">{branch.name}</b>
      {branch.address !== null && <span>{branch.address}</span>}
      {branch.landmark !== null && (
        <small className="text-caption leading-body text-text-muted">{branch.landmark}</small>
      )}
    </Fact>
  );
}

export function PhoneFact({ phone }: { phone: string | null }) {
  if (phone === null) return null;
  return (
    <Fact icon="phone">
      <a href={callHref(phone)} dir="ltr" className="w-fit text-brand-primary underline">
        {phoneWords(phone)}
      </a>
    </Fact>
  );
}

export function Hours({ clock, hours }: { clock: Clock; hours: PublicBranch['hours'] }) {
  return (
    <dl className="site-hours m-0 grid gap-x-5 gap-y-1 text-data leading-body tabular-nums">
      {hoursRows(clock, hours).map((row) => (
        <div key={row.days} className={cn('contents', row.today && 'font-semibold')}>
          <dt>{row.days}</dt>
          <dd className="m-0">{row.times ?? text('closedDay')}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Of the branches with a pin; without one the address stands alone. */
export function BranchMap({ branches }: { branches: readonly PublicBranch[] }) {
  const pins = branches.flatMap((b) => (b.pin ? [{ ...b.pin, label: b.name }] : []));
  if (pins.length === 0) return null;
  return (
    <MapBox
      label={text('mapOf', { place: pins.map((p) => p.label).join(text('rangeJoin')) })}
      ask={
        <MapOpener
          pins={pins}
          buttonClass={buttonClasses({ variant: 'secondary', size: 'md' })}
          words={{
            show: text('showMap'),
            note: text('mapNote'),
            loading: text('mapLoading'),
            failed: text('mapFailed'),
          }}
        />
      }
    />
  );
}

export const openUntil = (branches: readonly PublicBranch[], clockOf: (at: Date) => string) => {
  const last = branches
    .flatMap((b) => (b.openNow ? [Date.parse(b.openNow.until)] : []))
    .sort((a, b) => b - a)[0];
  return last === undefined ? null : text('openUntil', { time: ltr(clockOf(new Date(last))) });
};
