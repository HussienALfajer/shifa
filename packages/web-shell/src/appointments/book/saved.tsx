// The booking saved (slice A-04-07 part 2; `A04Book` `saved`, `savedQueue`): «حُجز الموعد» or
// «حُجز الرقم 13», the day and time (or the number and its expected time), the summary, and
// «موعد آخر للمريض نفسه» (improvement 5), «فتح الملف», «تم».
import { Button, Callout, DescriptionList } from '@shifa/ui';
import type { AppointmentCard, AppointmentSource } from '../data.ts';
import { longDay, SOURCE_WORD, useAppointmentText } from '../text.ts';
import { dayIn, etaClock, wallClock } from '../time.ts';

export function SavedView({
  card,
  minutes,
  zone,
  source,
  onAnother,
  onOpenChart,
  onDone,
}: {
  card: AppointmentCard;
  /** How long it was booked for. */
  minutes: number;
  zone: string;
  source: AppointmentSource;
  onAnother: () => void;
  onOpenChart: () => void;
  onDone: () => void;
}) {
  const text = useAppointmentText();
  const day = longDay(text, dayIn(card.start, zone));
  const q = card.queue;
  const eta = q ? etaClock(q.expectedAt, zone) : undefined;
  return (
    <div className="flex flex-col gap-4">
      <Callout
        tone="success"
        icon="check-circle"
        title={q ? text('savedQueueTitle', { number: q.number }) : text('savedTitle')}
      >
        {text('savedText')}
      </Callout>
      <div className="flex flex-col gap-1 rounded-card border border-border-default p-4">
        <span className="text-data text-text-muted">
          {q ? text('savedWhenQueue', { day }) : `${day} ·`}
        </span>
        <b className="text-heading-md tabular-nums" dir="ltr">
          {q ? String(q.number) : `${wallClock(card.start, zone)}–${wallClock(card.end, zone)}`}
        </b>
        {eta !== undefined && (
          <span className="text-caption text-text-muted">{text('savedEta', { time: eta })}</span>
        )}
      </div>
      <DescriptionList
        aria-label={text('sectionAppointment')}
        sections={[
          {
            id: 's',
            rows: [
              {
                id: 'p',
                label: text('labelPatient'),
                value: `${card.patient.displayName} · ${text('fileNumber', { number: card.patient.fileNumber })}`,
              },
              { id: 'd', label: text('labelDoctor'), value: card.doctor.name },
              {
                id: 't',
                label: text('labelType'),
                value: text('typeOption', {
                  name: card.type.name,
                  minutes,
                }),
              },
              ...(card.room ? [{ id: 'r', label: text('labelRoom'), value: card.room.name }] : []),
              { id: 'src', label: text('labelSource'), value: text(SOURCE_WORD[source]) },
            ],
          },
        ]}
      />
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="ghost" startIcon="calendar-plus" onClick={onAnother}>
          {text('anotherForPatient')}
        </Button>
        <Button variant="secondary" startIcon="file-text" onClick={onOpenChart}>
          {text('openChart')}
        </Button>
        <Button variant="primary" onClick={onDone}>
          {text('done')}
        </Button>
      </div>
    </div>
  );
}
