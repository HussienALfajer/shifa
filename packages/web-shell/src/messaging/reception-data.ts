// Reception's reads and commands of the messages (slice A-09-06; the screen contract's rows of «رسائل
// بانتظار الإرسال», «متابعات لم تُحجز», «ردود المرضى» and «الإشعارات»). Keys and URLs carry ids and a
// filter only; names, phones and texts live in the answers and in component state.
import type { Schemas } from '@shifa/api-client-ts';
import { type QueryClient, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { BACKGROUND } from '../background.ts';
import { useShell } from '../providers.tsx';
import type { SessionView } from '../session.ts';
import { messagingKey, QUIET, useStillThisClinic } from './data.ts';

export type Task = Schemas['Task'];
export type TaskList = Schemas['TaskList'];
export type TaskFilter = NonNullable<Schemas['TaskFilter']>;
export type FollowUp = Schemas['UnbookedFollowUp'];
export type FollowUpsReminded = Schemas['FollowUpsReminded'];
export type Reply = Schemas['Reply'];
export type Notice = Schemas['Notice'];
export type MessageHead = Schemas['MessageHead'];

const EVERY = null as string | null;

export const tasksKey = (tenantId: string) => [...messagingKey(tenantId), 'tasks'] as const;
export const taskCountKey = (tenantId: string, branchId: string) =>
  [...messagingKey(tenantId), 'task-count', branchId] as const;
export const followUpsKey = (tenantId: string) =>
  [...messagingKey(tenantId), 'follow-ups'] as const;
export const repliesKey = (tenantId: string) => [...messagingKey(tenantId), 'replies'] as const;
export const noticesKey = (tenantId: string, userId: string) =>
  [...messagingKey(tenantId), 'notices', userId] as const;
export const historyKey = (tenantId: string) => [...messagingKey(tenantId), 'history'] as const;

/**
 * After a command: what it may have changed is read again. «الرسائل» of an open chart only when a
 * message was sent or answered from it, and never an opened text: each such read is audited.
 */
export function rereadMessaging(queryClient: QueryClient, tenantId: string, history = false): void {
  const keys = [tasksKey, followUpsKey, repliesKey, ...(history ? [historyKey] : [])];
  for (const key of keys) void queryClient.invalidateQueries({ queryKey: key(tenantId) });
  for (const name of ['task-count', 'notices', 'delay-audience']) {
    void queryClient.invalidateQueries({ queryKey: [...messagingKey(tenantId), name] });
  }
}

/** Who sends messages: the list, the follow-ups and the replies are theirs. */
export const sendsMessages = (session: SessionView | undefined) =>
  session?.permissions.includes('messages.send') === true;

const NOTIFIED = ['clinic.settings.manage', 'appointments.view', 'booking.requests.decide'];

/** The notices are of who sends messages, of the clinic's owner, and since A-11a-04 of who sees online
 * bookings and of doctors for their own verification (the server decides again). */
export const hasNotices = (session: SessionView | undefined) =>
  session?.support === null &&
  (sendsMessages(session) ||
    NOTIFIED.some((key) => session.permissions.includes(key)) ||
    session.roles.some((r) => r.role === 'doctor'));

const from = (cursor: string | null) => (cursor === null ? {} : { cursor });

export function useTasks(tenantId: string, branchId: string | null, filter: TaskFilter) {
  const { shell } = useShell();
  return useInfiniteQuery({
    queryKey: [...tasksKey(tenantId), branchId, filter],
    queryFn: async ({ pageParam }): Promise<TaskList> => {
      const query = { branchId: branchId ?? '', filter, ...from(pageParam) };
      const { data } = await shell.api.GET('/messaging/tasks', { params: { query } });
      if (!data) throw new Error('GET /messaging/tasks failed');
      return data;
    },
    initialPageParam: EVERY,
    getNextPageParam: (last) => last.nextCursor,
    enabled: branchId !== null && tenantId !== '',
    ...QUIET,
  });
}

export function useTaskCount(tenantId: string, branchId: string | null, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: taskCountKey(tenantId, branchId ?? ''),
    queryFn: async () => {
      const { data } = await shell.api.GET('/messaging/tasks/count', {
        params: { query: { branchId: branchId ?? '' }, header: BACKGROUND },
      });
      if (!data) throw new Error('GET /messaging/tasks/count failed');
      return data;
    },
    enabled: enabled && branchId !== null && tenantId !== '',
    ...QUIET,
    // The frame is drawn again on every page.
    staleTime: 10_000,
  });
}

