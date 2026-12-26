// What a moving queue means for those who follow it (spec A-11b criteria 16, 17, 46; slice A-11b-04): the
// phones with the live turn open look again, whoever is now as near as they asked is told once for
// that distance, and whoever said how far away they are is told when to leave. Read in the clinic's
// transaction; what is to be told becomes news of one account, sent by news-sender.ts.
import { appointment, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { appDay } from '../clinical/index.ts';
import type { AccountPushes, AccountReach } from '../patient-account/index.ts';
import {
  alertRows,
  leaveAtOf,
  leaveTold,
  leaveWatchers,
  type MovedQueue,
  movedQueue,
  myTurn,
  nearTold,
} from '../queue/index.ts';
import { addAppNews } from '../realtime/index.ts';
import { type Follower, followersOf, heardBy } from './followers.ts';

const MINUTE = 60_000;
/** Appointments looked at for their time to leave, in one clinic at once. */
const WATCHED = 200;

export interface NewsIn {
  tx: Tx;
  tenantId: string;
  now: Date;
}
type Reach = ReadonlyMap<string, AccountReach>;
/** To do once the transaction holds. */
export type Later = () => void;

/** The queues that moved since the last look. */
export async function queuesMoved(
  { tx, tenantId, now }: NewsIn,
  queueIds: ReadonlySet<string>,
  pushes: AccountPushes,
): Promise<Later[]> {
  const later: Later[] = [];
  for (const queueId of queueIds) {
    const queue = await movedQueue(tx, tenantId, queueId, now);
    if (!queue) continue;
    const ids = queue.coming.map((c) => c.row.id);
    const followers = await followersOf(tx, ids);
    if (followers.size === 0) continue;
    const accounts = [...followers.values()].flat().map((f) => f.accountId);
    const reach = await pushes.reach(accounts);
    for (const [appointmentId, of] of followers) {
      const devices = of.flatMap((f) =>
        heardBy(reach.get(f.accountId)?.devices ?? [], tenantId, f.sessionId),
      );
      later.push(() => {
        pushes.hint(
          devices.filter((d) => d.liveTurn),
          'turn',
          {
            subject: `live_${appointmentId}`,
            endsAt: new Date(now.getTime() + 2 * MINUTE),
            appointmentId,
          },
        );
      });
    }
    if (queue.isRunning) await tellNear({ tx, tenantId, now }, queue, followers, reach);
  }
  return later;
}

/** «اقترب دورك»: once for each distance, to who is waiting or took a number and is not there yet. */
async function tellNear(
  { tx, tenantId, now }: NewsIn,
  { coming, until }: MovedQueue,
  followers: ReadonlyMap<string, Follower[]>,
  reach: Reach,
): Promise<void> {
  const { nearDefault } = await appDay(tx);
  const rows = await alertRows(tx, [...followers.keys()]);
  for (const { row, ahead } of coming) {
    if (ahead === null) continue;
    for (const { accountId } of followers.get(row.id) ?? []) {
      const account = reach.get(accountId);
      if (!account) continue;
      const own = rows.find((r) => r.appointmentId === row.id && r.accountId === accountId);
      // An account's zero is «off».
      const chosen = (n: number | null) => (n === 0 ? null : n);
      const near = own ? own.near : chosen(account.near ?? nearDefault);
      if (near === null || ahead > near || own?.nearTold === near) continue;
      const travelMinutes = own ? own.travelMinutes : chosen(account.travel);
      const of = { tenantId, appointmentId: row.id, accountId, until };
      await nearTold(tx, of, { near, travelMinutes });
      await addAppNews(tx, {
        tenantId,
        kind: 'turn_near',
        accountId,
        appointmentId: row.id,
        ahead,
        now,
      });
    }
  }
}

/** «متى أنطلق؟»: the time to leave came, by the doctor's delay as it stands now. */
export async function timesToLeave({ tx, tenantId, now }: NewsIn): Promise<void> {
  for (const watch of await leaveWatchers(tx, now, WATCHED)) {
    const { appointmentId, accountId, travelMinutes } = watch;
    const [row] = await tx.select().from(appointment).where(eq(appointment.id, appointmentId));
    const turn = row && (await myTurn(tx, tenantId, row, now));
    // Its day has not come by the branch's clock.
    if (!turn) continue;
    if (turn.state === 'day_off' || turn.state === 'stopped') continue;
    const leaveAt = leaveAtOf(turn, travelMinutes);
    if (leaveAt !== null && leaveAt > now) continue;
    await leaveTold(tx, watch, now);
    if (leaveAt === null) continue;
    await addAppNews(tx, { tenantId, kind: 'leave_now', accountId, appointmentId, now });
  }
}
