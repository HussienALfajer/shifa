// What the messages' screens share (slice A-09-05; the drawings' `a09.css`): the pages' frame with its
// three tabs, a card's head, the figures of a page, numbered steps, bullet points, the line that
// says what is awaited, and why a command was refused.
import type { MessagingKey } from '@shifa/i18n';
import { Callout, Card, cn, Spinner } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { isOwner, useSignedIn } from '../account/data.ts';
import { useOnline } from '../appointments/book/use-booking.ts';
import { PageHead } from '../clinical/printing/page-parts.tsx';
import { isSupport } from '../guard.ts';
import type { SessionView } from '../session.ts';
import { useReadOnly } from '../support/support-banner.tsx';
import { type MessagingText, useMessagingText } from './text.ts';

const TABS = [
  { tab: 'whatsapp', to: '/settings/whatsapp', label: 'waTitle' },
  { tab: 'events', to: '/settings/messages', label: 'eventsTitle' },
  { tab: 'poster', to: '/settings/whatsapp/poster', label: 'posterTitle' },
] as const;
export type MessagingTab = (typeof TABS)[number]['tab'];

/** Who opens which page; the server decides again. */
export function mayOpen(session: SessionView | undefined, tab: MessagingTab): boolean {
  if (session === undefined) return false;
  if (tab === 'whatsapp') return isOwner(session);
  if (tab === 'events') return session.permissions.includes('messages.setup.manage');
  // The clinic's number is on it: never in a support session.
  return !isSupport(session) && (isOwner(session) || session.permissions.includes('messages.view'));
}

const CHIP = cn(
  'inline-flex min-h-(--shifa-size-control-md) items-center rounded-pill border border-border-default bg-bg-surface px-4',
  'text-data leading-heading font-medium text-text-default no-underline hover:bg-selection-subtle',
  'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus',
  'aria-[current=page]:border-brand-primary aria-[current=page]:bg-selection-strong aria-[current=page]:font-semibold',
);

function Tabs({ current }: { current: MessagingTab }) {
  const text = useMessagingText();
  const session = useSignedIn();
  const shown = TABS.filter((t) => t.tab === current || mayOpen(session, t.tab));
  if (shown.length < 2) return null;
  return (
    <nav aria-label={text('tabsLabel')} className="flex flex-wrap gap-2">
      {shown.map((t) => (
        <Link
          key={t.tab}
          to={t.to}
          className={CHIP}
          activeOptions={{ exact: true }}
          aria-current={t.tab === current ? 'page' : undefined}
        >
          {text(t.label)}
        </Link>
      ))}
    </nav>
  );
}

/** A messages page: the path, the title, the tabs, and what support or no connection changes. */
export function MessagingFrame({
  tab,
  title,
  description,
  offline,
  children,
}: {
  tab: MessagingTab;
  title: MessagingKey;
  description: MessagingKey;
  /** What the page still does without a connection. */
  offline: string;
  children: ReactNode;
}) {
  const text = useMessagingText();
  const session = useSignedIn();
  const support = useReadOnly();
  const online = useOnline();
  const open = mayOpen(session, tab);
  const settings = isOwner(session) ? (
    <Link key="settings" to="/settings">
      {text('crumbSettings')}
    </Link>
  ) : (
    text('crumbSettings')
  );
  return (
    <AppFrame current="settings" title="" description="">
      <PageHead from={settings} title={text(title)} text={text(description)} />
      <Tabs current={tab} />
      {open && support && (
        <Callout tone="info" title={text('supportTitle')}>
          {text('supportText')}
        </Callout>
      )}
      {open && !support && !online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {offline}
        </Callout>
      )}
      {children}
    </AppFrame>
  );
}

/** The pages' column of cards. */
export function Column({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-5" style={{ maxWidth: 'calc(var(--shifa-width-140) * 2)' }}>
      {children}
    </div>
  );
}

/** Two columns, the first wider unless `even`; one on a phone and a tablet (a QR needs the width). */
export function Columns({ even = false, children }: { even?: boolean; children: ReactNode }) {
  return (
    <div className={cn('grid items-start gap-5', even ? 'lg:grid-cols-2' : 'lg:grid-cols-5')}>
      {children}
    </div>
  );
}

