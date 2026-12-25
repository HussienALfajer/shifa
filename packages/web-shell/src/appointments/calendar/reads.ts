// The calendar's reads (slice A-04-07 part 4; screen contract `A04Calendar`): one read per view,
// keyed by the clinic first, quiet; ids, dates and flags only in the query (`includePhone` a flag,
// never a phone). `date` null asks the branch's today.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useNow } from '../../messaging/reception-frame.tsx';
import { useShell } from '../../providers.tsx';
import { type Api, calendarKey, QUIET } from '../data.ts';

export interface DayAsk {
  branchId: string;
  date: string | null;
  doctorId: string | null;
  groupBy: 'doctor' | 'room';
}

export async function readDay(api: Api, ask: DayAsk, includePhone = false) {
  const { data } = await api.GET('/scheduling/calendar/day', {
    params: {
      query: {
        branchId: ask.branchId,
        ...(ask.date === null ? {} : { date: ask.date }),
        ...(ask.doctorId === null ? {} : { doctorId: ask.doctorId }),
        ...(ask.groupBy === 'room' ? { groupBy: 'room' as const } : {}),
        ...(includePhone ? { includePhone: 'true' } : {}),
      },
    },
  });
  if (!data) throw new Error('GET /scheduling/calendar/day failed');
  return data;
}

export function useCalendarDay(tenantId: string, ask: DayAsk | null) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [
      ...calendarKey(tenantId),
      'day',
      ask?.branchId,
      ask?.date,
      ask?.doctorId,
      ask?.groupBy,
    ],
    queryFn: () =>
      readDay(shell.api, ask ?? { branchId: '', date: null, doctorId: null, groupBy: 'doctor' }),
    enabled: ask !== null,
    staleTime: 0,
    ...QUIET,
  });
}

export function useCalendarWeek(
  tenantId: string,
  ask: { branchId: string; doctorId: string; from: string } | null,
) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...calendarKey(tenantId), 'week', ask?.branchId, ask?.doctorId, ask?.from],
    queryFn: async () => {
      if (!ask) throw new Error('no week');
      const { data } = await shell.api.GET('/scheduling/calendar/week', { params: { query: ask } });
      if (!data) throw new Error('GET /scheduling/calendar/week failed');
      return data;
    },
    enabled: ask !== null,
    staleTime: 0,
    ...QUIET,
  });
}

export function useCalendarMonth(
  tenantId: string,
  ask: { branchId: string; month: string; doctorId: string | null } | null,
) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...calendarKey(tenantId), 'month', ask?.branchId, ask?.month, ask?.doctorId],
    queryFn: async () => {
      if (!ask) throw new Error('no month');
      const { data } = await shell.api.GET('/scheduling/calendar/month', {
        params: {
          query: {
            branchId: ask.branchId,
            month: ask.month,
            ...(ask.doctorId === null ? {} : { doctorId: ask.doctorId }),
          },
        },
      });
      if (!data) throw new Error('GET /scheduling/calendar/month failed');
      return data;
    },
    enabled: ask !== null,
    staleTime: 0,
    ...QUIET,
  });
}

type Day = Schemas['CalendarDay'];

/** Reception booked over it: its hold is over, and its place the appointment's. */
const isBookedOver = (day: Day, { doctorId, startsAt, endsAt }: Day['holds'][number]): boolean =>
  endsAt !== null &&
  day.doctors.some(
    (d) =>
      d.memberId === doctorId &&
      d.appointments.some(
        (a) => Date.parse(a.start) < Date.parse(endsAt) && Date.parse(a.end) > Date.parse(startsAt),
      ),
  );

/** The day without the held times that ended: by the clock alone, or booked over (A-11a-05). */
export function useLiveHolds(
  day: Schemas['CalendarDay'] | undefined,
): Schemas['CalendarDay'] | undefined {
  const now = useNow();
  return useMemo(
    () =>
      day && {
        ...day,
        holds: day.holds.filter((h) => Date.parse(h.until) > now && !isBookedOver(day, h)),
      },
    [day, now],
  );
}
