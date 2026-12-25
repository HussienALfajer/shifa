// The live channel of a patient's turns (spec A-11b criteria 16, 19; ADR-0015, ADR-0063; slice A-11b-04): the
// app's connection token (HS256, 5 minutes, `channels` the queues it has a turn in today, subscribed
// by the server alone). A signal says only that the queue moved; the app reads its own turn again.
// Without Centrifugo the token answers 503 `realtime_unavailable`, and the app polls.
import { Inject, Injectable } from '@nestjs/common';
import { type PatientRealtimeToken, REALTIME_RULES, TurnSignal } from '@shifa/contracts';
import { chartLink, realtimeOutbox, type Tx } from '@shifa/db';
import { isNull } from 'drizzle-orm';
import { ApiError } from '../../platform/errors.ts';
import { addAppNews, dropAppNews } from './app-news.ts';
import { REALTIME_CONFIG, type RealtimeConfig } from './config.ts';
import { noteWritten } from './signal.ts';
import { signJwt } from './token.ts';

/** Of a doctor's shift today: `turn:<tenant>:<queue>`. */
const turnChannel = (tenantId: string, queueId: string): string => `turn:${tenantId}:${queueId}`;

/** In the transaction of what moved the queue: to the apps that are open, and to the news. */
export async function turnMoved(
  tx: Tx,
  of: { tenantId: string; queueId: string; now: Date },
): Promise<void> {
  const { tenantId, queueId, now } = of;
  if (!(await hasFollowers(tx))) return;
  await tx.insert(realtimeOutbox).values({
    tenantId,
    channel: turnChannel(tenantId, queueId),
    payload: TurnSignal.parse({ kind: 'turn' }),
  });
  noteWritten();
  await addAppNews(tx, { tenantId, kind: 'turn', accountId: null, queueId, now });
}

/** «تفضّل», that it is over, or that it goes on again, for the phones that follow the appointment. */
export async function turnNews(
  tx: Tx,
  of: {
    tenantId: string;
    kind: 'turn_called' | 'turn_over' | 'turn_back';
    appointmentId: string;
    now: Date;
  },
): Promise<void> {
  if (await hasFollowers(tx)) await addAppNews(tx, { ...of, accountId: null });
}

/** The leave changed: what was to be said at its end is not. */
export const dropTurnBack = (tx: Tx, appointmentId: string): Promise<void> =>
  dropAppNews(tx, 'turn_back', appointmentId);

/** Some account is linked in this clinic: a clinic without the app writes nothing for it. */
export async function hasFollowers(tx: Tx): Promise<boolean> {
  const rows = await tx
    .select({ id: chartLink.id })
    .from(chartLink)
    .where(isNull(chartLink.endedAt))
    .limit(1);
  return rows.length > 0;
}

@Injectable()
export class TurnChannels {
  constructor(@Inject(REALTIME_CONFIG) private readonly config: RealtimeConfig | null) {}

  /** 503 before anything is read. */
  assertOn(): void {
    if (!this.config) throw new ApiError(503, 'realtime_unavailable');
  }

  token(
    accountId: string,
    queues: readonly { tenantId: string; queueId: string }[],
  ): PatientRealtimeToken {
    if (!this.config) throw new ApiError(503, 'realtime_unavailable');
    const channels = [...new Set(queues.map((q) => turnChannel(q.tenantId, q.queueId)))];
    const iat = Math.floor(Date.now() / 1000);
    const exp = iat + REALTIME_RULES.tokenSeconds;
    const sub = `patient:${accountId}`;
    return {
      token: signJwt(this.config.tokenSecret, { sub, iat, exp, channels }),
      expiresAt: new Date(exp * 1000).toISOString(),
      channels,
      url: this.config.wsPath,
    };
  }
}
