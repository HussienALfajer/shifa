// Parts of the week editor (slice A-04-08 part 1; `A04Hours`): the start for a doctor without
// hours (templates and «نسخ أسبوع طبيب آخر»; gap 23, improvement 24), the notices above the
// week (scheduled change, temporary week, saved, `shift_overlap`, the date, offline, stale, read
// only) and the question before a save that sends bookings to «مواعيد تحتاج نقلاً» (improvement 27).
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  Select,
} from '@shifa/ui';
import { useState } from 'react';
import type { ScheduleDoctor, SchedulePreview, ScheduleWeek } from '../data.ts';
import { longDate, shortDate } from '../format.ts';
import { FailureNotice, NeedsMovingLink } from '../notices.tsx';
import { useSchedulingText, WEEKDAY_WORD } from '../text.ts';
import type { SaveNotice } from './use-week-save.ts';
import type { TemplateName } from './week-draft.ts';

export function Templates({
  doctorName,
  others,
  onTemplate,
  onCopyDoctor,
  copyFailed,
}: {
  doctorName: string;
  others: readonly ScheduleDoctor[];
  onTemplate: (name: TemplateName) => void;
  onCopyDoctor: (memberId: string) => void;
  /** The other doctor's week could not be read: nothing was copied. */
  copyFailed: boolean;
}) {
  const text = useSchedulingText();
  const [picking, setPicking] = useState(false);
  const tile = 'h-auto flex-col items-start gap-1 py-3 text-start whitespace-normal';
  return (
    <>
      <Callout tone="info" icon="clock" title={text('notSetTitle', { name: doctorName })}>
        {text('notSetText')}
      </Callout>
      {copyFailed && (
        <Callout tone="warning" data-notice="copy-failed">
          {text('copyFailed')}
        </Callout>
      )}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Button
          variant="secondary"
          className={tile}
          onClick={() => {
            onTemplate('morning');
          }}
        >
          <strong>{text('tplMorning')}</strong>
          <span className="text-caption text-text-muted">
            {text('tplMorningText', { range: '09:00–13:00', step: 15 })}
          </span>
        </Button>
        <Button
          variant="secondary"
          className={tile}
          onClick={() => {
            onTemplate('eveningQueue');
          }}
        >
          <strong>{text('tplEvening')}</strong>
          <span className="text-caption text-text-muted">
            {text('tplEveningText', { range: '17:00–21:00', count: 30 })}
          </span>
        </Button>
        <Button
          variant="secondary"
          className={tile}
          disabled={others.length === 0}
          onClick={() => {
            setPicking(true);
          }}
        >
          <strong>{text('tplCopy')}</strong>
          <span className="text-caption text-text-muted">{text('tplCopyText')}</span>
        </Button>
      </div>
      {picking && (
        <Select
          label={text('tplCopyPick')}
          items={others.map((d) => ({ value: d.memberId, label: d.name }))}
          onValueChange={(v) => {
            if (v === null) return;
            setPicking(false);
            onCopyDoctor(v);
          }}
        />
      )}
    </>
  );
}

export function WeekNotices({
  notice,
  pending,
  temporary,
  today,
  readOnly,
  doctorName,
  onCancelPending,
  onReload,
  timeZone,
}: {
  notice: SaveNotice | null;
  pending: ScheduleWeek | null;
  temporary: ScheduleWeek | null;
  today: string;
  timeZone: string;
  readOnly: boolean;
  doctorName: string;
  onCancelPending: () => void;
  onReload: () => void;
}) {
  const text = useSchedulingText();
  return (
    <>
      {readOnly && (
        <Callout tone="info" icon="eye">
          {text('readOnlyWeek')}
        </Callout>
      )}
      {pending && (
        <Callout
          tone="info"
          icon="calendar"
          title={text('pendingTitle', { date: longDate(pending.effectiveFrom, today) })}
          action={
            !readOnly && (
              <Button size="sm" variant="secondary" onClick={onCancelPending}>
                {text('cancelPending')}
              </Button>
            )
          }
        >
          {text('pendingText')}
        </Callout>
      )}
      {temporary?.effectiveUntil && (
        <Callout
          tone="info"
          icon="calendar"
          title={text('temporaryTitle', {
            from: longDate(temporary.effectiveFrom, today),
            until: longDate(temporary.effectiveUntil, today),
          })}
        >
          {text('temporaryText', { until: shortDate(temporary.effectiveUntil, today) })}
        </Callout>
      )}
      {notice?.kind === 'saved' && (
        <Callout
          tone="success"
          icon="check-circle"
          data-notice="saved"
          title={text('savedTitle', { name: doctorName, date: longDate(notice.from, today) })}
          action={notice.moved > 0 && <NeedsMovingLink count={notice.moved} />}
        >
          {notice.moved > 0 ? text('savedMoved', { count: notice.moved }) : text('savedNone')}
        </Callout>
      )}
      {notice?.kind === 'cancelled' && (
        <Callout tone="success" icon="check-circle" data-notice="cancelled">
          {text('pendingCancelled')}
        </Callout>
      )}
      {notice?.kind === 'overlap' && (
        <Callout
          tone="danger"
          data-notice="overlap"
          title={text('overlapTitle', {
            day: text(WEEKDAY_WORD[notice.overlap.weekday] ?? 'daySat'),
          })}
        >
          {text('overlapText', {
            name: doctorName,
            day: text(WEEKDAY_WORD[notice.overlap.weekday] ?? 'daySat'),
            range: `${notice.overlap.otherStart}–${notice.overlap.otherEnd}`,
            branch: notice.overlap.otherBranchName,
          })}
        </Callout>
      )}
      {notice?.kind === 'effectiveDate' && (
        <Callout tone="danger" data-notice="effective-date">
          {text('effectiveDateText')}
        </Callout>
      )}
      {notice?.kind === 'failure' && (
        <FailureNotice failure={notice.failure} onReload={onReload} timeZone={timeZone} />
      )}
    </>
  );
}

export function AffectedQuestion({
  preview,
  from,
  today,
  onSave,
  onClose,
}: {
  preview: SchedulePreview;
  from: string;
  today: string;
  onSave: () => Promise<unknown>;
  onClose: () => void;
}) {
  const text = useSchedulingText();
  const dates = preview.firstDates.map((d) => shortDate(d, today)).join('، ');
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AlertDialogContent
        tone="info"
        title={text('affectedTitle', { count: preview.affectedCount })}
        description={text('affectedText', { date: longDate(from, today), dates })}
      >
        <AlertDialogCancel>{text('back')}</AlertDialogCancel>
        <AlertDialogAction variant="primary" onAction={onSave}>
          {text('affectedSave')}
        </AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}
