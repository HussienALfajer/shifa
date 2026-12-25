// «موعد المتابعة» (slice A-07-12; `A07Visit`; spec A-07 criterion 18): in a week, two, a month,
// three or on a day chosen; what is free that day; and A-04's own booking opened with the doctor,
// branch, type, day and first free time ready. Works after signing too. Once booked it shows; one
// that was cancelled or missed may be booked again.
import type { FollowUpInterval } from '@shifa/contracts';
import type { ClinicalKey } from '@shifa/i18n';
import { Badge, Button, DatePicker, SegmentedControl } from '@shifa/ui';
import { useState } from 'react';
import { BookAppointment, type BookDefaults } from '../../appointments/book/book-appointment.tsx';
import { dayIsEmpty, presetType, typesOf } from '../../appointments/book/model.ts';
import { useFreeTime, useTypes } from '../../appointments/data.ts';
import { joined, useAppointmentText, weekdayWord } from '../../appointments/text.ts';
import {
  addDays,
  addMonths,
  dayIn,
  fullDate,
  todayIn,
  wallClock,
} from '../../appointments/time.ts';
import type { Visit } from '../data.ts';
import { Nothing, Panel } from '../panel.tsx';
import { useClinicalText } from '../text.ts';
import { type FollowUpPick, useFollowUpPlan } from './use-follow-up-plan.ts';

const INTERVALS = [
  { value: '1w', label: 'followUp1w' },
  { value: '2w', label: 'followUp2w' },
  { value: '1m', label: 'followUp1m' },
  { value: '3m', label: 'followUp3m' },
  { value: 'other', label: 'followUpOther' },
] as const satisfies readonly { value: FollowUpInterval; label: ClinicalKey }[];

/** The same day of a later month, or its last day when it is shorter (as the server counts). */
function monthsAfter(date: string, months: number): string {
  const month = addMonths(date.slice(0, 7), months);
  const last = addDays(`${addMonths(month, 1)}-01`, -1);
  const same = `${month}-${date.slice(8)}`;
  return same > last ? last : same;
}

/** The day an interval after `today` falls on. */
export function dayAfter(today: string, interval: Exclude<FollowUpInterval, 'other'>): string {
  if (interval === '1w') return addDays(today, 7);
  if (interval === '2w') return addDays(today, 14);
  return monthsAfter(today, interval === '1m' ? 1 : 3);
}

export function FollowUpCard({
  tenantId,
  visit,
  online,
  onBooked,
}: {
  tenantId: string;
  visit: Visit;
  online: boolean;
  onBooked: () => Promise<unknown>;
}) {
  const text = useClinicalText();
  const next = visit.followUp;
  const state = next?.appointment.state;
  let word: ClinicalKey = 'followUpBooked';
  if (state === 'cancelled') word = 'followUpCancelled';
  else if (state === 'no_show') word = 'apptNoShow';
  const mayBook =
    visit.allowed.includes('book_follow_up') && (next === null || word !== 'followUpBooked');
  // Kept here: once booked the choice below goes, and «حُجز الرقم» still has to be read.
  const [booking, setBooking] = useState<BookDefaults | null>(null);
  return (
    <Panel
      data-testid="visit-follow-up"
      title={text('followUp')}
      {...(mayBook ? { caption: text('followUpText') } : {})}
    >
      {next !== null && (
        <p className="m-0 flex flex-wrap items-center gap-3 text-data leading-body">
          <b className="tabular-nums">
            {fullDate(next.date)} · {wallClock(next.appointment.startsAt, visit.timeZone)}
          </b>
          <Badge tone={word === 'followUpBooked' ? 'success' : 'neutral'}>{text(word)}</Badge>
        </p>
      )}
      {next === null && !mayBook && <Nothing>{text('followUpNone')}</Nothing>}
      {mayBook && (
        // Another proposal of a bundle is picked anew.
        <PickFollowUp
          key={plannedOf(visit)}
          tenantId={tenantId}
          visit={visit}
          online={online}
          onBook={setBooking}
        />
      )}
      {booking !== null && (
        <BookAppointment
          branchId={visit.branchId}
          patient={{
            id: visit.patient.id,
            displayName: visit.patient.displayName,
            fileNumber: visit.patient.fileNumber,
          }}
          defaults={booking}
          followUpOfVisitId={visit.id}
          onBooked={onBooked}
          onClose={() => {
            setBooking(null);
          }}
        />
      )}
    </Panel>
  );
}

/** What the last bundle added to the visit proposes (A-08-07); it is booked from here. */
const plannedOf = ({ bundles }: Visit): FollowUpInterval | null =>
  bundles.findLast((b) => b.followUp !== null)?.followUp?.interval ?? null;

