// The pull (slice A-05-13; contract rows "Keep today on the device" and "Changes since"): a
// snapshot when the store is empty or was cut to what waits, holds another branch day, the server
// forgot the cursor (410 `cursor_too_old`) or a card's occurrence has ended (its next shift's card
// is due: backlog A-05-08 review 4); otherwise the changes since the cursor, asked again at once
// while `more`. Another branch day is replaced only once the outbox is empty (yesterday's commands
// are sent first, to their own day). The answer says what happened; nothing here throws on a failed
// request.
import { todayIn } from '../appointments/time.ts';
import type { ShellClient } from '../client.ts';
import { isOutage } from '../deadline.ts';
import { applyChanges, type OfflineDb, outboxCount, putSnapshot, readMeta } from './store.ts';

export type Api = ShellClient['api'];

/**
 * `snapshot`/`changes`: the store is fresh; `kept`: another day waits for its outbox to empty;
 * `noAnswer`: no answer in time, or a 502, 503 or 504 (OD-242); `expired`: 401 (the store is
 * kept); `forbidden`: no `queue.offline`; `failed`: a server error.
 */
export type PullOutcome =
  | 'snapshot'
  | 'changes'
  | 'kept'
  | 'noAnswer'
  | 'expired'
  | 'forbidden'
  | 'failed';

type Answered<T> = { status: number; data: T | undefined } | 'noAnswer';

async function answer<T>(
  send: () => Promise<{ data?: T | undefined; response: Response }>,
): Promise<Answered<T>> {
  try {
    const { data, response } = await send();
    return { status: response.status, data };
  } catch {
    return 'noAnswer';
  }
}

function failure(status: number): PullOutcome {
  if (status === 401) return 'expired';
  if (status === 403 || status === 404) return 'forbidden';
  if (isOutage(status)) return 'noAnswer';
  return 'failed';
}

async function snapshot(api: Api, db: OfflineDb, branchId: string): Promise<PullOutcome> {
  const got = await answer(() => api.GET('/offline/snapshot', { params: { query: { branchId } } }));
  if (got === 'noAnswer') return 'noAnswer';
  if (got.status !== 200 || !got.data) return failure(got.status);
  await putSnapshot(db, got.data);
  return 'snapshot';
}

export async function pull(
  api: Api,
  db: OfflineDb,
  branchId: string,
  now: number = Date.now(),
): Promise<PullOutcome> {
  const meta = await readMeta(db);
  if (!meta) return snapshot(api, db, branchId);
  if (meta.date !== todayIn(meta.timeZone, now)) {
    if ((await outboxCount(db)) > 0) return 'kept';
    return snapshot(api, db, branchId);
  }
  if (meta.nextSnapshotAt !== null && now >= Date.parse(meta.nextSnapshotAt)) {
    return snapshot(api, db, branchId);
  }
  // Cut to what waits (`trimToOutbox`): the changes alone would leave the day empty.
  if ((await db.count('settings')) === 0) return snapshot(api, db, branchId);
  let since = meta.cursor;
  for (;;) {
    const got = await answer(() =>
      api.GET('/offline/changes', { params: { query: { branchId, since } } }),
    );
    if (got === 'noAnswer') return 'noAnswer';
    if (got.status === 410) return snapshot(api, db, branchId);
    if (got.status !== 200 || !got.data) return failure(got.status);
    await applyChanges(db, got.data);
    if (!got.data.more) return 'changes';
    since = got.data.cursor;
  }
}
