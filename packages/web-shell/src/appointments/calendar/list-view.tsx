// «قائمة»: the branch's day as a list (slice A-04-07 part 4; improvement 6; reception's default):
// the slot bookings by time, then each queue shift with its numbers in order and their expected
// times; a summary line (bookings, doctors, confirmed, «إضافي», each queue's fill). A row opens the
// detail. A-05 adds arrival here.
import type { Schemas } from '@shifa/api-client-ts';
import type { BookingHue, RecordListItem } from '@shifa/ui';
import { cn, RecordList } from '@shifa/ui';
import type { CalendarCard } from '../data.ts';
import { hueOf, statusLook } from '../status.ts';
import { joined, SOURCE_WORD, useAppointmentText } from '../text.ts';
import { wallClock } from '../time.ts';

export function ListView({
  day,
  onOpen,
}: {
  day: Schemas['CalendarDay'];
  onOpen: (id: string) => void;
}) {
  const text = useAppointmentText();
  const zone = day.timeZone;
  const cards = day.doctors
    .flatMap((d) => d.appointments)
    .sort((a, b) => a.start.localeCompare(b.start));
  const item = (c: CalendarCard): RecordListItem => {
    const look = statusLook(c.status);
    return {
      id: c.id,
      title: c.patient.displayName,
      avatarName: c.patient.displayName,
      href: `#${c.id}`,
      details: [
        { badge: text(look.word), tone: look.tone },
        ...(c.overbooked ? [{ badge: text('extraMark'), tone: 'warning' as const }] : []),
        { text: text('fileNumber', { number: c.patient.fileNumber }) },
        { text: text(SOURCE_WORD[c.source]) },
      ],
      cells: [
        { text: wallClock(c.start, zone), kind: 'number' },
        { text: c.doctor.name },
        { text: c.type.name },
      ],
    };
  };
  const columns = [
    { header: text('colTime'), weight: 0.9 },
    { header: text('colDoctor'), weight: 1 },
    { header: text('colType'), weight: 1 },
  ];
  const confirmed = cards.filter((c) => c.status === 'confirmed').length;
  const extra = cards.filter((c) => c.overbooked).length;
  const queues = day.doctors.flatMap((d) => d.queues.map((q) => ({ q, doctor: d })));
  const total = cards.length + queues.reduce((n, { q }) => n + q.numbers.length, 0);
  const open = (id: string, event: { preventDefault: () => void }) => {
    event.preventDefault();
    onOpen(id);
  };
  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 flex flex-wrap gap-x-4 gap-y-1 text-data text-text-muted">
        <span>{text('listCount', { count: total })}</span>
        <span>{text('listDoctors', { count: day.doctors.length })}</span>
        {queues.map(({ q, doctor }) => (
          <span key={`${doctor.memberId}-${q.start}`}>
            {text('listQueue', { start: q.start, taken: q.taken, capacity: q.capacity })}
          </span>
        ))}
        <span>{text('listConfirmed', { count: confirmed })}</span>
        <span>{text('listExtra', { count: extra })}</span>
      </p>
      {cards.length > 0 && (
        <RecordList
          aria-label={text('slotGroup')}
          layout="table"
          titleHeader={text('colPatient')}
          columns={columns}
          items={cards.map(item)}
          onOpen={open}
        />
      )}
      {queues.map(({ q, doctor }) => {
        const label = text('queueGroup', { start: q.start, end: q.end, doctor: doctor.name });
        return (
          <RecordList
            key={`${doctor.memberId}-${q.start}`}
            aria-label={label}
            layout="table"
            titleHeader={text('colPatient')}
            columns={columns}
            footer={label}
            items={q.numbers.map((n) => ({
              id: n.appointmentId,
              title: n.patientName,
              avatarName: n.patientName,
              href: `#${n.appointmentId}`,
              details: n.overbooked ? [{ badge: text('extraMark'), tone: 'warning' as const }] : [],
              cells: [
                {
                  text: text('queueTime', {
                    number: n.number,
                    time: wallClock(n.expectedAt, zone),
                  }),
                },
                { text: doctor.name },
                { text: text('queueLabel') },
              ],
            }))}
            onOpen={open}
          />
        );
      })}
    </div>
  );
}

const DOT: Record<BookingHue, string> = {
  teal: 'bg-booking-teal-fg',
  blue: 'bg-booking-blue-fg',
  indigo: 'bg-booking-indigo-fg',
  plum: 'bg-booking-plum-fg',
  rose: 'bg-booking-rose-fg',
  amber: 'bg-booking-amber-fg',
  olive: 'bg-booking-olive-fg',
  slate: 'bg-booking-slate-fg',
};

/** The day's types in their colours, the queue, the hatch and «إضافي» (improvement 4). */
export function Legend({ cards }: { cards: readonly CalendarCard[] }) {
  const text = useAppointmentText();
  const types = new Map<string, CalendarCard['type']>();
  for (const c of cards) types.set(c.type.id, c.type);
  const dot = 'inline-block size-2 rounded-full';
  return (
    <ul
      aria-label={text('legendLabel')}
      className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-caption text-text-muted"
    >
      {[...types.values()].map((t) => (
        <li key={t.id} className="inline-flex items-center gap-1">
          <span aria-hidden="true" className={cn(dot, DOT[hueOf(t.colour)])} />
          {joined(t.name, text('minutes', { minutes: t.durationMinutes }))}
        </li>
      ))}
      <li className="inline-flex items-center gap-1">
        <span aria-hidden="true" className={cn(dot, 'bg-text-muted')} />
        {text('queueLabel')}
      </li>
      <li>{text('legendHatch')}</li>
      <li>{text('legendExtra')}</li>
    </ul>
  );
}
