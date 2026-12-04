// Helpers for the A-04-05 part 3 tests: the calendar's day, week and month reads, the chart's
// appointments card and history, and their answers' shapes.
import type { LightMyRequestResponse } from 'fastify';
import { get } from '../scheduling/support.ts';
import type { TestApp } from '../support.ts';
import type { CardBody } from './support.ts';

export interface CalendarCard extends Omit<CardBody, 'patient'> {
  patient: { id: string; displayName: string; fileNumber: number; contactPhone?: string };
}

export interface QueueBody {
  start: string;
  end: string;
  capacity: number;
  taken: number;
  numbers: {
    number: number;
    appointmentId: string;
    patientName: string;
    overbooked: boolean;
    expectedAt: string;
  }[];
}

export interface ColumnBody {
  shifts: {
    start: string;
    end: string;
    mode: 'slot' | 'queue';
    stepMinutes: number | null;
    capacity: number | null;
    source: 'week' | 'extra';
  }[];
  blocked: { start: string; end: string; kind: 'leave' | 'closure'; reason: string | null }[];
  appointments: CalendarCard[];
  queues: QueueBody[];
}

export interface DoctorColumnBody extends ColumnBody {
  memberId: string;
  name: string;
  specialty: string | null;
}

export interface DayBody {
  timeZone: string;
  date: string;
  today: boolean;
  scope: 'all' | 'own';
  doctors: DoctorColumnBody[];
  rooms: {
    id: string;
    name: string;
    kind: string;
    order: number;
    appointments: CalendarCard[];
  }[];
  closure: { reason: string | null } | null;
  needsMovingCount: number | null;
  hasAnySchedule: boolean;
}

export interface WeekBody {
  timeZone: string;
  scope: 'all' | 'own';
  days: (ColumnBody & { date: string; today: boolean })[];
  needsMovingCount: number | null;
}

export interface MonthBody {
  timeZone: string;
  days: {
    date: string;
    inMonth: boolean;
    today: boolean;
    appointmentCount: number;
    closure: { reason: string | null } | null;
    leave: { memberId: string; name: string }[];
    off: boolean;
    queueFill: { taken: number; capacity: number } | null;
  }[];
}

const query = (q: Record<string, string | boolean | undefined>) => {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined) params.set(k, String(v));
  return params.toString();
};

export const dayOf = (
  app: TestApp,
  cookie: string,
  q: {
    branchId: string;
    date?: string;
    doctorId?: string;
    groupBy?: 'doctor' | 'room';
    includePhone?: boolean;
  },
): Promise<LightMyRequestResponse> => get(app, `/scheduling/calendar/day?${query(q)}`, cookie);

export const weekOf = (
  app: TestApp,
  cookie: string,
  q: { branchId: string; doctorId: string; from: string },
): Promise<LightMyRequestResponse> => get(app, `/scheduling/calendar/week?${query(q)}`, cookie);

export const monthOf = (
  app: TestApp,
  cookie: string,
  q: { branchId: string; month: string; doctorId?: string },
): Promise<LightMyRequestResponse> => get(app, `/scheduling/calendar/month?${query(q)}`, cookie);

/** The answer of a read that must succeed (200), as the shape the caller names. */
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- the caller names the answer's shape, as `res.json<T>()` does
export function okJson<T>(res: LightMyRequestResponse): T {
  if (res.statusCode !== 200) throw new Error(`read: ${String(res.statusCode)} ${res.body}`);
  return res.json<T>();
}

export interface PatientRowBody {
  start: string;
  doctorName: string;
  restricted: boolean;
  readOnly: boolean;
  branchName: string | null;
  cancelReason: string | null;
  past: boolean;
  appointment: CardBody | null;
}

export interface ChartCardBody {
  upcoming: PatientRowBody[];
  noShowCount: number;
  pastCount: number;
  cancelledCount: number;
  lastPast: { start: string; doctorName: string } | null;
  lastTypeIdByDoctor: Record<string, string>;
  allowed: { book: boolean };
}

export interface HistoryBody {
  items: PatientRowBody[];
  total: number;
  page: number;
}

export const cardOf = (app: TestApp, cookie: string, patientId: string) =>
  get(app, `/patients/${patientId}/appointments`, cookie);

export const historyPageOf = (app: TestApp, cookie: string, patientId: string, page = 1) =>
  get(app, `/patients/${patientId}/appointments/history?page=${String(page)}`, cookie);

/** The Saturday on or before `date` (OD-61: weeks start on Saturday). */
export function saturdayOf(date: string): string {
  const at = new Date(`${date}T00:00:00Z`);
  const back = (at.getUTCDay() + 1) % 7;
  return new Date(at.getTime() - back * 86_400_000).toISOString().slice(0, 10);
}
