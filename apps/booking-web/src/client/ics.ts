// «أضف إلى التقويم» (slice A-11a-05, spec A-11a criterion 27): a calendar file built on the phone (RFC 5545):
// the doctor, the time and the place. It names no patient and no kind of visit.
export interface CalendarEvent {
  id: string;
  startsAt: string;
  minutes: number;
  title: string;
  place: string;
  /** When the file is made. */
  at: Date;
}

const stamp = (at: Date): string => at.toISOString().replace(/[-:]|\.\d{3}/g, '');
const escaped = (value: string): string =>
  value
    .replace(/[\u2066-\u2069]/g, '')
    .replace(/[\\;,]/g, (c) => `\\${c}`)
    .replace(/\r?\n/g, '\\n');

const bytes = new TextEncoder();
/** A line is at most 75 bytes; what is over goes on in the next, after a space. */
function folded(line: string): string {
  const out: string[] = [];
  let part = '';
  let room = 75;
  for (const char of line) {
    const size = bytes.encode(char).length;
    if (size > room) {
      out.push(part);
      part = ' ';
      room = 74;
    }
    part += char;
    room -= size;
  }
  return [...out, part].join('\r\n');
}

export function calendarFile({ id, startsAt, minutes, title, place, at }: CalendarEvent): string {
  const start = new Date(startsAt);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Shifa//Booking//AR',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${id}@shifa`,
    `DTSTAMP:${stamp(at)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(new Date(start.getTime() + minutes * 60_000))}`,
    `SUMMARY:${escaped(title)}`,
    `LOCATION:${escaped(place)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-PT2H',
    `DESCRIPTION:${escaped(title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(folded).join('\r\n')}\r\n`;
}
