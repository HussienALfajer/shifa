// «قائمة»: the branch's day as a list (slice A-04-07 part 4; improvement 6; reception's default):
// the slot bookings by time, then each queue shift with its numbers in order and their expected
// times; a summary line (bookings, doctors, confirmed, «إضافي», each queue's fill). A row opens the
// detail. A-05-14 (`A05Arrival`): the arrival column (arrived at and expected, «لم يحضر بعد»), the
// status with the ticket number, «حضر» on today's rows for `queue.manage`, the ticket's reprint;
// a row with controls opens its detail from «تفاصيل موعد …» (a row with controls is no link).
import type { Schemas } from '@shifa/api-client-ts';
import type { BookingHue, RecordListDetail, RecordListItem, RecordListTool } from '@shifa/ui';
import { cn, RecordList } from '@shifa/ui';
import { REPLY_MARK } from '../../messaging/replies/reply-box.tsx';
import { useMessagingText } from '../../messaging/text.ts';
import type { Arrival } from '../../queue/use-arrival.tsx';
import type { CalendarCard } from '../data.ts';
import { hueOf, statusLook } from '../status.ts';
import {
  type AppointmentText,
  isOnline,
  joined,
  SOURCE_WORD,
  useAppointmentText,
} from '../text.ts';
import { wallClock } from '../time.ts';

type Status = CalendarCard['status'];
type OnlineHold = Schemas['OnlineHold'];
const ARRIVED: ReadonlySet<Status> = new Set(['waiting', 'in_room', 'done']);
const NOT_ARRIVED: ReadonlySet<Status> = new Set(['booked', 'confirmed']);

/** The arrival cell: when they came (and the expected time while waiting), or not yet. */
function arrivalCell(
  text: AppointmentText,
  status: Status,
  arrivedAt: string | null,
  expectedAt: string | null,
  zone: string,
): string {
  if (status === 'no_show') return text('statusNoShow');
  if (NOT_ARRIVED.has(status)) return text('listNotArrived');
  if (!ARRIVED.has(status) || arrivedAt === null) return '—';
  const time = wallClock(arrivedAt, zone);
  return status === 'waiting' && expectedAt !== null
    ? text('listArrived', { time, eta: wallClock(expectedAt, zone) })
    : text('listArrivedNoEta', { time });
}

/** Booked online, waiting for the clinic, its chart like another one (A-11a-05). */
function onlineMarks(
  text: AppointmentText,
  c: Pick<CalendarCard, 'source' | 'similar' | 'approval'>,
): RecordListDetail[] {
  return [
    ...(isOnline(c.source)
      ? [{ badge: text(SOURCE_WORD[c.source]), tone: 'outline' as const }]
      : []),
    // A mark, not a word after the type, where the narrow column cut it.
    ...(c.approval === null ? [] : [{ badge: text('awaitsMark'), tone: 'info' as const }]),
    ...(c.similar === true ? [{ badge: text('similarMark'), tone: 'warning' as const }] : []),
  ];
}

/** The status badge, with the ticket number once arrived («في الانتظار · 14»). */
function statusWord(text: AppointmentText, status: Status, number: number | null): string {
  const word = text(statusLook(status).word);
  return ARRIVED.has(status) && number !== null ? joined(word, String(number)) : word;
}

