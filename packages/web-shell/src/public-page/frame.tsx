// The frame of the pages about what patients see (slice A-11a-03; `A11PublicPage`, `A11Online`,
// `A11Poster`, approved 2026-12-24): the path, the title with what stands beside it, the chips between
// the three pages, and why nothing can be changed now.
import { Button, Callout, Card, cn, EmptyState, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useOnline } from '../appointments/book/use-booking.ts';
import { Crumbs } from '../clinical/crumbs.tsx';
import { useReadOnly } from '../support/support-banner.tsx';
import type { Refused } from './data.ts';
import { type PublicPageText, usePublicPageText } from './text.ts';

export type PublicTab = 'page' | 'online' | 'poster';
const TABS = [
  ['page', '/settings/public-page', 'tabPage'],
  ['online', '/settings/online-booking', 'tabOnline'],
  ['poster', '/settings/poster', 'tabPoster'],
] as const;

const CHIP = cn(
  'inline-flex min-h-(--shifa-size-control-sm) items-center rounded-pill border border-border-strong bg-bg-surface px-4 py-1',
  'text-data leading-heading text-text-default no-underline hover:bg-selection-subtle pointer-coarse:min-h-(--shifa-size-control-md)',
  'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus',
  'aria-[current=page]:border-brand-primary aria-[current=page]:bg-selection-strong aria-[current=page]:font-semibold',
);

function Chips({ current }: { current: PublicTab }) {
  const text = usePublicPageText();
  return (
    <nav aria-label={text('tabs')} className="flex flex-wrap gap-2">
      {TABS.map(([tab, to, label]) => (
        <Link
          key={tab}
          to={to}
          className={CHIP}
          activeOptions={{ exact: true }}
          aria-current={tab === current ? 'page' : undefined}
        >
          {text(label)}
        </Link>
      ))}
    </nav>
  );
}

/** Whether something may be changed on these pages now. */
export function useChangeable(): boolean {
  const support = useReadOnly();
  const online = useOnline();
  return !support && online;
}

export function PublicFrame({
  place = 'settings',
  from,
  title,
  text: under,
  beside,
  tab,
  allowed,
  children,
}: {
  place?: 'settings' | 'branches' | 'scheduling' | 'myHours' | 'account';
  /** Where the person came from, first in the path. */
  from: ReactNode;
  title: string;
  text: string;
  /** Beside the title: a badge, or the page's one action. */
  beside?: ReactNode;
  /** The chips between the three pages, for the owner. */
  tab?: PublicTab | undefined;
  allowed: boolean;
  children: ReactNode;
}) {
  const text = usePublicPageText();
  const support = useReadOnly();
  const online = useOnline();
  return (
    <AppFrame current={place} title="" description="">
      <Crumbs items={[from, title]} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="m-0 text-heading-md leading-heading font-semibold">{title}</h1>
          <p className="m-0 text-data leading-body text-text-muted">{under}</p>
        </div>
        {allowed && beside}
      </div>
      {allowed && tab !== undefined && <Chips current={tab} />}
      {allowed && support && (
        <Callout tone="info" title={text('supportTitle')}>
          {text('supportText')}
        </Callout>
      )}
      {allowed && !support && !online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('offlineText')}
        </Callout>
      )}
      {children}
    </AppFrame>
  );
}

const Room = ({ children }: { children: ReactNode }) => (
  <Card className="p-(--shifa-card-padding)">{children}</Card>
);

export const Denied = ({ title, children }: { title: string; children: string }) => (
  <Room>
    <EmptyState icon="eye-slash" headingLevel={2} title={title} description={children} />
  </Room>
);

export function Failed({ retry }: { retry: () => void }) {
  const text = usePublicPageText();
  return (
    <Room>
      <EmptyState
        icon="warning"
        headingLevel={2}
        title={text('failedTitle')}
        description={text('failedText')}
        actions={
          <Button variant="primary" onClick={retry}>
            {text('retry')}
          </Button>
        }
      />
    </Room>
  );
}

export function Loading() {
  const text = usePublicPageText();
  return (
    <Room>
      <SkeletonGroup label={text('loading')}>
        <SkeletonText lines={8} />
      </SkeletonGroup>
    </Room>
  );
}

const SAID = {
  lost: ['danger', 'lostTitle', 'lostText'],
  stale: ['warning', 'staleTitle', 'staleText'],
  feature: ['warning', 'featureTitle', 'featureText'],
  notReady: ['warning', 'notReadyTitle', 'notReadyText'],
  refused: ['danger', 'refusedTitle', 'refusedText'],
} as const satisfies Record<Refused, readonly [string, string, string]>;

/** Why the last change did not go through. */
export function RefusedNote({ why }: { why: Refused | null }) {
  const text: PublicPageText = usePublicPageText();
  if (why === null) return null;
  const [tone, title, under] = SAID[why];
  return (
    <Callout tone={tone} title={text(title)}>
      {text(under)}
    </Callout>
  );
}
