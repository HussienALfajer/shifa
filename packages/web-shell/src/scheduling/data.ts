// The scheduling settings' reads (slice A-04-08 part 0; screen contract rows of `A04Hours` and
// `A04Exceptions`): keyed by the clinic first (`['clinic', tenantId, 'scheduling', …]`) so the
// router drops them on any switch; never retried or refetched by themselves (every request is
// activity to the server). Who sees what comes from the session's `permissions[]` (A-03-07); the
// server still checks every route.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery } from '@tanstack/react-query';
import { isSupport } from '../guard.ts';
import { useShell } from '../providers.tsx';
import type { SessionView } from '../session.ts';

export type ScheduleDoctorList = Schemas['ScheduleDoctorList'];
export type ScheduleDoctor = Schemas['ScheduleDoctor'];
export type Schedule = Schemas['Schedule'];
export type ScheduleWeek = Schemas['ScheduleWeek'];
export type WeeklyShift = Schemas['WeeklyShift'];
export type SetScheduleRequest = Schemas['SetScheduleRequest'];
export type SchedulePreview = Schemas['SchedulePreview'];
export type ScheduleException = Schemas['ScheduleException'];
export type ScheduleExceptionList = Schemas['ScheduleExceptionList'];
export type CreateExceptionRequest = Schemas['CreateScheduleExceptionRequest'];
export type ExceptionPreview = Schemas['ExceptionPreview'];
export type ExceptionKind = Schemas['ExceptionKind'];

const QUIET = {
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

/** What the member does on these screens. */
export interface SchedulingAccess {
  /** `schedules.manage`: every doctor's hours and exceptions, and the branch's closures. */
  manage: boolean;
  /** `schedules.manage_own` without `manage`: «أوقات عملي» and «إجازاتي». */
  ownOnly: boolean;
  /** `queue.setup.manage`: «إعدادات الدور» and «الشاشات» (A-05-15). */
  queueSetup: boolean;
  /** `scheduling.setup.manage`: types and rooms (part 2). */
  setup: boolean;
  /** A support session reads and never writes (A-02). */
  readOnly: boolean;
}

export function schedulingAccess(session: SessionView | undefined): SchedulingAccess {
  const held = new Set(session?.permissions ?? []);
  const manage = held.has('schedules.manage');
  return {
    manage,
    ownOnly: !manage && held.has('schedules.manage_own'),
    setup: held.has('scheduling.setup.manage'),
    queueSetup: held.has('queue.setup.manage'),
    readOnly: isSupport(session),
  };
}

export const schedulingKey = (tenantId: string) => ['clinic', tenantId, 'scheduling'] as const;
export const doctorsKey = (tenantId: string, branchId: string) =>
  [...schedulingKey(tenantId), 'doctors', branchId] as const;
export const scheduleKey = (tenantId: string, branchId: string, memberId: string) =>
  [...schedulingKey(tenantId), 'schedule', branchId, memberId] as const;
export const exceptionsKey = (tenantId: string, branchId: string) =>
  [...schedulingKey(tenantId), 'exceptions', branchId] as const;

/** GET /scheduling/schedules: the branch's doctors with the state of their week. */
export function useScheduleDoctors(tenantId: string, branchId: string, enabled = true) {
  const { shell } = useShell();
  return useQuery({
    queryKey: doctorsKey(tenantId, branchId),
    queryFn: async (): Promise<ScheduleDoctorList> => {
      const { data } = await shell.api.GET('/scheduling/schedules', {
        params: { query: { branchId } },
      });
      if (!data) throw new Error('GET /scheduling/schedules failed');
      return data;
    },
    enabled,
    staleTime: 30_000,
    ...QUIET,
  });
}

/** GET /scheduling/schedules/:id: one doctor's week in the branch. */
export function useSchedule(tenantId: string, branchId: string, memberId: string | null) {
  const { shell } = useShell();
  return useQuery({
    queryKey: scheduleKey(tenantId, branchId, memberId ?? ''),
    queryFn: async (): Promise<Schedule> => {
      const { data } = await shell.api.GET('/scheduling/schedules/{id}', {
        params: { path: { id: memberId ?? '' }, query: { branchId } },
      });
      if (!data) throw new Error('GET /scheduling/schedules/:id failed');
      return data;
    },
    enabled: memberId !== null,
    staleTime: 0,
    ...QUIET,
  });
}

export interface ExceptionFilter {
  when: 'upcoming' | 'past';
  kind: ExceptionKind | null;
  doctorId: string | null;
  page: number;
}

/** GET /scheduling/exceptions: a page of 50 by date (`past` newest first). */
export function useExceptions(tenantId: string, branchId: string, filter: ExceptionFilter) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...exceptionsKey(tenantId, branchId), filter],
    queryFn: async (): Promise<ScheduleExceptionList> => {
      const { data } = await shell.api.GET('/scheduling/exceptions', {
        params: {
          query: {
            branchId,
            when: filter.when,
            page: filter.page,
            ...(filter.kind ? { kind: filter.kind } : {}),
            ...(filter.doctorId ? { doctorId: filter.doctorId } : {}),
          },
        },
      });
      if (!data) throw new Error('GET /scheduling/exceptions failed');
      return data;
    },
    staleTime: 0,
    ...QUIET,
  });
}
