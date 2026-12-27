// «بانتظار الموافقة» of «كشوف الأطباء» (slice A-13-03; drawing `A13Statements`, approved 2026-12-26; spec
// A-13 criterion 24): every statement of a month that ended and nobody approved, the oldest first. Each
// opens its own page, where it is approved.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import {
  Button,
  Callout,
  Card,
  SegmentedControl,
  SkeletonGroup,
  SkeletonText,
  WaitingNote,
} from '@shifa/ui';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useText } from '../../text.ts';
import { monthText, timeIn } from '../format.ts';
import { Offline } from '../frame.tsx';
import { type StatementHead, useWaitingStatements } from './data.ts';
import { StateBadge } from './parts.tsx';
import { stateLook, useStatementsText } from './words.ts';

export type StatementsView = 'waiting' | 'month';

export function useStatementsView(): [StatementsView, (view: StatementsView) => void] {
  const search: Record<string, unknown> = useSearch({ strict: false });
  const navigate = useNavigate();
  return [
    search['view'] === 'waiting' ? 'waiting' : 'month',
    (view) => {
      void navigate({
        to: '.',
        search: view === 'waiting' ? { view } : {},
        replace: true,
      });
    },
  ];
}

export function StatementsViews({
  tenantId,
  view,
  onView,
}: {
  tenantId: string;
  view: StatementsView;
  onView: (view: StatementsView) => void;
}) {
  const text = useStatementsText();
  const count = useWaitingStatements(tenantId).data?.length ?? 0;
  const waiting = text('viewWaiting');
  return (
    <SegmentedControl
      aria-label={text('view')}
      className="self-start"
      value={view}
      items={[
        { value: 'waiting', label: count > 0 ? `${waiting} ${String(count)}` : waiting },
        { value: 'month', label: text('viewMonth') },
      ]}
      onValueChange={(value) => {
        onView(value === 'waiting' ? 'waiting' : 'month');
      }}
    />
  );
}

function Row({ head }: { head: StatementHead }) {
  const text = useStatementsText();
  const { name, month, memberId } = head;
  const shown = monthText(month);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border-default px-4 py-3 first:border-t-0">
      <div className="flex min-w-(--shifa-width-60) flex-1 flex-col">
        <b className="text-body leading-body font-semibold wrap-anywhere">{name}</b>
        <span className="text-caption leading-body text-text-muted tabular-nums">{shown}</span>
      </div>
      <StateBadge look={stateLook(head)} />
      <Link
        to="/reports/statements/$memberId/$month"
        params={{ memberId, month }}
        aria-label={text('openOneOf', { name, month: shown })}
        className={buttonLinkClass('secondary')}
      >
        {text('openOne')}
      </Link>
    </li>
  );
}

export function WaitingStatements({ tenantId }: { tenantId: string }) {
  const text = useStatementsText();
  const common = useText();
  const online = useOnline();
  const read = useWaitingStatements(tenantId);
  // Offline the read waits for a connection and never fails by itself.
  if (read.isError || (read.data === undefined && !online))
    return (
      <Callout
        tone="danger"
        title={text('waitingFailed')}
        action={
          <Button size="sm" variant="secondary" onClick={() => void read.refetch()}>
            {common('retry')}
          </Button>
        }
      >
        {text('waitingFailedText')}
      </Callout>
    );
  if (read.data === undefined)
    return (
      <Card className="p-4">
        <SkeletonGroup label={text('loading')}>
          <SkeletonText lines={5} />
        </SkeletonGroup>
      </Card>
    );
  const time = timeIn(new Date(read.dataUpdatedAt).toISOString(), DEFAULT_TIME_ZONE);
  return (
    <>
      {!online && <Offline>{text('offline', { time })}</Offline>}
      {read.data.length === 0 ? (
        <WaitingNote icon="check-circle">{text('waitingNone')}</WaitingNote>
      ) : (
        <Card className="overflow-hidden">
          <ul aria-label={text('viewWaiting')} className="m-0 list-none p-0">
            {read.data.map((head) => (
              <Row key={`${head.memberId} ${head.month}`} head={head} />
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
