// NoticeItem and NoticeBell (slice A-09-05), as the owner approved the sheet on 2026-12-24 ("Shifa
// Screens · Clinic web", page "Proposals", A09SheetComponents; in their panel on A09Bell): one
// notice of the clinic, tinted with a dot until it is read, and the bell with how many are unread.
// The panel, its groups and its texts belong to the screen (A-09-06).
import type { ComponentProps, MouseEvent } from 'react';
import { CountBadge } from '../badge/badge.tsx';
import { Button } from '../button/button.tsx';
import { Icon, type IconName } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { useDirection } from '../providers/direction-provider.tsx';

export type NoticeTone = 'neutral' | 'info' | 'warning' | 'danger';

const TONE: Record<NoticeTone, string> = {
  neutral: 'bg-status-neutral-bg text-status-neutral-fg',
  info: 'bg-status-info-bg text-status-info-fg',
  warning: 'bg-status-warning-bg text-status-warning-fg',
  danger: 'bg-status-danger-bg text-status-danger-fg',
};

const WORDS = {
  rtl: {
    unread: 'غير مقروء',
    bell: 'الإشعارات',
    count: (n: string) => `الإشعارات، ${n} غير مقروءة`,
  },
  ltr: {
    unread: 'Unread',
    bell: 'Notifications',
    count: (n: string) => `Notifications, ${n} unread`,
  },
} as const;

export interface NoticeItemProps {
  tone?: NoticeTone | undefined;
  icon: IconName;
  title: string;
  detail?: string | undefined;
  /** When, in words («قبل 11 دقيقة»). */
  at: string;
  unread?: boolean | undefined;
  /** Where it leads («افتح الموعد»). `onOpen` runs before the browser follows it. */
  link?:
    | { label: string; href: string; onOpen?: (event: MouseEvent<HTMLAnchorElement>) => void }
    | undefined;
  className?: string | undefined;
}

export function NoticeItem({
  tone = 'info',
  icon,
  title,
  detail,
  at,
  unread = false,
  link,
  className,
}: NoticeItemProps) {
  const words = WORDS[useDirection()];
  return (
    <div
      data-slot="notice-item"
      data-unread={unread || undefined}
      className={cn(
        'flex min-w-0 items-start gap-3 px-4 py-3 font-ui text-data leading-body text-text-default',
        unread && 'bg-selection-subtle',
        className,
      )}
    >
      <span
        className={cn(
          'inline-flex size-(--shifa-size-control-md) shrink-0 items-center justify-center rounded-control',
          TONE[tone],
        )}
      >
        <Icon name={icon} size="md" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1 break-words">
        <strong className="max-w-full font-semibold">{title}</strong>
        {detail !== undefined && <span className="max-w-full">{detail}</span>}
        <span className="text-caption text-text-muted">{at}</span>
        {link !== undefined && (
          <a
            href={link.href}
            className="rounded-mark py-0.5 text-brand-primary underline focus-visible:outline-2 focus-visible:outline-border-focus"
            {...(link.onOpen === undefined ? {} : { onClick: link.onOpen })}
          >
            {link.label}
          </a>
        )}
      </div>
      {unread && (
        <span
          role="img"
          aria-label={words.unread}
          className="mt-2 inline-block size-2 shrink-0 rounded-full bg-brand-primary"
        />
      )}
    </div>
  );
}

export interface NoticeBellProps
  extends Pick<ComponentProps<'button'>, 'aria-expanded' | 'aria-haspopup' | 'aria-controls'> {
  /** The unread ones; no number at 0, «99+» above 99. */
  count: number;
  onClick?: ((event: MouseEvent<HTMLElement>) => unknown) | undefined;
  className?: string | undefined;
}

export function NoticeBell({ count, onClick, className, ...aria }: NoticeBellProps) {
  const words = WORDS[useDirection()];
  const unread = Math.max(0, count);
  const label = unread === 0 ? words.bell : words.count(unread > 99 ? '99+' : String(unread));
  return (
    <span data-slot="notice-bell" className={cn('relative inline-flex', className)}>
      <Button
        {...aria}
        variant="ghost"
        startIcon="bell"
        aria-label={label}
        {...(onClick === undefined ? {} : { onClick })}
      />
      {/* The button's name says the number; the badge is for the eyes. */}
      <span aria-hidden="true" className="pointer-events-none absolute end-0 top-0 inline-flex">
        <CountBadge tone="danger" count={unread} label="" />
      </span>
    </span>
  );
}
