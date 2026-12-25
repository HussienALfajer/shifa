// «الإشعارات» (slice A-09-06), as the owner approved `A09Bell` on 2026-12-24: under the bell at the end
// of the bar, the whole screen on a phone. Opening a notice's link reads that one; «علّمها كلها
// مقروءة» reads up to the newest row shown. A press outside or Escape closes it.
import {
  Button,
  cn,
  EmptyState,
  IconButton,
  NoticeItem,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { type MouseEvent, useEffect, useId, useRef } from 'react';
import { DEFAULT_ZONE, useOnline } from '../../appointments/book/use-booking.ts';
import { dayIn } from '../../appointments/time.ts';
import { useIsPhone } from '../../auth/media.ts';
import { PageFailed } from '../../clinical/printing/page-parts.tsx';
import { type Notice, useNotices } from '../reception-data.ts';
import { useNow } from '../reception-frame.tsx';
import { useMessagingText } from '../text.ts';
import { type NoticePlace, noticeAt, noticeWords } from './words.ts';

const HREF = {
  appointment: '/appointments',
  calendar: '/appointments',
  queue: '/queue',
  tasks: '/messages',
  whatsapp: '/settings/whatsapp',
  requests: '/appointments/requests',
  verification: '/account/verification',
} as const satisfies Record<NoticePlace, string>;

const SECTION =
  'm-0 border-y border-border-default bg-bg-surface-raised px-4 py-2 text-caption leading-body font-medium text-text-muted';

/** A press on the page behind it; the bell's own press is the bell's. */
function useOutside(panel: { current: HTMLElement | null }, onClose: () => void) {
  useEffect(() => {
    const pressed = (event: PointerEvent) => {
      const at = event.target;
      if (!(at instanceof Element) || panel.current?.contains(at) === true) return;
      if (at.closest('[data-slot="notice-bell"]') === null) onClose();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', pressed);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', pressed);
      document.removeEventListener('keydown', key);
    };
  }, [panel, onClose]);
}

export function NoticesPanel({
  tenantId,
  userId,
  onRead,
  onAppointment,
  onClose,
}: {
  tenantId: string;
  userId: string;
  onRead: (what: { ids: string[] } | { upTo: string }) => void;
  onAppointment: (appointment: { id: string; branchId: string | null }) => void;
  onClose: () => void;
}) {
  const text = useMessagingText();
  const phone = useIsPhone();
  const online = useOnline();
  const navigate = useNavigate();
  const list = useNotices(tenantId, userId);
  const now = useNow();
  const titleId = useId();
  const panel = useRef<HTMLElement>(null);
  useOutside(panel, onClose);
  useEffect(() => {
    panel.current?.focus();
  }, []);

  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const newest = items[0];
  const today = dayIn(now, DEFAULT_ZONE);
  const isToday = (n: Notice) => dayIn(n.at, DEFAULT_ZONE) === today;
  const sections = [
    { title: text('bellToday'), rows: items.filter(isToday) },
    { title: text('bellBefore'), rows: items.filter((n) => !isToday(n)) },
  ].filter((s) => s.rows.length > 0);

  function open(notice: Notice, place: NoticePlace, event: MouseEvent<HTMLAnchorElement>) {
    if (notice.readAt === null) onRead({ ids: [notice.id] });
    // A new tab or window is the browser's.
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    onClose();
    const id = notice.subject?.appointmentId ?? null;
    if (place === 'appointment' && id !== null) onAppointment({ id, branchId: notice.branchId });
    else void navigate({ to: HREF[place] });
  }

  const row = (notice: Notice) => {
    const words = noticeWords(text, notice, now);
    return (
      <NoticeItem
        key={notice.id}
        tone={words.tone}
        icon={words.icon}
        title={words.title}
        detail={words.detail}
        at={noticeAt(text, notice.at, now)}
        unread={notice.readAt === null}
        link={{
          label: words.link,
          href: HREF[words.place],
          onOpen: (event) => {
            open(notice, words.place, event);
          },
        }}
      />
    );
  };

  return (
    <section
      ref={panel}
      role="dialog"
      aria-modal={phone || undefined}
      aria-labelledby={titleId}
      tabIndex={-1}
      data-testid="notices"
      className={cn(
        'z-20 flex flex-col overflow-auto bg-bg-surface font-ui text-text-default outline-none',
        phone
          ? 'fixed inset-0'
          : 'absolute end-4 top-full w-(--shifa-size-drawer) rounded-b-surface border border-border-default shadow-overlay',
      )}
      style={phone ? undefined : { maxHeight: 'calc(100dvh - var(--shifa-size-row) * 2)' }}
    >
      <div className="flex items-center gap-2 px-4 py-3">
        <h2 id={titleId} className="m-0 flex-1 text-body leading-heading font-semibold">
          {text('bellTitle')}
        </h2>
        {newest !== undefined && items.some((n) => n.readAt === null) && (
          <Button
            variant="ghost"
            size="sm"
            startIcon="check"
            disabled={!online}
            onClick={() => {
              onRead({ upTo: newest.id });
            }}
          >
            {text('bellReadAll')}
          </Button>
        )}
        <IconButton icon="x" label={text('close')} variant="ghost" onClick={onClose} />
      </div>
      {list.isPending ? (
        <div className="p-4">
          <SkeletonGroup label={text('loading')}>
            <SkeletonText lines={6} />
          </SkeletonGroup>
        </div>
      ) : list.isError && items.length === 0 ? (
        <PageFailed title={text('bellFailedTitle')} retry={() => void list.refetch()} />
      ) : items.length === 0 ? (
        <div className="p-5">
          <EmptyState
            art="jasmine"
            headingLevel={3}
            title={text('bellEmptyTitle')}
            description={text('bellEmptyText')}
          />
        </div>
      ) : (
        <>
          {sections.map((section) => (
            <section key={section.title} aria-label={section.title}>
              <h3 className={SECTION}>{section.title}</h3>
              <div className="flex flex-col divide-y divide-border-default">
                {section.rows.map(row)}
              </div>
            </section>
          ))}
          {list.hasNextPage && (
            <Button
              variant="ghost"
              className="m-2"
              loading={list.isFetchingNextPage}
              onClick={() => void list.fetchNextPage()}
            >
              {text('more')}
            </Button>
          )}
          <p className={SECTION}>{text('bellFoot')}</p>
        </>
      )}
    </section>
  );
}
