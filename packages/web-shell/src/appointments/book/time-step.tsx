// The booking form's «الموعد» and «تفاصيل» (slice A-04-07 part 2; `A04Book`): the doctor (no hours
// disabled «لا أوقات عمل»; a doctor without `schedules.manage` fixed to themself), the type the
// doctor offers (preset with its hint), the date, the room (the first free one preset, busy ones
// disabled), «حجز إضافي» with its count, SlotPicker at the doctor's step by part of day or in
// queue mode, «أقرب وقت متاح», the empty day with its next free date; the source and the note.
import {
  Button,
  Callout,
  DatePicker,
  SegmentedControl,
  Select,
  SlotPicker,
  Switch,
  Textarea,
} from '@shifa/ui';
import { APPOINTMENT_NOTE_MAX } from '../data.ts';
import { joined, longDay, nearDay, useAppointmentText } from '../text.ts';
import { dayIn, todayIn, wallClock } from '../time.ts';
import { dayIsEmpty, isFull, overbookCount, roomChoices } from './model.ts';
import type { Booking } from './use-booking.ts';

export function TimeStep({ b }: { b: Booking }) {
  const text = useAppointmentText();
  const { state, set, day, slots, zone } = b;
  const doctors = b.doctors.data ?? [];
  const doctor = doctors.find((d) => d.memberId === state.doctorId);
  const type = b.offered.find((t) => t.id === state.typeId);
  const today = todayIn(zone);
  const pick = state.pick;
  const picked = pick?.kind === 'slot' ? slots.find((s) => s.start === pick.start) : undefined;
  const hasSlots = day?.shifts.some((s) => s.mode === 'slot') ?? false;
  const hasQueues = (day?.queues.length ?? 0) > 0;
  const queueOnly = hasQueues && !hasSlots;
  const fixed = b.ownOnly && doctors.length === 1;
  const count = overbookCount(day, picked?.shiftId ?? null);
  const rooms = roomChoices(type, b.rooms.data ?? [], picked ?? null);
  const autoRoom = rooms.find((r) => r.auto);
  const empty = b.free.isSuccess && dayIsEmpty(day, state.overbook);
  const step = day?.slots.length ? stepOf(slots.map((s) => s.time)) : null;
  const earliest = b.free.data?.earliest ?? null;
  const next = b.free.data?.nextFreeDate ?? null;
  const errorWord = (key: keyof typeof state.errors) => {
    const e = state.errors[key];
    return e === undefined ? undefined : text(e);
  };

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Select
          label={text('doctor')}
          items={doctors.map((d) => ({
            value: d.memberId,
            label: d.name,
            disabled: !d.hasSchedule,
            ...(d.hasSchedule ? {} : { hint: text('noHours') }),
          }))}
          value={state.doctorId}
          disabled={fixed}
          hint={fixed ? text('doctorSelfHint') : undefined}
          onValueChange={(v) => {
            if (v !== null) set.doctor(v);
          }}
        />
        <Select
          label={text('type')}
          items={b.offered.map((t) => ({
            value: t.id,
            label: text('typeOption', { name: t.name, minutes: t.durationMinutes }),
          }))}
          value={state.typeId}
          hint={b.typeAuto && doctor ? text('typeAuto', { doctor: doctor.name }) : undefined}
          error={errorWord('type')}
          onValueChange={(v) => {
            if (v !== null) set.type(v);
          }}
        />
        <DatePicker
          label={text('date')}
          value={state.date}
          min={today}
          hint={nearDay(text, state.date, today)}
          onValueChange={(v) => {
            if (v !== null) set.date(v);
          }}
        />
        {queueOnly ? (
          <Select label={text('room')} items={[]} disabled hint={text('roomQueueHint')} />
        ) : (
          rooms.length > 0 && (
            <Select
              label={text('room')}
              items={rooms.map((r) => ({
                value: r.value,
                label:
                  r.auto && state.roomId === null ? text('roomAuto', { name: r.label }) : r.label,
                disabled: r.disabled,
                ...(r.disabled ? { hint: text('roomBusy') } : {}),
              }))}
              value={state.roomId ?? autoRoom?.value ?? null}
              hint={text('roomHint')}
              error={errorWord('room')}
              onValueChange={(v) => {
                set.room(v === autoRoom?.value ? null : v);
              }}
            />
          )
        )}
      </div>
      {b.canOverbook && count !== null && (
        <Switch
          checked={state.overbook}
          disabled={!state.overbook && count.used >= count.limit}
          description={
            count.used >= count.limit && doctor
              ? text('overbookFullDesc', { doctor: doctor.name })
              : text('overbookDesc')
          }
          onCheckedChange={set.overbook}
        >
          {text('overbookLabel', { used: count.used, limit: count.limit })}
        </Switch>
      )}
      {b.free.isError && (
        <Callout
          tone="danger"
          action={
            <Button variant="secondary" size="sm" onClick={b.reload}>
              {text('retry')}
            </Button>
          }
        >
          {text('timesError')}
        </Callout>
      )}
      {(hasSlots || !b.free.isSuccess || empty) && !queueOnly && (
        <SlotPicker
          label={state.overbook ? text('pickerAll') : text('pickerFree')}
          meta={
            type && step !== null
              ? text('pickerMeta', { type: type.name, minutes: type.durationMinutes, step })
              : undefined
          }
          loading={b.free.isFetching && !b.free.data}
          slots={slots.map((s) => ({ time: s.time, state: s.state }))}
          value={picked?.time ?? null}
          onValueChange={(time) => {
            const slot = slots.find((s) => s.time === time && s.state !== 'gone');
            if (slot) set.pick({ kind: 'slot', start: slot.start });
          }}
          earliest={
            earliest === null || empty
              ? undefined
              : {
                  label: text('earliest', {
                    day: nearDay(text, dayIn(earliest, zone), today),
                    time: wallClock(earliest, zone),
                  }),
                  note: text('earliestNote'),
                  onClick: () => {
                    const on = dayIn(earliest, zone);
                    if (on !== state.date) set.date(on);
                    set.pick({ kind: 'slot', start: earliest });
                  },
                }
          }
          foot={state.overbook ? text('footOverbook') : text('footSlots')}
          empty={
            empty && doctor
              ? {
                  title: text('noSlotTitle', { day: longDay(text, state.date) }),
                  description:
                    next === null
                      ? `${text('noSlotText', { doctor: doctor.name })} ${text('noSlotNone')}`
                      : text('noSlotText', { doctor: doctor.name }),
                  ...(next === null
                    ? {}
                    : {
                        action: {
                          label: longDay(text, next),
                          onClick: () => {
                            set.date(next);
                          },
                        },
                      }),
                }
              : undefined
          }
        />
      )}
      {hasQueues && (
        <SlotPicker
          mode="queue"
          label={text('pickerQueue')}
          meta={text('pickerMetaQueue')}
          shifts={(day?.queues ?? []).map((q) => ({
            id: q.shiftId,
            title: joined(longDay(text, q.date), `${q.start}–${q.end}`),
            sub: text('queueSub', { taken: q.taken, capacity: q.capacity }),
            taken: q.taken,
            capacity: q.capacity,
            next: q.nextNumber,
            eta: wallClock(q.nextExpectedAt, zone),
            overbook: state.overbook && isFull(q),
          }))}
          value={state.pick?.kind === 'queue' ? state.pick.shiftId : null}
          onValueChange={(shiftId) => {
            set.pick({ kind: 'queue', shiftId, date: state.date });
          }}
          foot={text('pickerFootQueue')}
        />
      )}
      {picked?.state === 'taken' && (
        <Callout tone="warning" title={text('overbookNoteTitle', { time: picked.time })}>
          {text('overbookNoteText')}
        </Callout>
      )}
    </>
  );
}

/** The doctor's step: the smallest gap between the offered starts. */
function stepOf(times: readonly string[]): number | null {
  const minutes = times.map((t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)));
  let best: number | null = null;
  for (let i = 1; i < minutes.length; i += 1) {
    const gap = (minutes[i] ?? 0) - (minutes[i - 1] ?? 0);
    if (gap > 0 && (best === null || gap < best)) best = gap;
  }
  return best;
}

export function DetailsStep({ b }: { b: Booking }) {
  const text = useAppointmentText();
  const { state, set } = b;
  return (
    <>
      <SegmentedControl
        aria-label={text('source')}
        items={[
          { value: 'phone', label: text('sourcePhone'), icon: 'phone' },
          { value: 'in_person', label: text('sourceInPerson'), icon: 'user' },
        ]}
        value={state.source}
        onValueChange={(v) => {
          set.source(v === 'in_person' ? 'in_person' : 'phone');
        }}
      />
      <Textarea
        label={text('note')}
        hint={text('noteHint')}
        maxLength={APPOINTMENT_NOTE_MAX}
        value={state.note}
        error={state.errors.note === undefined ? undefined : text(state.errors.note)}
        onValueChange={set.note}
      />
    </>
  );
}
