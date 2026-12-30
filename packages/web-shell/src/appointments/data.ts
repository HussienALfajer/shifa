// The A-04 reception screens' reads and writes (slice A-04-07; screen contract rows `A04Book`,
// `A04Detail`, `A04NeedsMoving`, `A04ChartCard`, `A04Calendar`). As `patients/data.ts`: keyed by
// the clinic first (`['clinic', tenantId, 'appointments', …]`) so the router drops them when the
// person, clinic or branch changes; quiet (never retried or refetched by themselves); ids and
// dates only in keys and URLs. Names, phones and notes stay in bodies and component state.
// A write answers what it did as a `Result`: the answer, a refusal with its code (and `stale`),
// or `noAnswer` when nothing came back (the booking is sent again with the same id).
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery } from '@tanstack/react-query';
import { BACKGROUND } from '../background.ts';
import { useShell } from '../providers.tsx';

export type AppointmentCard = Schemas['AppointmentCard'];
export type AppointmentDetail = Schemas['AppointmentDetail'];
export type AppointmentStatus = Schemas['AppointmentStatus'];
export type AppointmentSource = Schemas['AppointmentSource'];
/** The sources a booking takes (a walk-in comes through the queue; A-05-02). */
export type BookingSource = Schemas['BookingSource'];
export type CancelReason = Schemas['CancelReason'];
export type AppointmentEndReason = Schemas['AppointmentEndReason'];
export type ConfirmChannel = Schemas['ConfirmChannel'];
export type HistoryEntry = Schemas['AppointmentHistoryEntry'];
export type FreeTime = Schemas['FreeTime'];
export type FreeTimeDay = Schemas['FreeTimeDay'];
export type FreeSlot = Schemas['FreeSlot'];
export type QueueOccurrence = Schemas['QueueOccurrence'];
export type BookingDoctor = Schemas['BookingDoctorList']['doctors'][number];
export type AppointmentType = Schemas['AppointmentType'];
export type Room = Schemas['Room'];
export type CalendarDay = Schemas['CalendarDay'];
export type CalendarWeek = Schemas['CalendarWeek'];
export type CalendarMonth = Schemas['CalendarMonth'];
export type CalendarCard = Schemas['CalendarCard'];
export type CalendarDoctor = Schemas['CalendarDoctor'];
export type NeedsMoving = Schemas['NeedsMoving'];
export type NeedsMovingItem = Schemas['NeedsMovingItem'];
export type NeedsMovingCause = Schemas['NeedsMovingCause'];
export type PatientAppointments = Schemas['PatientAppointmentsCard'];
export type PatientAppointmentRow = Schemas['PatientAppointmentRow'];
export type PatientAppointmentsHistory = Schemas['PatientAppointmentsHistory'];
export type CreateAppointment = Schemas['CreateAppointmentRequest'];
export type Reschedule = Schemas['RescheduleAppointmentRequest'];
export type StaleChange = Schemas['StaleChange'];
export type ValidationIssue = NonNullable<Schemas['ErrorBody']['details']>[number];

/** As long as it stands; for a number in a queue as long as the server says it would be moved with. */
export const lengthOf = ({
  start,
  end,
  queue,
  type,
}: Pick<AppointmentCard, 'start' | 'end' | 'queue' | 'type'>): number =>
  queue === null ? (Date.parse(end) - Date.parse(start)) / 60_000 : type.durationMinutes;

/** A booking's note at most(the contract's `APPOINTMENT_RULES.noteMax`). */
export const APPOINTMENT_NOTE_MAX = 200;