export function useFollowUps(tenantId: string, branchId: string | null, enabled: boolean) {
  const { shell } = useShell();
  return useInfiniteQuery({
    queryKey: [...followUpsKey(tenantId), branchId],
    queryFn: async ({ pageParam }) => {
      const query = { branchId: branchId ?? '', ...from(pageParam) };
      const { data } = await shell.api.GET('/messaging/follow-ups', { params: { query } });
      if (!data) throw new Error('GET /messaging/follow-ups failed');
      return data;
    },
    initialPageParam: EVERY,
    getNextPageParam: (last) => last.nextCursor,
    enabled: enabled && branchId !== null && tenantId !== '',
    ...QUIET,
  });
}

export function useReplies(tenantId: string, branchId: string | null, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...repliesKey(tenantId), branchId],
    queryFn: async (): Promise<Reply[]> => {
      const { data } = await shell.api.GET('/messaging/replies', {
        params: { query: { branchId: branchId ?? '' } },
      });
      if (!data) throw new Error('GET /messaging/replies failed');
      return data.items;
    },
    enabled: enabled && branchId !== null && tenantId !== '',
    ...QUIET,
  });
}

export function useNoticeCount(tenantId: string, userId: string, enabled: boolean) {
  const { shell } = useShell();
  const stillThisClinic = useStillThisClinic(tenantId);
  return useQuery({
    queryKey: [...noticesKey(tenantId, userId), 'count'],
    queryFn: async () => {
      const { data } = await shell.api.GET('/me/notices/count', {
        params: { header: BACKGROUND },
      });
      if (!data) throw new Error('GET /me/notices/count failed');
      if (!(await stillThisClinic())) throw new Error('the answer may be of another clinic');
      return data;
    },
    enabled: enabled && tenantId !== '',
    ...QUIET,
    staleTime: 10_000,
  });
}

export function useNotices(tenantId: string, userId: string) {
  const { shell } = useShell();
  const stillThisClinic = useStillThisClinic(tenantId);
  return useInfiniteQuery({
    queryKey: [...noticesKey(tenantId, userId), 'list'],
    queryFn: async ({ pageParam }) => {
      const { data } = await shell.api.GET('/me/notices', {
        params: { query: from(pageParam) },
      });
      if (!data) throw new Error('GET /me/notices failed');
      if (!(await stillThisClinic())) throw new Error('the answer may be of another clinic');
      return data;
    },
    initialPageParam: EVERY,
    getNextPageParam: (last) => last.nextCursor,
    ...QUIET,
  });
}

type Api = ReturnType<typeof useShell>['shell']['api'];

const at = (id: string) => ({ params: { path: { id } } });

/** One task's commands, for `useCommand().send`. */
export const taskCalls = (api: Api, task: Pick<Task, 'id' | 'version'>) => ({
  take: (takeOver: boolean) => () =>
    api.PUT('/messaging/tasks/{id}/taken', {
      ...at(task.id),
      body: { expectVersion: task.version, ...(takeOver ? { takeOver } : {}) },
    }),
  release: () => api.DELETE('/messaging/tasks/{id}/taken', at(task.id)),
  done: (way: 'whatsapp' | 'call') => (commandId: string) =>
    api.POST('/messaging/tasks/{id}/done', { ...at(task.id), body: { commandId, way } }),
  dismiss: (commandId: string) =>
    api.POST('/messaging/tasks/{id}/dismiss', { ...at(task.id), body: { commandId } }),
  reopen: (commandId: string) =>
    api.POST('/messaging/tasks/{id}/reopen', { ...at(task.id), body: { commandId } }),
});