export function MessagingCard({
  title,
  text,
  badge,
  children,
}: {
  title: ReactNode;
  text?: ReactNode;
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="gap-4 p-(--shifa-card-padding)">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
          <h2 className="m-0 text-heading-sm leading-heading font-semibold">{title}</h2>
          {text !== undefined && (
            <p className="m-0 text-caption leading-body text-text-muted">{text}</p>
          )}
        </div>
        {badge}
      </div>
      {children}
    </Card>
  );
}

export interface Figure {
  key: string;
  value: string;
  label: string;
}

/** Up to four figures in one frame, two by two on a phone. */
export function Figures({ items }: { items: readonly Figure[] }) {
  return (
    <dl className="m-0 grid grid-cols-2 overflow-hidden rounded-control border border-border-default lg:grid-cols-4">
      {items.map((f, i) => (
        <div
          key={f.key}
          data-figure={f.key}
          className={cn(
            'flex min-w-0 flex-col-reverse justify-end gap-1 border-border-default px-4 py-3',
            i % 2 === 1 && 'border-s',
            i === 2 && 'lg:border-s',
            i >= 2 && 'border-t lg:border-t-0',
          )}
        >
          <dt className="text-caption leading-body text-text-muted">{f.label}</dt>
          <dd className="m-0 text-heading-sm leading-heading font-semibold tabular-nums">
            {f.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Numbered steps; the digits are Western, as everywhere (OD-20). */
export function Steps({ items }: { items: readonly ReactNode[] }) {
  return (
    <ol className="m-0 flex list-none flex-col gap-4 p-0 text-data leading-body">
      {items.map((item, index) => (
        // Fixed text: the order never changes.
        // biome-ignore lint/suspicious/noArrayIndexKey: the list is static
        <li key={index} className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="grid size-(--shifa-space-7) shrink-0 place-items-center rounded-pill bg-bg-surface-raised font-semibold tabular-nums"
          >
            {String(index + 1)}
          </span>
          <span className="min-w-0 flex-1">{item}</span>
        </li>
      ))}
    </ol>
  );
}

export function Points({ items }: { items: readonly string[] }) {
  return (
    <ul className="m-0 flex list-disc flex-col gap-2 ps-5 text-data leading-body">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

/** «ننتظر المسح…» with its spinner; announced when it changes. */
export function Awaiting({ children, still = false }: { children: string; still?: boolean }) {
  return (
    <p role="status" className="m-0 flex items-center gap-2 text-data leading-body">
      {!still && (
        // The words beside it say what is awaited; the petals are for the eyes.
        <span aria-hidden="true" className="inline-flex">
          <Spinner size="sm" delay={0} />
        </span>
      )}
      <span>{children}</span>
    </p>
  );
}

/** A light plate on the raised pane, for a QR and what stands under it. */
export function QrPane({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-control bg-bg-surface-raised p-5 text-center">
      {children}
    </div>
  );
}

/** The sides of the pages' QR codes: the linking one is read across a desk. */
export const QR_BIG = 'size-(--shifa-width-60)';

/** Why a command changed nothing, in the words every messages page uses. */
export function refusalText(text: MessagingText, code: string): string {
  if (code === 'network') return text('actionFailedNetwork');
  if (code === 'gateway_down') return text('actionGateway');
  if (code === 'stale' || code === 'not_linked' || code === 'already_linked') {
    return text('actionStale');
  }
  if (code === 'stopped_by_platform') return text('stateStoppedPlain');
  return text('actionFailedServer');
}

export function RefusalCallout({
  code,
  children,
}: {
  code: string | null;
  children?: string | undefined;
}) {
  const text = useMessagingText();
  if (code === null || code === 'busy') return null;
  return (
    <Callout
      data-testid="messaging-refused"
      data-code={code}
      tone="danger"
      icon={code === 'network' ? 'wifi-slash' : 'warning'}
      title={text('actionFailedTitle')}
    >
      {children ?? refusalText(text, code)}
    </Callout>
  );
}
