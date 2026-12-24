// The parts of «دوري» (slice A-05-15; drawing `A05MyQueue`): «في الغرفة» with the number large
// in the in-room colours, the name, age and visit type, since when and «فتح الملف»; the next
// patients in the server's order with their marks and expected times; the action bar («التالي:
// 13», «إعادة نداء», «أعِده للانتظار»), sticky at the phone's bottom and under «في الغرفة» on a
// tablet. Times in the branch's zone.
import { Badge, Button, Icon } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { wallClock } from '../../appointments/time.ts';
import type { QueueCard, QueueEntry } from '../data.ts';
import { EMERGENCY_WORD, useQueueText } from '../text.ts';
import { useNextLabel } from './call-next.tsx';
import { useMyQueueText } from './text.ts';

const SURFACE = 'flex flex-col rounded-surface border border-border-default bg-bg-surface';

/** «34 سنة · مراجعة». */
function useSubline() {
  const text = useMyQueueText();
  return (entry: QueueEntry) =>
    entry.patient.ageYears === null
      ? entry.type.name
      : text('patientSub', { count: entry.patient.ageYears, type: entry.type.name });
}

export function NowPanel({
  entry,
  timeZone,
  now,
  visit,
  heard,
}: {
  entry: QueueEntry | null;
  /** Whether the call was heard (A-10-04), under who was called. */
  heard?: ReactNode;
  /** «فتح الزيارة» (A-07-11), before «فتح الملف». */
  visit?: ReactNode;
  timeZone: string;
  now: number;
}) {
  const text = useMyQueueText();
  const subline = useSubline();
  if (!entry) {
    return (
      <section
        data-testid="my-queue-now"
        aria-label={text('inRoom')}
        className={`${SURFACE} gap-2 p-4`}
      >
        <span className="text-caption font-medium text-text-muted">{text('inRoom')}</span>
        <span className="text-data">{text('roomEmpty')}</span>
      </section>
    );
  }
  const since = entry.inRoomSince ?? entry.calledAt;
  const minutes = since === null ? 0 : Math.max(0, Math.floor((now - Date.parse(since)) / 60_000));
  return (
    <section
      data-testid="my-queue-now"
      aria-label={text('inRoom')}
      className={`${SURFACE} gap-3 p-4`}
    >
      <span className="text-caption font-medium text-text-muted">{text('inRoom')}</span>
      <div className="flex items-center gap-4 rounded-control bg-queue-in-room-bg px-4 py-3">
        <span
          data-slot="my-queue-number"
          className="min-w-(--shifa-size-control-lg) text-center text-heading-md leading-heading font-bold text-queue-in-room-fg tabular-nums"
        >
          {entry.ticketNumber ?? '—'}
        </span>
        <span className="flex min-w-0 flex-col gap-1">
          <strong className="truncate text-body">{entry.patient.displayName}</strong>
          <span className="text-data text-text-muted">{subline(entry)}</span>
        </span>
      </div>
      {heard}
      <div className="flex flex-wrap items-center gap-3">
        {visit}
        <Link
          data-testid="my-queue-chart"
          to="/patients/$id"
          params={{ id: entry.patient.id }}
          className={buttonLinkClass('secondary')}
        >
          <Icon name="file-text" />
          {text('openChart')}
        </Link>
        {since !== null && (
          <span className="text-caption text-text-muted">
            {text('since', { time: wallClock(since, timeZone), minutes })}
          </span>
        )}
      </div>
    </section>
  );
}