export const QUIET = {
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export const appointmentsKey = (tenantId: string) => ['clinic', tenantId, 'appointments'] as const;
export const detailKey = (tenantId: string, id: string) =>
  [...appointmentsKey(tenantId), 'detail', id] as const;
export const patientCardKey = (tenantId: string, patientId: string) =>
  [...appointmentsKey(tenantId), 'patient', patientId] as const;
export const needsMovingKey = (tenantId: string, branchId: string) =>
  [...appointmentsKey(tenantId), 'needs-moving', branchId] as const;
export const needsMovingCountKey = (tenantId: string, branchId: string) =>
  [...appointmentsKey(tenantId), 'needs-moving-count', branchId] as const;
export const calendarKey = (tenantId: string) =>
  [...appointmentsKey(tenantId), 'calendar'] as const;

export class Missing extends Error {}

/** `GET /appointments/:id`: the detail; 404 → `Missing` («لا يوجد هذا الموعد»). */
export function useDetail(tenantId: string, id: string | null) {
  const { shell } = useShell();
  return useQuery({
    queryKey: detailKey(tenantId, id ?? ''),
    queryFn: async () => {
      const { data, response } = await shell.api.GET('/appointments/{id}', {
        params: { path: { id: id ?? '' } },
      });
      if (response.status === 404) throw new Missing();
      if (!data) throw new Error('GET /appointments/:id failed');
      return data;
    },
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
    ...QUIET,
  });
}

/** The chart's «المواعيد» card (writes no chart read). */
export function usePatientAppointments(tenantId: string, patientId: string | null) {
  const { shell } = useShell();
  return useQuery({
    queryKey: patientCardKey(tenantId, patientId ?? ''),
    queryFn: async () => {
      const { data, response } = await shell.api.GET('/patients/{id}/appointments', {
        params: { path: { id: patientId ?? '' } },
      });
      if (response.status === 404) throw new Missing();
      if (!data) throw new Error('GET /patients/:id/appointments failed');
      return data;
    },
    enabled: patientId !== null,
    staleTime: 0,
    ...QUIET,
  });
}

export function usePatientHistory(tenantId: string, patientId: string, page: number, on: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...patientCardKey(tenantId, patientId), 'history', page],
    queryFn: async () => {
      const { data } = await shell.api.GET('/patients/{id}/appointments/history', {
        params: { path: { id: patientId }, query: { page } },
      });
      if (!data) throw new Error('GET /patients/:id/appointments/history failed');
      return data;
    },
    enabled: on,
    staleTime: 0,
    ...QUIET,
  });
}

/** The count of «مواعيد تحتاج نقلاً» for the menu (only with `appointments.manage`). */
export function useNeedsMovingCount(tenantId: string, branchId: string | null, on: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: needsMovingCountKey(tenantId, branchId ?? ''),
    queryFn: async () => {
      const { data } = await shell.api.GET('/scheduling/needs-moving/count', {
        params: { query: { branchId: branchId ?? '' }, header: BACKGROUND },
      });
      if (!data) throw new Error('GET /scheduling/needs-moving/count failed');
      return data.count;
    },
    enabled: on && branchId !== null,
    staleTime: 30_000,
    ...QUIET,
  });
}

export function useNeedsMoving(
  tenantId: string,
  branchId: string,
  filter: { cause?: NeedsMovingCause | undefined; doctorId?: string | undefined },
) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...needsMovingKey(tenantId, branchId), filter.cause ?? '', filter.doctorId ?? ''],
    queryFn: async () => {
      const { data } = await shell.api.GET('/scheduling/needs-moving', {
        params: {
          query: {
            branchId,
            ...(filter.cause ? { cause: filter.cause } : {}),
            ...(filter.doctorId ? { doctorId: filter.doctorId } : {}),
          },
        },
      });
      if (!data) throw new Error('GET /scheduling/needs-moving failed');
      return data;
    },
    // Not before the branch is known.
    enabled: branchId !== '',
    staleTime: 0,
    ...QUIET,
  });
}

export function useBookingDoctors(tenantId: string, branchId: string, on: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...appointmentsKey(tenantId), 'doctors', branchId],
    queryFn: async () => {
      const { data } = await shell.api.GET('/scheduling/doctors', {
        params: { query: { branchId } },
      });
      if (!data) throw new Error('GET /scheduling/doctors failed');
      return data.doctors;
    },
    enabled: on,
    staleTime: 60_000,
    ...QUIET,
  });
}

export function useTypes(tenantId: string, on: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...appointmentsKey(tenantId), 'types'],
    queryFn: async () => {
      const { data } = await shell.api.GET('/scheduling/appointment-types', {
        params: { query: {} },
      });
      if (!data) throw new Error('GET /scheduling/appointment-types failed');
      return data.items;
    },
    enabled: on,
    staleTime: 60_000,
    ...QUIET,
  });
}

