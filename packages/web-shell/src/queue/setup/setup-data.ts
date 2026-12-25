// «إعدادات الدور» and «الشاشات»'s reads and writes (slice A-05-15; screen contract sections
// «إعدادات الدور» and «الشاشات»): keyed under the clinic's queue keys (`['clinic', tenantId,
// 'queue', 'settings' | 'screens', branchId]`), so the router drops them on any switch and the
// realtime hooks find them; never retried or refetched by themselves. Writes answer an `Outcome`:
// the value, a refusal with its code and what the error carries (`attemptsLeft` of a wrong code),
// or `noAnswer` when nothing came back. Ids and the branch only in URLs; names in bodies.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery } from '@tanstack/react-query';
import { useShell } from '../../providers.tsx';
import { queueKey } from '../data.ts';

export type QueueSettings = Schemas['QueueSettings'];
export type DoctorSetting = Schemas['QueueDoctorSetting'];
export type WalkInRule = Schemas['QueueWalkInRule'];
export type TicketWidth = Schemas['QueueTicketWidth'];
export type TicketLabel = Schemas['QueueTicketLabel'];
export type QueueScreen = Schemas['QueueScreen'];
export type ShowBy = Schemas['ScreenShowBy'];

/** The contract's limits (`QUEUE_SETTING_RULES`, `SCREEN_RULES`). */
export const SETUP_LIMITS = { nMin: 1, nMax: 10, nameMax: 40, itemsMax: 8, perPage: 4 } as const;

const QUIET = { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false } as const;

export const settingsKey = (tenantId: string, branchId: string) =>
  [...queueKey(tenantId), 'settings', branchId] as const;
export const screensKey = (tenantId: string, branchId: string) =>
  [...queueKey(tenantId), 'screens', branchId] as const;

export function useQueueSettings(tenantId: string, branchId: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: settingsKey(tenantId, branchId),
    queryFn: async () => {
      const { data } = await shell.api.GET('/queue/settings', { params: { query: { branchId } } });
      if (!data) throw new Error('GET /queue/settings failed');
      return data;
    },
    ...QUIET,
  });
}

export function useQueueScreens(tenantId: string, branchId: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: screensKey(tenantId, branchId),
    queryFn: async () => {
      const { data } = await shell.api.GET('/queue/screens', { params: { query: { branchId } } });
      if (!data) throw new Error('GET /queue/screens failed');
      return data.items;
    },
    ...QUIET,
  });
}

/**
 * The branch's zone (GET /branches; the owner's and a support session's read): the settings and
 * screens answers carry none. Until it arrives, or where it is missing, this device's zone.
 */
export function useBranchZone(tenantId: string, branchId: string): string {
  const { shell } = useShell();
  const read = useQuery({
    queryKey: ['clinic', tenantId, 'branches', 'zones'] as const,
    queryFn: async () => {
      const { data } = await shell.api.GET('/branches');
      if (!data) throw new Error('GET /branches failed');
      return new Map([...data.active, ...data.archived].map((b) => [b.id, b.timeZone]));
    },
    staleTime: 300_000,
    ...QUIET,
  });
  return read.data?.get(branchId) ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export type Outcome<T> =
  | { kind: 'ok'; value: T }
  | { kind: 'refused'; status: number; code: string; attemptsLeft: number | null }
  | { kind: 'noAnswer' };

interface Answer<T> {
  data?: T | undefined;
  error?: unknown;
  response: Response;
}

async function outcome<T>(send: () => Promise<Answer<T>>): Promise<Outcome<T>> {
  let answer: Answer<T>;
  try {
    answer = await send();
  } catch {
    return { kind: 'noAnswer' };
  }
  if (answer.response.ok) return { kind: 'ok', value: answer.data as T };
  const error = (answer.error as { error?: Schemas['ErrorBody'] } | undefined)?.error;
  if (answer.response.status >= 500 || !error) return { kind: 'noAnswer' };
  return {
    kind: 'refused',
    status: answer.response.status,
    code: error.code,
    attemptsLeft: error.attemptsLeft ?? null,
  };
}

type Api = ReturnType<typeof useShell>['shell']['api'];

export interface ScreenChoice {
  name: string;
  showBy: ShowBy;
  ids: string[];
}

/** `memberIds` with doctors, `roomIds` with rooms; the other list absent (the contract). */
const selection = ({ showBy, ids }: ScreenChoice) =>
  showBy === 'doctor' ? { showBy, memberIds: ids } : { showBy, roomIds: ids };

export const setupWrites = (api: Api) => ({
  saveDoctor: (
    branchId: string,
    memberId: string,
    body: Schemas['UpdateQueueDoctorSettingRequest'],
  ) =>
    outcome(() =>
      api.PATCH('/queue/settings/doctors/{memberId}', {
        params: { path: { memberId }, query: { branchId } },
        body,
      }),
    ),
  saveBranch: (branchId: string, body: Schemas['UpdateQueueBranchSettingsRequest']) =>
    outcome(() =>
      api.PATCH('/queue/settings/branch/{branchId}', { params: { path: { branchId } }, body }),
    ),
  createScreen: (branchId: string, choice: ScreenChoice) =>
    outcome(() =>
      api.POST('/queue/screens', {
        body: { branchId, name: choice.name, ...selection(choice) },
      }),
    ),
  updateScreen: (id: string, choice: ScreenChoice, expectedUpdatedAt: string) =>
    outcome(() =>
      api.PATCH('/queue/screens/{id}', {
        params: { path: { id } },
        body: { name: choice.name, ...selection(choice), expectedUpdatedAt },
      }),
    ),
  pair: (id: string, code: string) =>
    outcome(() =>
      api.POST('/queue/screens/{id}/pair', { params: { path: { id } }, body: { code } }),
    ),
  revoke: (id: string) =>
    outcome(() => api.POST('/queue/screens/{id}/revoke', { params: { path: { id } } })),
  /** «اختبار» on the TV; with `sound` the chime and «الرقم واحد» too (A-10-04). */
  test: (id: string, sound = false) =>
    outcome(() =>
      api.POST('/queue/screens/{id}/test', {
        params: { path: { id } },
        body: sound ? { sound: true } : {},
      }),
    ),
});

export type SetupWrites = ReturnType<typeof setupWrites>;
