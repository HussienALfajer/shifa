// What «رسائل بانتظار الإرسال» and «متابعات لم تُحجز» share (slice A-09-06): the frame with its two
// tabs, who may open it, a list's box with its day heads, and the clock their words run on.
import { Callout, Card } from '@shifa/ui';
import { type ReactNode, useEffect, useState } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useActiveClinic, useSignedIn } from '../account/data.ts';
import { useOnline } from '../appointments/book/use-booking.ts';
import { useWorkingBranch } from '../appointments/branch.ts';
import { clockTime } from '../auth/lock.ts';
import { ChipNav } from '../chip-nav.tsx';
import { PageDenied } from '../clinical/printing/page-parts.tsx';
import { isSupport } from '../guard.ts';
import { sendsMessages } from './reception-data.ts';
import { useMessagingText } from './text.ts';

export interface Reception {
  tenantId: string;
  branchId: string | null;
  branchName: string | null;
  readOnly: boolean;
  /** `messages.send`, or a support session that may look. */
  open: boolean;
}

export function useReception(): Reception {
  const session = useSignedIn();
  const branchId = useWorkingBranch();
  const clinic = useActiveClinic(session);
  const support = isSupport(session);
  return {
    tenantId: session?.tenantId ?? '',
    branchId,
    branchName: clinic?.branches.find((b) => b.id === branchId)?.name ?? null,
    readOnly: support,
    open: sendsMessages(session) || support,
  };
}

const TICK_MS = 30_000;

/** Now, moving on every half minute: «بعد 18 د» never stands still. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now;
}

export function ReceptionFrame({
  tab,
  title,
  description,
  actions,
  offline,
  readAt,
  children,
}: {
  tab: 'tasks' | 'follow-ups';
  title: string;
  description: string;
  actions?: ReactNode;
  /** What the page still does without a connection; `readAt` is when the list came. */
  offline: (time: string) => string;
  readAt: number;
  children: ReactNode;
}) {
  const text = useMessagingText();
  const { open, readOnly } = useReception();
  const online = useOnline();
  return (
    <AppFrame current="messages" title={title} description={description} actions={actions}>
      {open ? (
        <>
          <ChipNav
            label={text('tabsLabel')}
            pages={[
              { to: '/messages', label: text('tasksTab'), current: tab === 'tasks' },
              { to: '/messages/follow-ups', label: text('followTab'), current: tab !== 'tasks' },
            ]}
          />
          {readOnly && (
            <Callout tone="info" title={text('supportTitle')}>
              {text('receptionSupportText')}
            </Callout>
          )}
          {!online && (
            <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
              {readAt === 0 ? text('tasksOfflineEmpty') : offline(clockTime(readAt))}
            </Callout>
          )}
          {children}
        </>
      ) : (
        <PageDenied title={text('receptionDeniedTitle')} text={text('receptionDeniedText')} />
      )}
    </AppFrame>
  );
}

/** One box of rows under heads: a day with its count, or a group. */
export function RowsBox({
  sections,
}: {
  sections: readonly { key: string; title: string; count?: number; rows: ReactNode }[];
}) {
  return (
    <Card className="gap-0 overflow-hidden p-0">
      {sections.map((section) => (
        <section
          key={section.key}
          aria-label={section.title}
          className="border-border-default not-first:border-t"
        >
          <div className="flex items-center gap-3 border-b border-border-default bg-bg-surface-raised px-4 py-2 text-caption leading-body text-text-muted">
            <h2 className="m-0 flex-1 text-caption leading-body font-medium">{section.title}</h2>
            {section.count !== undefined && (
              <span className="tabular-nums">{String(section.count)}</span>
            )}
          </div>
          <div className="flex flex-col divide-y divide-border-default">{section.rows}</div>
        </section>
      ))}
    </Card>
  );
}

export const Foot = ({ children }: { children: string }) => (
  <p className="m-0 text-caption leading-body text-text-muted">{children}</p>
);
