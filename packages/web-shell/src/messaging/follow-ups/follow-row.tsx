// One follow-up nobody booked (slice A-09-06; `A09FollowUps`): its day, the patient and the doctor,
// what became of its reminder, and booking or calling from the row. Never why the doctor asked.
import { FOLLOW_UP_RULES } from '@shifa/contracts';
import { Badge, type BadgeTone, Button, Checkbox, type IconName } from '@shifa/ui';
import { useId } from 'react';
import { telUrl } from '../../appointments/links.ts';
import { addDays, dayIn, dayMonth } from '../../appointments/time.ts';
import type { FollowUp } from '../reception-data.ts';
import { dayLeft } from '../tasks/words.ts';
import { type MessagingText, momentOf, useMessagingText } from '../text.ts';

/** A reminder may be asked for: none stands, and the patient did not stop the messages. */
export const mayRemind = (item: FollowUp) => item.remindable && item.optIn !== 'stopped';

function noteOf(
  text: MessagingText,
  item: FollowUp,
  zone: string,
  now: number,
): { text: string; tone: BadgeTone; icon: IconName } | null {
  const { lastReminder: last, optIn } = item;
  if (last !== null && !item.remindable) {
    if (last.state === 'waiting') {
      return optIn === 'on'
        ? { text: text('followWaiting'), tone: 'success', icon: 'clock' }
        : { text: text('followByHand'), tone: 'neutral', icon: 'clock' };
    }
    const until = addDays(dayIn(last.at, zone), FOLLOW_UP_RULES.againAfterDays);
    const when = momentOf(text, last.at, now);
    return {
      text: text('followReminded', { when, until: dayMonth(until) }),
      tone: 'info',
      icon: 'info',
    };
  }
  if (optIn === 'stopped') return { text: text('followStopped'), tone: 'warning', icon: 'warning' };
  return optIn === 'never' ? { text: text('followNever'), tone: 'neutral', icon: 'minus' } : null;
}

export function FollowRow({
  item,
  zone,
  now,
  picked,
  onPick,
  pickable,
  onBook,
}: {
  item: FollowUp;
  zone: string;
  now: number;
  picked: boolean;
  onPick: (picked: boolean) => void;
  /** The page may remind at all (the network, the clinic's switch, not a support session). */
  pickable: boolean;
  /** Undefined without the right to book, null while there is no network. */
  onBook: (() => void) | null | undefined;
}) {
  const text = useMessagingText();
  const nameId = useId();
  const note = noteOf(text, item, zone, now);
  const name = item.patient.name ?? text('nameHidden');
  return (
    <div
      role="group"
      aria-labelledby={nameId}
      data-slot="follow-up-row"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
    >
      <Checkbox checked={picked} disabled={!pickable || !mayRemind(item)} onCheckedChange={onPick}>
        <span className="sr-only">{name}</span>
      </Checkbox>
      <div className="flex w-(--shifa-width-20) shrink-0 flex-col text-caption leading-heading text-text-muted md:w-(--shifa-width-24)">
        <b className="text-body font-semibold text-text-default tabular-nums">
          {dayMonth(item.date)}
        </b>
        <span>{dayLeft(text, item.date, dayIn(now, zone))}</span>
      </div>
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-37-5) flex-col gap-1">
        <strong id={nameId} className="text-data leading-body font-semibold break-words">
          {name}
        </strong>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption leading-body text-text-muted">
          {item.doctorName !== null && <span>{item.doctorName}</span>}
          {note && (
            <Badge tone={note.tone} icon={note.icon}>
              {note.text}
            </Badge>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {onBook !== undefined && (
          <Button
            size="sm"
            startIcon="calendar-plus"
            disabled={onBook === null}
            aria-label={text('followBookName', { name })}
            onClick={() => {
              onBook?.();
            }}
          >
            {text('followBook')}
          </Button>
        )}
        {item.phone !== null && (
          <Button
            variant="ghost"
            size="sm"
            startIcon="phone"
            aria-label={text('callName', { name })}
            onClick={() => {
              if (item.phone !== null) window.location.href = telUrl(item.phone);
            }}
          >
            {text('call')}
          </Button>
        )}
      </div>
    </div>
  );
}