function PickFollowUp({
  tenantId,
  visit,
  online,
  onBook,
}: {
  tenantId: string;
  visit: Visit;
  online: boolean;
  onBook: (defaults: BookDefaults) => void;
}) {
  const text = useClinicalText();
  const words = useAppointmentText();
  const today = todayIn(visit.timeZone);
  const planned = visit.plannedFollowUp;
  const plan = useFollowUpPlan(tenantId, visit.id);
  // What is kept comes first: it is the newer of the bundle's proposal and the doctor's own pick.
  // Opened on a later day it keeps its date, not the same interval from today.
  const kept = planned?.interval ?? plannedOf(visit) ?? '2w';
  const dated =
    planned !== null &&
    (kept === 'other' || (planned.date > today && planned.date !== dayAfter(today, kept)));
  const [interval, setInterval] = useState<FollowUpInterval>(dated ? 'other' : kept);
  const [other, setOther] = useState<string | null>(dated ? planned.date : null);
  const date = interval === 'other' ? other : dayAfter(today, interval);
  /** The server counts an interval from the visit's day: of an older visit the date itself is kept. */
  const isToday = dayIn(visit.createdAt, visit.timeZone) === today;
  const asShown = (picked: FollowUpInterval, day: string) => ({
    interval: isToday ? picked : ('other' as const),
    date: day,
  });
  const pickDay = (day: string | null) => {
    setOther(day);
    if (day !== null) plan.keep({ interval: 'other', date: day });
  };
  const doctorId = visit.doctor.memberId;
  const types = useTypes(tenantId, online);
  // The visit's own type while it is offered; the booking changes it.
  const offered = typesOf(types.data ?? [], doctorId);
  const type =
    offered.find((t) => t.id === visit.visitType.id) ??
    offered.find((t) => t.id === presetType(offered, doctorId, undefined).typeId);
  const free = useFreeTime(
    tenantId,
    online && date !== null && type !== undefined
      ? {
          branchId: visit.branchId,
          doctorId,
          typeId: type.id,
          from: date,
          to: date,
          includeTaken: false,
        }
      : null,
  );
  const day = free.data?.days.find((d) => d.date === date);
  const first = day?.slots.find((s) => s.taken !== true)?.start;
  let when = '';
  if (free.isFetching) when = text('followUpLooking');
  else if (first !== undefined)
    when = text('followUpNearest', { time: wallClock(first, visit.timeZone) });
  else if (free.data) when = text(dayIsEmpty(day, false) ? 'followUpFull' : 'followUpByNumber');
  const nextFree = !free.isFetching && dayIsEmpty(day, false) ? free.data?.nextFreeDate : null;
  const named = (d: string) => `${weekdayWord(words, d)} ${fullDate(d)}`;

  return (
    <div className="flex flex-col gap-3">
      <SegmentedControl
        aria-label={text('followUpAfter')}
        items={INTERVALS.map((i) => ({ value: i.value, label: text(i.label) }))}
        value={interval}
        onValueChange={(value) => {
          // «تاريخ آخر» starts from the day that was shown.
          if (value === 'other') setOther(date);
          const picked = INTERVALS.find((i) => i.value === value)?.value ?? '2w';
          setInterval(picked);
          // What a doctor picks is kept for reception, booked or not (A-09-06).
          if (picked !== 'other') {
            plan.keep(asShown(picked, dayAfter(today, picked)));
          }
        }}
        disabled={!online}
      />
      {interval === 'other' && (
        <DatePicker
          label={text('followUpDate')}
          value={other}
          min={addDays(today, 1)}
          disabled={!online}
          onValueChange={pickDay}
        />
      )}
      {date !== null && (
        <p className="m-0 flex flex-col gap-1 text-data leading-body" aria-live="polite">
          {/* A proposal, not a booking: said so, and not in bold as a booked one is. */}
          <span className="tabular-nums">{text('followUpSuggested', { date: named(date) })}</span>
          <span className="text-caption leading-body text-text-muted">
            {joined(visit.doctor.name, type?.name ?? '', when)}
          </span>
        </p>
      )}
      {typeof nextFree === 'string' && (
        <div className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
          <span>{text('followUpNextFree', { date: named(nextFree) })}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setInterval('other');
              pickDay(nextFree);
            }}
          >
            {text('followUpUseNext')}
          </Button>
        </div>
      )}
      <Button
        variant="secondary"
        startIcon="calendar-plus"
        className="self-start"
        disabled={!online || date === null}
        onClick={() => {
          if (date !== null) onBook({ doctorId, date, typeId: type?.id, start: first });
        }}
      >
        {text('followUpBook')}
      </Button>
      <Kept
        planned={planned}
        plan={plan}
        online={online}
        shown={date === null ? null : asShown(interval, date)}
        named={named}
      />
    </div>
  );
}

/** What reception will find if nothing is booked, and the way to keep it or take it away. */
function Kept({
  planned,
  plan,
  online,
  shown,
  named,
}: {
  planned: Visit['plannedFollowUp'];
  plan: ReturnType<typeof useFollowUpPlan>;
  online: boolean;
  shown: FollowUpPick;
  named: (day: string) => string;
}) {
  const text = useClinicalText();
  if (plan.state === 'failed') {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2 text-caption leading-body">
        <span>{text('followUpNotKept')}</span>
        <Button variant="ghost" size="sm" onClick={plan.retry}>
          {text('retry')}
        </Button>
      </div>
    );
  }
  const busy = plan.state === 'saving';
  return (
    <div className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
      <span role="status" className="min-w-0">
        {text(planned === null ? 'followUpNotYetKept' : 'followUpKept', {
          date: planned === null ? '' : named(planned.date),
        })}
      </span>
      <Button
        variant="ghost"
        size="sm"
        disabled={!online || busy || (planned === null && shown === null)}
        onClick={() => {
          plan.keep(planned === null ? shown : null);
        }}
      >
        {text(planned === null ? 'followUpKeep' : 'followUpDrop')}
      </Button>
    </div>
  );
}
