// The calendar's test bench (slice A-04-07 part 4): «المواعيد» at `/appointments` with the day,
// week and month answers beside the booking and detail ones; the requests' queries for the checks
// (ids, dates and flags only).
import type { Schemas } from '@shifa/api-client-ts';
import { bookApi } from './a04-book-support.tsx';
import type { A04Role } from './a04-support.ts';
import { calendarDay, calendarMonth, calendarWeek } from './a04-views.ts';
import { type FakeApi, json } from './support.ts';

export const DAY = '/api/scheduling/calendar/day';
export const WEEK = '/api/scheduling/calendar/week';
export const MONTH = '/api/scheduling/calendar/month';

export interface CalendarBench {
  api: FakeApi;
  day: { answer: () => Response | Promise<Response> };
}

export function calendarApi(
  role: A04Role = 'reception',
  day: Schemas['CalendarDay'] = calendarDay(),
): CalendarBench {
  const { api } = bookApi(role);
  const bench: CalendarBench = { api, day: { answer: () => json(200, day) } };
  api.answers[DAY] = () => bench.day.answer();
  api.answers[WEEK] = () => json(200, calendarWeek());
  api.answers[MONTH] = () => json(200, calendarMonth());
  api.answers['/api/scheduling/needs-moving/count'] = () => json(200, { count: 4 });
  return bench;
}

/** The queries sent to a calendar route, in order. */
export const asked = (api: FakeApi, path: string) =>
  api.requested.filter((u) => u.startsWith(`${path}?`)).map((u) => u.slice(path.length + 1));
