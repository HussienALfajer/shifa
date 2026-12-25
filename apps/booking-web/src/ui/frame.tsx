// The frame of every public page (slice A-11a-03; drawings `A11Clinic`, `A11Doctor`, `A11Privacy`):
// the clinic's name on top, «مواعيدي» beside it (A-11a-05), the page, «الخصوصية» at its foot.
import { cn, Icon, Portrait } from '@shifa/ui/server';
import type { ReactNode } from 'react';
import { text } from '../lib/text.ts';
import { TEXT_LINK } from './bits.tsx';
import { PageLife } from './page-life.tsx';

const LINK = cn(
  'text-text-muted underline',
  'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus',
);

export interface FrameProps {
  name: string;
  /** Counts a visit of this clinic's page and watches the connection. */
  visits?: string;
  /** A page to read: a narrower column. */
  slim?: boolean;
  /** «مواعيدي» on top; not on the platform's own page, nor there itself. */
  mine?: boolean;
  children: ReactNode;
}

export function Frame({ name, visits, slim = false, mine = true, children }: FrameProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg-app font-ui text-body leading-body text-text-default">
      <header className="flex min-h-(--shifa-size-row) items-center gap-3 border-b border-border-default bg-bg-surface px-4 py-2">
        <Portrait name={name} size="sm" />
        <strong className="text-data leading-heading font-semibold">{name}</strong>
        {mine && (
          <a href="/my" className={cn(TEXT_LINK, 'ms-auto shrink-0')}>
            {text('mine')}
          </a>
        )}
      </header>
      {visits !== undefined && (
        <PageLife address={visits}>
          <p
            role="status"
            className="m-0 flex items-center gap-3 border-b border-status-warning-border bg-status-warning-bg px-4 py-2 text-data leading-body text-status-warning-fg"
          >
            <Icon name="wifi-slash" />
            <span>
              <strong className="font-semibold">{text('offlineTitle')}</strong>{' '}
              {text('offlineBody')}
            </span>
          </p>
        </PageLife>
      )}
      <main
        className={cn(
          'mx-auto flex w-full flex-1 flex-col gap-4 px-4 pt-5 pb-8 sm:gap-5 sm:px-6 sm:py-8',
          slim ? 'site-slim' : 'site-wide',
        )}
      >
        {children}
      </main>
      <footer className="flex flex-wrap justify-center gap-x-5 gap-y-2 border-t border-border-default p-4 text-caption leading-body text-text-muted">
        <a href="/privacy" className={LINK}>
          {text('privacy')}
        </a>
        <span>{text('poweredBy')}</span>
      </footer>
    </div>
  );
}
