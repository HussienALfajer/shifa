// «صندوقي»'s writes (slice A-06-12; screen contract rows «صندوقي»; spec A-06 criteria 22–24):
// open with a float, an expense, a safe deposit, a float adjustment and the blind count, each
// through `sendBilling`. Online only (criterion 27). After a write the own session and the context
// are read again (their key starts with the clinic, so a switch drops them). The count carries a
// `commandId` kept until it is answered, so a retry after a lost answer is the same count.
import type { Schemas } from '@shifa/api-client-ts';
import type { QueryClient } from '@tanstack/react-query';
import type { ShellClient } from '../../client.ts';
import { billingKey } from '../data.ts';
import { sendBilling } from '../errors.ts';

export type Session = Schemas['Session'];
export type SessionCurrency = Schemas['SessionCurrency'];
export type SessionMovement = Schemas['SessionMovement'];
export type CountCurrencyInput = Schemas['CountCurrencyInput'];
type Api = ShellClient['api'];

interface Wire {
  currency: 'SYP' | 'TRY' | 'USD';
  minor: string;
}

export function drawerWrites(api: Api) {
  const id = (sessionId: string) => ({ params: { path: { id: sessionId } } });
  return {
    open: (branchId: string, float: Wire[]) =>
      sendBilling(() => api.POST('/billing/sessions', { body: { branchId, float } })),
    expense: (
      sessionId: string,
      body: {
        currency: Wire['currency'];
        amount: string;
        categoryId: string;
        note?: string;
        photoFileId?: string;
      },
    ) => sendBilling(() => api.POST('/billing/sessions/{id}/expenses', { ...id(sessionId), body })),
    /** The photo of an expense's paper, attached later (A-07-14). */
    photo: (movementId: string, fileId: string) =>
      sendBilling(() =>
        api.PUT('/billing/movements/{id}/photo', { ...id(movementId), body: { fileId } }),
      ),
    /** A link that opens it: one audit row each. */
    photoLink: (movementId: string) =>
      sendBilling(() => api.POST('/billing/movements/{id}/photo/link', id(movementId))),
    safe: (
      sessionId: string,
      body: { currency: Wire['currency']; amount: string; note?: string },
    ) =>
      sendBilling(() =>
        api.POST('/billing/sessions/{id}/safe-deposits', { ...id(sessionId), body }),
      ),
    adjust: (
      sessionId: string,
      body: { currency: Wire['currency']; amount: string; note: string },
    ) =>
      sendBilling(() =>
        api.POST('/billing/sessions/{id}/float-adjustments', { ...id(sessionId), body }),
      ),
    count: (sessionId: string, commandId: string, counts: CountCurrencyInput[]) =>
      sendBilling(() =>
        api.POST('/billing/sessions/{id}/count', {
          ...id(sessionId),
          body: { commandId, counts },
        }),
      ),
  };
}

/** The own session, the context (its `session`) and «الصناديق» are read again. */
export function settleDrawer(queryClient: QueryClient, tenantId: string): Promise<void> {
  return queryClient.invalidateQueries({
    predicate: (q) => {
      const key = q.queryKey;
      const [a, b, c, d] = key;
      const base = billingKey(tenantId);
      if (a !== base[0] || b !== base[1] || c !== base[2]) return false;
      return d === 'sessions' || d === 'context';
    },
  });
}
