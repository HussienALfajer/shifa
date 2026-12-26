// What the statements' pages share (slice A-12-06; drawings `A12Statements`, `A12MyStatement`): the
// state's badge, one row of a list, the way back and the card in place of a page with no answer.
import type { StatementsKey } from '@shifa/i18n';
import { Badge, EmptyState, Icon, SkeletonGroup, SkeletonText } from '@shifa/ui';
import type { ReactNode } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { kindOf } from '../data.ts';
import { Failed, Offline, Room } from '../frame.tsx';
import { useReportingText } from '../text.ts';
import { type StateLook, useStatementsText } from './words.ts';

/** A link inside a line of text. */
export const TEXT_LINK =
  'text-brand-primary outline-none hover:underline focus-visible:outline-2 focus-visible:outline-border-focus';
/** «رجوع إلى الكشوف», above a page's title. */
export const BACK_LINK = `inline-flex items-center gap-1 self-start text-data leading-body no-underline max-lg:min-h-(--shifa-size-control-lg) ${TEXT_LINK}`;

export const BackIcon = () => <Icon name="caret-back" />;

export function StateBadge({ look }: { look: StateLook }) {
  const text = useStatementsText();
  return (
    <Badge tone={look.tone} icon={look.icon}>
      {text(look.word)}
    </Badge>
  );
}

export function Fact({
  label,
  children,
  className = '',
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex min-w-0 basis-(--shifa-width-37-5) flex-col gap-1 ${className}`}>
      <span className="text-caption leading-body text-text-muted">{label}</span>
      <span className="text-body leading-body font-semibold tabular-nums">{children}</span>
    </div>
  );
}

/** One month or one doctor: its name, its figures, its state and the button that opens it. */
export function StatementRow({
  title,
  sub,
  children,
  look,
  note,
  open,
}: {
  title: string;
  sub?: string;
  children: ReactNode;
  look: StateLook;
  note?: string | undefined;
  open: ReactNode;
}) {
  return (
    // Two columns on a phone and a tablet, whose navigation leaves no room for one line.
    <li className="grid grid-cols-2 items-center gap-x-5 gap-y-3 border-b border-border-default px-(--shifa-card-padding) py-4 last:border-b-0 lg:flex">
      <div className="flex min-w-0 flex-1 flex-col gap-1 max-md:col-span-2">
        <span className="text-body leading-body font-semibold">{title}</span>
        {sub !== undefined && (
          <span className="text-caption leading-body text-text-muted tabular-nums">{sub}</span>
        )}
      </div>
      {children}
      <div className="flex min-w-0 basis-(--shifa-width-37-5) flex-col items-start gap-1">
        <StateBadge look={look} />
        {note !== undefined && (
          <span className="text-caption leading-body text-text-muted tabular-nums">{note}</span>
        )}
      </div>
      <div className="flex max-md:col-span-2">{open}</div>
    </li>
  );
}

export function Computing({ lines = 8 }: { lines?: number }) {
  const text = useStatementsText();
  return (
    <Room>
      <SkeletonGroup label={text('loading')}>
        <SkeletonText lines={lines} />
      </SkeletonGroup>
    </Room>
  );
}

/** In place of a page whose first answer has not come. */
export function Unanswered({
  read,
  gone = 'goneText',
}: {
  read: { isError: boolean; error: unknown; refetch: () => unknown };
  /** What a 404 means here. */
  gone?: StatementsKey;
}) {
  const text = useStatementsText();
  const say = useReportingText();
  const online = useOnline();
  if (!read.isError) return online ? <Computing /> : <Offline>{text('offlineEmpty')}</Offline>;
  const kind = kindOf(read.error);
  if (kind === 'gone' || kind === 'denied')
    return (
      <Room>
        <EmptyState
          icon={kind === 'gone' ? 'calendar' : 'eye-slash'}
          headingLevel={2}
          title={kind === 'gone' ? text('goneTitle') : say('deniedTitle')}
          description={kind === 'gone' ? text(gone) : say('deniedText')}
        />
      </Room>
    );
  return (
    <Failed
      title={kind === 'busy' ? say('busyTitle') : text('errorTitle')}
      description={
        kind === 'busy' ? say('busyText') : text(kind === 'timeout' ? 'timeoutText' : 'errorText')
      }
      retry={() => void read.refetch()}
    />
  );
}