export function useRooms(tenantId: string, branchId: string, on: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...appointmentsKey(tenantId), 'rooms', branchId],
    queryFn: async () => {
      const { data } = await shell.api.GET('/scheduling/rooms', {
        params: { query: { branchId } },
      });
      if (!data) throw new Error('GET /scheduling/rooms failed');
      return data.items;
    },
    enabled: on,
    staleTime: 60_000,
    ...QUIET,
  });
}

export interface FreeTimeAsk {
  branchId: string;
  doctorId: string;
  typeId: string;
  from: string;
  to: string;
  includeTaken: boolean;
  /** Its own length, instead of its type's; undefined: as the type. */
  durationMinutes?: number | undefined;
}

export function useFreeTime(tenantId: string, ask: FreeTimeAsk | null) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [
      ...appointmentsKey(tenantId),
      'free-time',
      ask?.branchId,
      ask?.doctorId,
      ask?.typeId,
      ask?.from,
      ask?.to,
      ask?.includeTaken,
      ask?.durationMinutes,
    ],
    queryFn: async () => {
      if (!ask) throw new Error('no free-time question');
      const { data } = await shell.api.GET('/scheduling/free-time', {
        params: {
          query: {
            branchId: ask.branchId,
            doctorId: ask.doctorId,
            typeId: ask.typeId,
            from: ask.from,
            to: ask.to,
            ...(ask.includeTaken ? { includeTaken: 'true' } : {}),
            ...(ask.durationMinutes === undefined ? {} : { durationMinutes: ask.durationMinutes }),
          },
        },
      });
      if (!data) throw new Error('GET /scheduling/free-time failed');
      return data;
    },
    enabled: ask !== null,
    staleTime: 0,
    gcTime: 0,
    ...QUIET,
  });
}

// ---------------------------------------------------------------------------------------------
// Writes

export type Result<T> =
  | { kind: 'ok'; value: T }
  | {
      kind: 'refused';
      status: number;
      code: string;
      stale: StaleChange | null;
      details: ValidationIssue[];
    }
  | { kind: 'noAnswer' };

interface Answer<T> {
  data?: T | undefined;
  error?: unknown;
  response: Response;
}

/** Reads what a write answered; a lost answer (no network, a cut connection) is `noAnswer`. */
export async function resultOf<T>(send: () => Promise<Answer<T>>): Promise<Result<T>> {
  let answer: Answer<T>;
  try {
    answer = await send();
  } catch {
    return { kind: 'noAnswer' };
  }
  if (answer.data !== undefined && answer.response.ok) return { kind: 'ok', value: answer.data };
  const error = (answer.error as { error?: Schemas['ErrorBody'] } | undefined)?.error;
  if (answer.response.status >= 500 || !error) return { kind: 'noAnswer' };
  return {
    kind: 'refused',
    status: answer.response.status,
    code: error.code,
    stale: error.stale ?? null,
    details: error.details ?? [],
  };
}

export type Api = ReturnType<typeof useShell>['shell']['api'];

export const createAppointment = (api: Api, body: CreateAppointment) =>
  resultOf(() => api.POST('/appointments', { body }));

export const rescheduleAppointment = (api: Api, id: string, body: Reschedule) =>
  resultOf(() => api.POST('/appointments/{id}/reschedule', { params: { path: { id } }, body }));

export const confirmAppointment = (
  api: Api,
  id: string,
  channel: ConfirmChannel,
  expectedUpdatedAt: string,
) =>
  resultOf(() =>
    api.POST('/appointments/{id}/confirm', {
      params: { path: { id } },
      body: { channel, expectedUpdatedAt },
    }),
  );

export const cancelAppointment = (
  api: Api,
  id: string,
  reason: CancelReason,
  expectedUpdatedAt: string,
) =>
  resultOf(() =>
    api.POST('/appointments/{id}/cancel', {
      params: { path: { id } },
      body: { reason, expectedUpdatedAt },
    }),
  );

/** A fresh client id for a booking (kept across retries of the same booking). */
export const newAppointmentId = (): string => crypto.randomUUID();
