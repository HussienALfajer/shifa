// Small parts the clinic's page and the doctor's share (slice A-11a-03): a card, a fact with its
// icon, the phone and share buttons, the way there and the week's hours.
import type { GeoPin, PublicBranch } from '@shifa/contracts';
import { mapsLink } from '@shifa/map/points';
import { buttonClasses, buttonIconSize, cn, Icon, MapBox } from '@shifa/ui/server';
import { phoneWords } from '../lib/say.ts';
import { text } from '../lib/text.ts';
import { type Clock, hoursRows } from '../lib/time.ts';
import { callHref, Fact, LinkButton } from './bits.tsx';
import { MapOpener } from './map-opener.tsx';
import { ShareLink } from './share-link.tsx';

export * from './bits.tsx';

export function CallButton({ phone, wide }: { phone: string | null; wide?: boolean }) {
  if (phone === null) return null;
  return (
    <LinkButton href={callHref(phone)} icon="phone" {...(wide === undefined ? {} : { wide })}>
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
