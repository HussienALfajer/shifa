// «الصناديق»'s reads and writes (slice A-06-12; screen contract rows «الصناديق»; spec A-06
// criteria 24, 26; gaps 40, 41): the branch day (`GET /billing/sessions?branchId=&date=`), the
// approval and the recount of a difference above the threshold (a note each), and the reminder
// to close a session left open past its day. Writes go through `sendBilling`; after one the day,
// the own session and the context are read again (`settleDrawer`).
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery } from '@tanstack/react-query';
import type { ShellClient } from '../../client.ts';
import { useShell } from '../../providers.tsx';
import { billingKey, QUIET } from '../data.ts';
import { sendBilling } from '../errors.ts';

export type SessionDay = Schemas['SessionDay'];
export type SessionDayCurrency = Schemas['SessionDayCurrency'];
type Api = ShellClient['api'];

export function useSessionDay(tenantId: string, branchId: string, date: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...billingKey(tenantId), 'sessions', 'day', branchId, date],
    queryFn: async (): Promise<SessionDay> => {
      const { data } = await shell.api.GET('/billing/sessions', {
        params: { query: { branchId, date } },
      });
      if (!data) throw new Error('GET /billing/sessions failed');
      return data;
    },
    enabled,
    staleTime: 0,
    ...QUIET,
  });
}

export function sessionWrites(api: Api) {
  const id = (sessionId: string) => ({ params: { path: { id: sessionId } } });
  return {
    approve: (sessionId: string, note: string) =>
      sendBilling(() =>
        api.POST('/billing/sessions/{id}/approve', { ...id(sessionId), body: { note } }),
      ),
    recount: (sessionId: string, note: string) =>
      sendBilling(() =>
        api.POST('/billing/sessions/{id}/recount', { ...id(sessionId), body: { note } }),
      ),
    remind: (sessionId: string) =>
      sendBilling(() => api.POST('/billing/sessions/{id}/remind', id(sessionId))),
  };
}
