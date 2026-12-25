// «متابعات لم تُحجز» (slice A-09-06), as the owner approved `A09FollowUps` on 2026-12-24: the
// follow-ups a doctor asked for and nobody booked, from three days before their day to fourteen
// after it. A reminder goes only to whom a member picked; what the server queued is said as queued,
// not as sent. A booking made here is the visit's own follow-up.
import { FOLLOW_UP_RULES } from '@shifa/contracts';
import { Button, Callout, Checkbox, EmptyState } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { BookAppointment } from '../../appointments/book/book-appointment.tsx';
import { DEFAULT_ZONE, useOnline } from '../../appointments/book/use-booking.ts';
import { PageFailed, PageLoading } from '../../clinical/printing/page-parts.tsx';
import { holds } from '../../patients/data.ts';
import { useShell } from '../../providers.tsx';
import { messagingKey, useCommand } from '../data.ts';
import { RefusalCallout } from '../parts.tsx';
import {
  type FollowUp,
  type FollowUpsReminded,
  followUpsKey,
  useFollowUps,
} from '../reception-data.ts';
import { Foot, ReceptionFrame, RowsBox, useNow, useReception } from '../reception-frame.tsx';
import { useMessagingText } from '../text.ts';
import { FollowRow, mayRemind } from './follow-row.tsx';

function Reminded({ answer }: { answer: FollowUpsReminded }) {
  const text = useMessagingText();
  const { queued, manual, skipped } = answer;
  const lines = [
    ...(manual > 0 ? [text('followManual', { count: manual })] : []),
    ...(skipped.length > 0 ? [text('followSkipped', { count: skipped.length })] : []),
  ];
  return (
    <Callout
      data-testid="follow-ups-reminded"
      tone={queued + manual > 0 ? 'success' : 'info'}
      title={queued > 0 ? text('followQueued', { count: queued }) : undefined}
      action={manual > 0 ? <Link to="/messages">{text('openList')}</Link> : undefined}
    >
      {lines.length > 0 ? lines.join(' ') : queued > 0 ? '' : text('followNothing')}
    </Callout>
  );
}

export function FollowUpsPage() {
  const text = useMessagingText();
  const session = useSignedIn();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const online = useOnline();
  const { tenantId, branchId, open, readOnly } = useReception();
  const list = useFollowUps(tenantId, branchId, open);
  const [picks, setPicks] = useState<ReadonlySet<string>>(new Set());
  const [answer, setAnswer] = useState<FollowUpsReminded | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [booking, setBooking] = useState<FollowUp | null>(null);
  const { busy, send } = useCommand();
  const now = useNow();
  const zone = DEFAULT_ZONE;
  const books = holds(session, 'appointments.manage') && !readOnly;
  const first = list.data?.pages[0];
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const eventOn = first?.eventOn !== false;
  const pickable = online && eventOn && !readOnly;
  const free = items.filter(mayRemind);
  const picked = free.filter((item) => picks.has(item.visitId)).map((item) => item.visitId);
  const most = Math.min(free.length, FOLLOW_UP_RULES.remindMax);

  const reread = () => queryClient.invalidateQueries({ queryKey: messagingKey(tenantId) });

  async function remind() {
    const outcome = await send(
      (commandId) =>
        shell.api.POST('/messaging/follow-ups/remind', { body: { commandId, visitIds: picked } }),
      picked.join(' '),
    );
    if (outcome.kind === 'refused') {
      if (outcome.code !== 'busy') setRefused(outcome.code);
      return;
    }
    setRefused(null);
    setAnswer(outcome.data);
    setPicks(new Set());
    await reread();
  }

  const row = (item: FollowUp) => (
    <FollowRow
      key={item.visitId}
      item={item}
      zone={zone}
      now={now}
      picked={picks.has(item.visitId) && mayRemind(item)}
      pickable={pickable && (picks.has(item.visitId) || picked.length < FOLLOW_UP_RULES.remindMax)}
      onPick={(on) => {
        setPicks((ids) =>
          on
            ? new Set([...ids, item.visitId])
            : new Set([...ids].filter((id) => id !== item.visitId)),
        );
      }}
      onBook={
        books && item.patient.name !== null && item.fileNumber !== null
          ? online
            ? () => {
                setBooking(item);
              }
            : null
          : undefined
      }
    />
  );
  const past = items.filter((i) => i.overdueDays > 0);
  const next = items.filter((i) => i.overdueDays <= 0);

  let body = <PageLoading />;
  if (first === undefined) {
    if (list.isError) {
      body = <PageFailed title={text('followFailedTitle')} retry={() => void list.refetch()} />;
    }
  } else if (items.length === 0) {
    body = (
      <EmptyState
        art="jasmine"
        headingLevel={2}
        title={text('followEmptyTitle')}
        description={text('followEmptyText')}
      />
    );
  } else {
    body = (
      <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Checkbox
            checked={
              picked.length > 0 && picked.length >= most
                ? true
                : picked.length > 0
                  ? 'indeterminate'
                  : false
            }
            disabled={!pickable || most === 0}
            description={
              free.length > FOLLOW_UP_RULES.remindMax
                ? text('followMost', { count: FOLLOW_UP_RULES.remindMax })
                : undefined
            }
            onCheckedChange={(on) => {
              setPicks(new Set(on ? free.slice(0, most).map((i) => i.visitId) : []));
            }}
          >
            {text('followAll')}
          </Checkbox>
          <Button
            variant="primary"
            startIcon="share"
            loading={busy}
            disabled={!pickable || picked.length === 0}
            onClick={() => void remind()}
          >
            {picked.length === 0
              ? text('followSend')
              : text('followSendTo', { count: picked.length })}
          </Button>
        </div>
        <RowsBox
          sections={[
            { key: 'past', title: text('followOverdue'), rows: past.map(row) },
            { key: 'next', title: text('followNext'), rows: next.map(row) },
          ].filter((s) => s.rows.length > 0)}
        />
      </>
    );
  }

  return (
    <ReceptionFrame
      tab="follow-ups"
      title={text('followTitle')}
      description={text('followText')}
      offline={(time) => text('followOffline', { time })}
      readAt={list.dataUpdatedAt}
    >
      {answer && <Reminded answer={answer} />}
      <RefusalCallout code={refused} />
      {!eventOn && (
        <Callout tone="warning" title={text('followOffTitle')}>
          {text('followOffText')}
        </Callout>
      )}
      {body}
      {list.hasNextPage && (
        <Button
          className="self-start"
          loading={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {text('more')}
        </Button>
      )}
      <Foot>{text('followFoot')}</Foot>
      {booking && branchId !== null && (
        <BookAppointment
          branchId={branchId}
          patient={{
            id: booking.patient.id,
            displayName: booking.patient.name ?? '',
            fileNumber: booking.fileNumber ?? 0,
          }}
          defaults={{
            doctorId: booking.doctorId,
            // A day already past has no free time.
            ...(booking.overdueDays > 0 ? {} : { date: booking.date }),
          }}
          followUpOfVisitId={booking.visitId}
          onBooked={() => void queryClient.invalidateQueries({ queryKey: followUpsKey(tenantId) })}
          onClose={() => {
            setBooking(null);
          }}
        />
      )}
    </ReceptionFrame>
  );
}
