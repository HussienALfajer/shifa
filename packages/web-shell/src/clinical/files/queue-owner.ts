// Whose session answers now (slice A-07-14): a clinic switched, or another member signed in, in another
// tab changes every tab's session, and this one hears of it only when it is looked at. The queue asks
// before a file begins and before it believes a refusal: under another session a file of its own is
// «not found», and one sent would join the wrong clinic or carry the wrong member's name.
import type { ShellClient } from '../../client.ts';
import type { QueueOwner } from './queue-store.ts';

/** Null when the session is still `owner`'s; otherwise why nothing is sent now. Files are kept. */
export async function notTheirs(
  api: ShellClient['api'],
  owner: QueueOwner,
): Promise<{ kind: 'signedOut' } | { kind: 'lost' } | null> {
  try {
    const { data, response } = await api.GET('/auth/session');
    // In a patient's hands (B-02-09) it is theirs still, and names no clinic until it comes back.
    if (data?.withPatient === true) return { kind: 'lost' };
    if (data)
      return data.tenantId === owner.tenantId && data.userId === owner.userId
        ? null
        : { kind: 'signedOut' };
    return { kind: response.status === 401 ? 'signedOut' : 'lost' };
  } catch {
    return { kind: 'lost' };
  }
}