export function ListView({
  day,
  onOpen,
  arrival,
  onBookHeld,
}: {
  day: Schemas['CalendarDay'];
  onOpen: (id: string) => void;
  /** `queue.manage`: «حضر» and the reprint; null without it. */
  arrival: Arrival | null;
  /** Books a time held online for a patient of the clinic; null without the right to. */
  onBookHeld: ((held: OnlineHold) => void) | null;
}) {
  const text = useAppointmentText();
  const messaging = useMessagingText();
  const zone = day.timeZone;
  const cards = day.doctors
    .flatMap((d) => d.appointments)
    .sort((a, b) => a.start.localeCompare(b.start));

  /** «حضر», the reprint and the way to the detail of a row, by its status today. */
  const controls = (
    id: string,
    name: string,
    status: Status,
    approval: CalendarCard['approval'],
  ) => {
    const action =
      // Nobody answered the request yet: its patient cannot be received.
      arrival && day.today && NOT_ARRIVED.has(status) && approval === null
        ? {
            label: text('arrive'),
            variant: 'secondary' as const,
            onClick: () => {
              arrival.arrive(id, name);
            },
          }
        : undefined;
    const tools: RecordListTool[] =
      arrival && status === 'waiting'
        ? [
            {
              icon: 'printer',
              label: text('reprintFor', { name }),
              onClick: () => {
                arrival.reprint(id);
              },
            },
          ]
        : [];
    if (!action && tools.length === 0) return { href: `#${id}` };
    tools.push({
      icon: 'file-text',
      label: text('detailsFor', { name }),
      onClick: () => {
        onOpen(id);
      },
    });
    return { ...(action ? { action } : {}), tools };
  };

  const item = (c: CalendarCard): RecordListItem => {
    const look = statusLook(c.status);
    const name = c.patient.displayName;
    return {
      id: c.id,
      title: name,
      avatarName: name,
      ...controls(c.id, name, c.status, c.approval),
      details: [
        {
          badge:
            c.status === 'confirmed' && c.confirmedVia === 'patient'
              ? messaging('markConfirmedWhatsapp')
              : statusWord(text, c.status, c.queue?.number ?? null),
          tone: look.tone,
        },
        ...(c.reply === null
          ? []
          : [{ badge: messaging(REPLY_MARK[c.reply].word), tone: REPLY_MARK[c.reply].tone }]),
        ...(c.overbooked ? [{ badge: text('extraMark'), tone: 'warning' as const }] : []),
        { text: text('fileNumber', { number: c.patient.fileNumber }) },
        ...(isOnline(c.source) ? [] : [{ text: text(SOURCE_WORD[c.source]) }]),
        ...onlineMarks(text, c),
      ],
      cells: [
        { text: wallClock(c.start, zone), kind: 'number' },
        { text: c.doctor.name },
        { text: c.type.name },
        {
          text: arrivalCell(
            text,
            c.status,
            c.queue?.arrivedAt ?? null,
            c.queue?.expectedAt ?? null,
            zone,
          ),
        },
      ],
    };
  };
  const doctorName = new Map(day.doctors.map((d) => [d.memberId, d.name]));
  const held = (h: OnlineHold): RecordListItem => {
    const doctor = doctorName.get(h.doctorId) ?? '';
    const time = wallClock(h.startsAt, zone);
    return {
      id: `held-${h.doctorId}-${h.startsAt}`,
      title: text('heldTitle'),
      icon: 'clock',
      dim: true,
      ...(onBookHeld === null
        ? {}
        : {
            action: {
              label: text('heldBook'),
              variant: 'ghost' as const,
              onClick: () => {
                onBookHeld(h);
              },
            },
          }),
      cells: [
        { text: time, kind: 'number' },
        { text: doctor },
        { text: h.endsAt === null ? text('queueLabel') : '—' },
        { text: text('heldUntil', { time: wallClock(h.until, zone) }) },
      ],
    };
  };
  const rows = [
    ...cards.map((c) => ({ at: c.start, row: item(c) })),
    ...day.holds.map((h) => ({ at: h.startsAt, row: held(h) })),
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const columns = [
    { header: text('colTime'), weight: 0.9 },
    { header: text('colDoctor'), weight: 1 },
    { header: text('colType'), weight: 1 },
    { header: text('colArrival'), weight: 1.1 },
  ];
  const extra = cards.filter((c) => c.overbooked).length;
  const queues = day.doctors.flatMap((d) => d.queues.map((q) => ({ q, doctor: d })));
  // Both kinds of booking: by time and by a queue's number.
  const confirmed = [...cards, ...queues.flatMap(({ q }) => q.numbers)].filter(
    (c) => c.status === 'confirmed',
  ).length;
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
      {rows.length > 0 && (
        <RecordList
          aria-label={text('slotGroup')}
          layout="table"
          titleHeader={text('colPatient')}
          columns={columns}
          items={rows.map((r) => r.row)}
          onOpen={open}
        />
      )}
      {day.holds.length > 0 && onBookHeld !== null && (
        <p className="m-0 text-caption leading-body text-text-muted">{text('heldNote')}</p>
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
              ...controls(n.appointmentId, n.patientName, n.status, n.approval),
              details: [
                { badge: statusWord(text, n.status, n.number), tone: statusLook(n.status).tone },
                ...(n.overbooked ? [{ badge: text('extraMark'), tone: 'warning' as const }] : []),
                ...(n.source === 'walk_in' ? [{ text: text(SOURCE_WORD[n.source]) }] : []),
                ...onlineMarks(text, n),
              ],
              cells: [
                {
                  text: text('queueTime', {
                    number: n.number,
                    time: wallClock(n.expectedAt, zone),
                  }),
                },
                { text: doctor.name },
                { text: text('queueLabel') },
                { text: arrivalCell(text, n.status, n.arrivedAt, n.expectedAt, zone) },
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
