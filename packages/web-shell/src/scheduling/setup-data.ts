// The setup screens' reads (slice A-04-08 part 2; screen contract rows of `A04Types` and
// `A04Rooms`): the clinic's appointment types, a branch's rooms, and — for the type form — the
// clinic's doctors and the rooms of every branch, read per branch from the routes the booking form
// uses. Keyed by the clinic first so the router drops them on any switch; never retried or
// refetched by themselves (every request is activity to the server).
import type { Schemas } from '@shifa/api-client-ts';
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useShell } from '../providers.tsx';
import { useBranchList } from '../team/data.ts';
import { schedulingKey } from './data.ts';

export type AppointmentType = Schemas['AppointmentType'];
export type AppointmentTypeList = Schemas['AppointmentTypeList'];
export type Room = Schemas['Room'];
export type RoomList = Schemas['RoomList'];

const QUIET = {
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export const typesKey = (tenantId: string) => [...schedulingKey(tenantId), 'types'] as const;
export const roomsKey = (tenantId: string) => [...schedulingKey(tenantId), 'rooms'] as const;

/** GET /scheduling/appointment-types: active ones, or the archived ones. */
export function useTypes(tenantId: string, archived: boolean, enabled = true) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...typesKey(tenantId), archived],
    queryFn: async (): Promise<AppointmentTypeList> => {
      const { data } = await shell.api.GET('/scheduling/appointment-types', {
        params: { query: { archived: String(archived) } },
      });
      if (!data) throw new Error('GET /scheduling/appointment-types failed');
      return data;
    },
    enabled,
    staleTime: 0,
    ...QUIET,
  });
}

async function readRooms(
  shell: ReturnType<typeof useShell>['shell'],
  branchId: string,
  archived: boolean,
): Promise<RoomList> {
  const { data } = await shell.api.GET('/scheduling/rooms', {
    params: { query: { branchId, archived: String(archived) } },
  });
  if (!data) throw new Error('GET /scheduling/rooms failed');
  return data;
}

/** GET /scheduling/rooms: a branch's rooms by order, active or archived, and the counts. */
export function useRooms(tenantId: string, branchId: string, archived: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...roomsKey(tenantId), branchId, archived],
    queryFn: () => readRooms(shell, branchId, archived),
    staleTime: 0,
    ...QUIET,
  });
}

/**
 * Each branch's zone from GET /branches (`branches.manage`, the owner's; support: read), so the
 * setup screens show times in the branch's zone (criterion 1); `Asia/Damascus` until it answers.
 */
export function useZoneOf(tenantId: string): (branchId: string) => string {
  const list = useBranchList(tenantId);
  const zones = new Map<string, string>();
  for (const b of [...(list.data?.active ?? []), ...(list.data?.archived ?? [])]) {
    zones.set(b.id, b.timeZone);
  }
  return (branchId) => zones.get(branchId) ?? DEFAULT_TIME_ZONE;
}

export interface Choice {
  id: string;
  name: string;
  /** A room's branch. */
  branchId?: string;
}

/**
 * The type form's choices: the clinic's doctors (each once, by name) and the active rooms of every
 * branch, read per branch. `ready` once every branch answered.
 */
export function useTypeChoices(tenantId: string, branchIds: readonly string[], enabled: boolean) {
  const { shell } = useShell();
  const doctors = useQueries({
    queries: branchIds.map((branchId) => ({
      queryKey: [...schedulingKey(tenantId), 'type-doctors', branchId],
      queryFn: async () => {
        const { data } = await shell.api.GET('/scheduling/doctors', {
          params: { query: { branchId } },
        });
        if (!data) throw new Error('GET /scheduling/doctors failed');
        return data.doctors;
      },
      enabled,
      staleTime: 30_000,
      ...QUIET,
    })),
  });
  const rooms = useQueries({
    queries: branchIds.map((branchId) => ({
      queryKey: [...roomsKey(tenantId), branchId, false],
      queryFn: () => readRooms(shell, branchId, false),
      enabled,
      staleTime: 30_000,
      ...QUIET,
    })),
  });
  const seen = new Map<string, Choice>();
  for (const q of doctors) {
    for (const d of q.data ?? []) seen.set(d.memberId, { id: d.memberId, name: d.name });
  }
  return {
    doctors: [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, 'ar')),
    rooms: rooms.flatMap((q) =>
      (q.data?.items ?? [])
        .filter((r) => r.archivedAt === null)
        .map((r) => ({ id: r.id, name: r.name, branchId: r.branchId })),
    ),
    ready: [...doctors, ...rooms].every((q) => q.data !== undefined),
  };
}
