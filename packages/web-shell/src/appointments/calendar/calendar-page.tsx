// «المواعيد» (slice A-04-07 part 4), as the owner approved `A04Calendar` on 2026-11-30: the branch's
// day as a list (reception's default, improvement 6), by doctor or by room (improvement 7), one
// doctor's week, the month (improvement 9); date navigation and «اليوم»; the doctor filter; the
// type legend (improvement 4); the needs-moving bar (criterion 36); closure, day off, no hours,
// error, loading; a doctor's own calendar «مواعيدي» (OD-155); read-only roles. A block opens the
// detail; a working band opens «موعد جديد» at the pressed time rounded to the doctor's step
// (improvement 2); «طباعة قائمة اليوم» (improvement 8). Times are the answer's zone, never the
// device's (criterion 1).
import type { Schemas } from '@shifa/api-client-ts';
import {
  Button,
  CalendarGrid,
  Callout,
  EmptyState,
  IconButton,
  SegmentedControl,
  Select,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { useBelowDesktop } from '../../auth/media.ts';
import { useKeptOverBranch } from '../../branch-change/rebuild.tsx';
import { isSupport } from '../../guard.ts';
import { holds } from '../../patients/data.ts';
import { useArrival } from '../../queue/use-arrival.tsx';
import { BookAppointment, type BookDefaults } from '../book/book-appointment.tsx';
import { useWorkingBranch } from '../branch.ts';
import { calendarKey } from '../data.ts';
import { AppointmentDrawer } from '../detail/detail-drawer.tsx';
import { longDay, useAppointmentText, zoneWord } from '../text.ts';
import {
  addDays,
  addMonths,
  instantOf,
  monthOf,
  roundToStep,
  todayIn,
  wallClock,
  weekStart,
} from '../time.ts';
import { doctorColumns, heldOf, hoursOf, monthWeeks, roomColumns, weekColumns } from './columns.ts';
import { ClosedNotice, NeedsMovingNotice } from './day-notices.tsx';
import { Legend, ListView } from './list-view.tsx';
import { PrintDialog } from './print-dialog.tsx';
import { useCalendarDay, useCalendarMonth, useCalendarWeek, useLiveHolds } from './reads.ts';

type View = 'list' | 'day' | 'week' | 'month';

export function CalendarPage() {
  const text = useAppointmentText();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const branchId = useWorkingBranch();
  const belowDesktop = useBelowDesktop();
  const manages = holds(session, 'appointments.manage') && !isSupport(session);
  const ownOnly = !holds(session, 'schedules.manage') && holds(session, 'schedules.manage_own');
  const navigate = useNavigate();
  const hoursPage = isSupport(session)
    ? null
    : holds(session, 'schedules.manage')
      ? '/settings/scheduling/hours'
      : ownOnly
        ? '/account/hours'
        : null;
  // The day and the view outlive a change of branch; the doctor does not (A-13-04).
  const [view, setView] = useKeptOverBranch<View>('calendar.view', ownOnly ? 'day' : 'list');
  const [groupBy, setGroupBy] = useState<'doctor' | 'room'>('doctor');
  const [date, setDate] = useKeptOverBranch<string | null>('calendar.date', null);
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const [booking, setBooking] = useState<BookDefaults | null>(null);

  const day = useCalendarDay(
    tenantId,
    branchId === null
      ? null
      : { branchId, date, doctorId, groupBy: view === 'day' ? groupBy : 'doctor' },
  );
  const answer = useLiveHolds(day.data);
  const zone = answer?.timeZone ?? 'Asia/Damascus';
  const queryClient = useQueryClient();
  // A-05-14: «حضر» and the reprint in the list (`queue.manage`), the day read again after each.
  const arrival = useArrival(zone, () => {
    void queryClient.invalidateQueries({ queryKey: calendarKey(tenantId) });
  });
  const arrives = holds(session, 'queue.manage') && !isSupport(session);
  const shown = date ?? answer?.date ?? todayIn(zone);
  const doctors = answer?.doctors ?? [];
  const weekDoctor = doctorId ?? doctors[0]?.memberId ?? null;
  const week = useCalendarWeek(
    tenantId,
    view === 'week' && branchId !== null && weekDoctor !== null
      ? { branchId, doctorId: weekDoctor, from: weekStart(shown) }
      : null,
  );
  const month = useCalendarMonth(
    tenantId,
    view === 'month' && branchId !== null ? { branchId, month: monthOf(shown), doctorId } : null,
  );
  const own = answer?.scope === 'own';
  const readOnly = !manages;
  const closed = answer?.closure ?? null;
  const step = view === 'month' ? 'Month' : view === 'week' ? 'Week' : 'Day';
  const move = (n: number) => {
    setDate(
      view === 'month'
        ? `${addMonths(monthOf(shown), n)}-01`
        : addDays(shown, view === 'week' ? 7 * n : n),
    );
  };

  /** «موعد جديد» from a pressed band: the doctor, the band's date and its shift's step. */
  const book = (doctor: string, time: string | null, on: string = shown) => {
    // A week's column is a day of its own answer; a day's column is the shown day's doctor.
    const shifts =
      view === 'week'
        ? week.data?.days.find((d) => d.date === on)?.shifts
        : answer?.doctors.find((d) => d.memberId === doctor)?.shifts;
    const shift = shifts?.find((s) => time !== null && s.start <= time && time < s.end);
    const start =
      time === null || !shift
        ? undefined
        : instantOf(on, roundToStep(time, shift.start, shift.stepMinutes ?? 0), zone);
    setBooking({ doctorId: doctor, date: on, ...(start === undefined ? {} : { start }) });
  };

  /** A time held online, booked here all the same (A-11a criterion 60). */
  const bookHeld = (held: Schemas['OnlineHold']) => {
    setBooking({
      doctorId: held.doctorId,
      date: shown,
      ...(held.endsAt === null ? {} : { start: held.startsAt }),
    });
  };

  let body;
  if (day.isError || week.isError || month.isError) {
    body = (
      <EmptyState
        icon="warning"
        size="page"
        title={text('calErrorTitle')}
        description={text('nmErrorText')}
        actions={
          <Button
            variant="primary"
            onClick={() => void (view === 'week' ? week : view === 'month' ? month : day).refetch()}
          >
            {text('retry')}
          </Button>
        }
      />
    );
  } else if (answer && !answer.hasAnySchedule) {
    body = (
      <EmptyState
        icon="clock"
        size="page"
        title={text('noHoursTitle')}
        description={ownOnly ? text('noHoursDoctorText') : text('noHoursText')}
        actions={
          // A-04-08's pages: the branch's hours (`schedules.manage`), or a doctor's own.
          hoursPage === null ? undefined : (
            <Button
              variant="primary"
              onClick={() => {
                void navigate({ to: hoursPage });
              }}
            >
              {hoursPage === '/account/hours' ? text('calMyHours') : text('calSetHours')}
            </Button>
          )
        }
      />
    );
  } else if (view === 'list') {
    body = answer ? (
      <>
        <ListView
          day={answer}
          onOpen={setOpened}
          arrival={arrives ? arrival : null}
          onBookHeld={readOnly || closed !== null ? null : bookHeld}
        />
        {arrival.view}
      </>
    ) : (
      <CalendarGrid aria-label={text('calTitle')} loading />
    );
  } else if (view === 'month') {
    body = (
      <CalendarGrid
        aria-label={longDay(text, shown)}
        view="month"
        loading={!month.data}
        weeks={month.data ? monthWeeks(text, month.data) : []}
        onPickDay={(picked) => {
          setDate(picked);
          setView('day');
        }}
      />
    );
  } else {
    const columns =
      view === 'week'
        ? week.data
          ? weekColumns(text, week.data)
          : []
        : answer
          ? groupBy === 'room' && !own
            ? roomColumns(answer)
            : doctorColumns(text, answer, !readOnly && closed === null)
          : [];
    const hours = hoursOf(columns);
    const loading = view === 'week' ? !week.data : !answer;
    body = (
      <CalendarGrid
        aria-label={text('gridLabel', { day: longDay(text, shown) })}
        columns={columns}
        from={hours.from}
        to={hours.to}
        {...(answer?.today === true && view === 'day' ? { now: wallClock(Date.now(), zone) } : {})}
        readOnly={readOnly || closed !== null}
        loading={loading}
        onOpen={(id, event) => {
          event?.preventDefault();
          const held = heldOf(answer, id);
          if (held !== null) {
            bookHeld(held);
            return;
          }
          if (columns.some((c) => c.blocks?.some((b) => b.id === id))) setOpened(id);
        }}
        onBook={(request) => {
          if (view === 'week') {
            if (weekDoctor !== null) book(weekDoctor, request.at, request.columnId);
          } else if (groupBy === 'doctor') book(request.columnId, request.at);
        }}
      />
    );
  }

  return (
    <AppFrame
      current="appointments"
      title={own ? text('calTitleOwn') : text('calTitle')}
      description={text('calSub', { zone: zoneWord(text, zone) })}
      actions={
        manages && closed === null && !own ? (
          <Button
            variant="primary"
            startIcon="calendar-plus"
            onClick={() => {
              setBooking({ date: shown });
            }}
          >
            {text('calNew')}
          </Button>
        ) : readOnly ? (
          <span className="text-caption text-text-muted">{text('readOnly')}</span>
        ) : undefined
      }
    >
      <NeedsMovingNotice count={answer?.needsMovingCount ?? 0} />
      <div className="flex flex-wrap items-center gap-3">
        <IconButton
          icon="caret-back"
          variant="secondary"
          label={text(`prev${step}`)}
          onClick={() => {
            move(-1);
          }}
        />
        <span className="text-body font-semibold">{longDay(text, shown)}</span>
        <IconButton
          icon="caret-forward"
          variant="secondary"
          label={text(`next${step}`)}
          onClick={() => {
            move(1);
          }}
        />
        <Button
          variant="secondary"
          disabled={date === null || shown === todayIn(zone)}
          onClick={() => {
            setDate(null);
          }}
        >
          {text('todayWord')}
        </Button>
        <span className="flex-1" />
        <SegmentedControl
          aria-label={text('viewLabel')}
          items={[
            { value: 'list', label: text('viewList'), icon: 'list' },
            { value: 'day', label: text('viewDay') },
            { value: 'week', label: text('viewWeek') },
            { value: 'month', label: text('viewMonth') },
          ]}
          value={view}
          onValueChange={(v) => {
            setView(v === 'day' || v === 'week' || v === 'month' ? v : 'list');
          }}
        />
        {view === 'day' && !own && !belowDesktop && (
          <SegmentedControl
            aria-label={text('columnsLabel')}
            items={[
              { value: 'doctor', label: text('byDoctors'), icon: 'stethoscope' },
              { value: 'room', label: text('byRooms'), icon: 'house' },
            ]}
            value={groupBy}
            onValueChange={(v) => {
              setGroupBy(v === 'room' ? 'room' : 'doctor');
            }}
          />
        )}
        {(view === 'list' || view === 'day') && (
          <IconButton
            icon="printer"
            variant="secondary"
            label={text('printOpen')}
            onClick={() => {
              setPrinting(true);
            }}
          />
        )}
        {!own && doctors.length > 0 && (
          <Select
            label={text('doctor')}
            items={[
              ...(view === 'week'
                ? []
                : [{ value: 'all', label: text('allDoctors', { count: doctors.length }) }]),
              ...doctors.map((d) => ({ value: d.memberId, label: d.name })),
            ]}
            value={doctorId ?? (view === 'week' ? weekDoctor : 'all')}
            onValueChange={(v) => {
              setDoctorId(v === 'all' ? null : v);
            }}
          />
        )}
      </div>
      <ClosedNotice closed={closed} />
      {view === 'day' && groupBy === 'room' && !own && (
        <Callout tone="info">{text('roomsNote')}</Callout>
      )}
      {body}
      {view !== 'month' && answer && <Legend cards={doctors.flatMap((d) => d.appointments)} />}
      {printing && branchId !== null && (
        <PrintDialog
          branchId={branchId}
          date={shown}
          doctors={doctors}
          canPhone={manages}
          onClose={() => {
            setPrinting(false);
          }}
        />
      )}
      {opened !== null && branchId !== null && (
        <AppointmentDrawer
          branchId={branchId}
          id={opened}
          zone={zone}
          onClose={() => {
            setOpened(null);
            void day.refetch();
          }}
        />
      )}
      {booking && branchId !== null && (
        <BookAppointment
          branchId={branchId}
          defaults={booking}
          patient={null}
          onClose={() => {
            setBooking(null);
            void day.refetch();
          }}
        />
      )}
    </AppFrame>
  );
}
