// Parts of the exception form (slice A-04-08 part 1; `A04Exceptions`): «الأثر على المواعيد» from
// the preview (improvement 28: the count and up to 20 bookings, time or queue number, patient,
// type) and the next official holidays as one-tap closures (improvement 29, criterion 26).
import { Button, Callout, RecordList } from '@shifa/ui';
import type { ExceptionPreview } from '../data.ts';
import { clockIn, rangeDate } from '../format.ts';
import { useSchedulingText } from '../text.ts';
import { type Holiday, upcomingHolidays } from './holidays.ts';

export function ImpactNote({
  waiting,
  impact,
  extra,
  editing,
  timeZone,
}: {
  waiting: boolean;
  impact: ExceptionPreview | undefined;
  extra: boolean;
  /** The count is of what the edit adds; those the item already touches are listed elsewhere. */
  editing: boolean;
  timeZone: string;
}) {
  const text = useSchedulingText();
  if (waiting) return <Callout tone="info">{text('impactWaiting')}</Callout>;
  if (!impact) return <Callout tone="warning">{text('impactFailed')}</Callout>;
  if (impact.affectedCount === 0) {
    return (
      <Callout
        tone="success"
        icon="check-circle"
        title={text(editing ? 'impactNoneEdit' : 'impactNone')}
      >
        {extra ? text('impactExtra') : text('impactNoneText')}
      </Callout>
    );
  }
  return (
    <>
      <Callout
        tone="warning"
        icon="warning"
        title={text('impactCount', { count: impact.affectedCount })}
      >
        {text('impactText')}
      </Callout>
      <RecordList
        aria-label={text('impactList')}
        layout="stack"
        size="sm"
        items={impact.items.map((a) => ({
          id: a.appointmentId,
          title: a.patient.displayName,
          avatarName: a.patient.displayName,
          details: [
            {
              text: `${
                a.number === null
                  ? clockIn(timeZone, Date.parse(a.start))
                  : text('queueNumber', { number: a.number })
              } · ${a.type.name}`,
            },
          ],
        }))}
      />
    </>
  );
}

export function HolidayChips({
  today,
  chosen,
  onPick,
}: {
  today: string;
  chosen: string;
  onPick: (h: Holiday) => void;
}) {
  const text = useSchedulingText();
  return (
    <div className="flex flex-col gap-2">
      <span className="text-caption text-text-muted">{text('holidaysNote')}</span>
      <div className="flex flex-wrap gap-2">
        {upcomingHolidays(today).map((h) => (
          <Button
            key={`${h.name}-${h.from}`}
            size="sm"
            variant={chosen === h.from ? 'secondary' : 'ghost'}
            onClick={() => {
              onPick(h);
            }}
          >
            {h.estimated
              ? text('holidayEstimated', {
                  name: text(h.name),
                  range: rangeDate(h.from, h.to, today),
                })
              : `${text(h.name)} ${rangeDate(h.from, h.to, today)}`}
          </Button>
        ))}
      </div>
    </div>
  );
}