function marksOf(
  entry: QueueEntry,
  words: ReturnType<typeof useQueueText>,
  text: ReturnType<typeof useMyQueueText>,
) {
  const marks: { label: string; tone: 'danger' | 'neutral' | 'warning' }[] = [];
  for (const mark of entry.marks) {
    if (mark === 'emergency') {
      const reason = entry.emergencyReason;
      marks.push({
        label: reason
          ? text('markEmergencyFor', { reason: words(EMERGENCY_WORD[reason]) })
          : text('markEmergency'),
        tone: 'danger',
      });
    } else if (mark === 'walk_in') marks.push({ label: text('markWalkIn'), tone: 'neutral' });
    else if (mark === 'late_arrival') marks.push({ label: text('markLate'), tone: 'warning' });
    else if (mark === 'over_capacity') marks.push({ label: text('markOver'), tone: 'warning' });
    else if (mark === 'passed_number')
      marks.push({ label: words('passedNumber'), tone: 'neutral' });
    else marks.push({ label: words('manualOrder'), tone: 'neutral' });
  }
  return marks;
}

export function NextList({ card, timeZone }: { card: QueueCard; timeZone: string }) {
  const text = useMyQueueText();
  const words = useQueueText();
  const subline = useSubline();
  const waiting = card.waiting;
  const first = card.notArrived[0];
  return (
    <section
      data-testid="my-queue-next"
      aria-label={text('nextLabel')}
      className={`${SURFACE} min-w-0 overflow-hidden`}
    >
      <div className="flex items-center gap-2 border-b border-border-default px-4 py-2 text-caption font-medium text-text-muted">
        <span className="flex-1">
          {waiting.length === 0 ? text('nextNone') : text('nextTitle', { count: waiting.length })}
        </span>
        {waiting.length > 0 && <span>{text('expected')}</span>}
      </div>
      {waiting.length === 0 ? (
        <p className="m-0 px-4 py-4 text-data text-text-muted">
          {text('emptyBody')}{' '}
          {first?.slotStart
            ? text('emptyNotArrived', {
                count: card.notArrivedCount,
                time: wallClock(first.slotStart, timeZone),
              })
            : null}
        </p>
      ) : (
        <ol className="m-0 flex list-none flex-col p-0" aria-label={words('statusWaiting')}>
          {waiting.map((entry, index) => (
            <li
              key={entry.appointmentId}
              className={`flex items-center gap-3 border-b border-border-default px-4 py-3 last:border-b-0 ${index === 0 ? 'bg-selection-subtle' : ''}`}
            >
              <span className="min-w-(--shifa-size-control-md) text-center text-body font-bold tabular-nums">
                {entry.ticketNumber ?? '—'}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <strong className="truncate text-data">{entry.patient.displayName}</strong>
                <span className="flex flex-wrap items-center gap-2 text-caption text-text-muted">
                  <span>{subline(entry)}</span>
                  {marksOf(entry, words, text).map((mark) => (
                    <Badge key={mark.label} tone={mark.tone}>
                      {mark.label}
                    </Badge>
                  ))}
                </span>
              </span>
              <b className="text-data tabular-nums">
                {entry.expectedAt ? `~${wallClock(entry.expectedAt, timeZone)}` : '—'}
              </b>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function ActionBar({
  card,
  busy,
  offline,
  onNext,
  onRecall,
  onBack,
}: {
  card: QueueCard;
  busy: boolean;
  offline: boolean;
  onNext: () => void;
  onRecall: () => void;
  onBack: () => void;
}) {
  const text = useMyQueueText();
  const labelOf = useNextLabel();
  const nobody = card.inRoom === null && card.waiting.length === 0;
  const off = offline || card.inRoom === null;
  return (
    <div
      data-testid="my-queue-bar"
      className="sticky bottom-0 z-1 -mx-4 flex flex-col gap-2 border-t border-border-default bg-bg-surface px-4 py-3 md:static md:mx-0 md:rounded-surface md:border"
    >
      <Button
        variant="primary"
        size="lg"
        endIcon="arrow-forward"
        loading={busy}
        disabled={offline || nobody}
        onClick={onNext}
      >
        {labelOf(card)}
      </Button>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" startIcon="bell" disabled={off} onClick={onRecall}>
          {text('recall')}
        </Button>
        <Button variant="secondary" startIcon="arrow-back" disabled={off} onClick={onBack}>
          {text('back')}
        </Button>
      </div>
    </div>
  );
}
