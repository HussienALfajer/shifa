// The platform's number and the stop of all sending (spec A-09 criteria 31, 46, 58): linked,
// unlinked and stopped by a super admin on the shifa_platform pool, each audited. The QR is read on
// the auth path like every state of that number, so a page that asks for it every few seconds
// writes no audit row for each. Stopping every clinic's sending leaves phone verification working.
import { Inject, Injectable } from '@nestjs/common';
import {
  type LinkPlatformNumber,
  maskPhone,
  type PlatformMessaging,
  type StopAllMessaging,
  type WhatsAppQr,
} from '@shifa/contracts';
import {
  messagesWaitingCount,
  messagingDaily,
  messagingStop,
  type PlatformDb,
  type PlatformEvent,
  type PlatformTx,
  phoneProof,
  platformInbound,
  platformWhatsapp,
  tenant,
  whatsappSession,
} from '@shifa/db';
import { and, eq, ne, sql, sum } from 'drizzle-orm';
import type { Principal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { PlatformNumber } from '../identity/index.ts';
import { damascusDay } from '../usage/index.ts';
import { Background } from './background.ts';
import {
  ClinicMessagingAdmin,
  SESSION_FACTS,
  whatsappIncluded,
} from './clinic-messaging.service.ts';
import { PLATFORM_SESSION, WhatsAppGateway } from './gateway.ts';
import { linkingQr } from './qr.ts';
import { SessionRemoval } from './removal.ts';
import { stateName, unseenDays } from './state.ts';
import { GATEWAY, MESSAGING_PLATFORM_DB } from './tokens.ts';

type PlatformRow = typeof platformWhatsapp.$inferSelect;
type Attention = PlatformMessaging['attention'][number];

const NOT_LINKED = {
  status: 'not_linked',
  numberE164: null,
  scanStartedAt: null,
  linkedAt: null,
  lastSeenAt: null,
  gatewayDownAt: null,
  removalOwed: true,
} as const;

const iso = (at: Date | null | undefined): string | null => at?.toISOString() ?? null;

@Injectable()
export class PlatformMessagingAdmin {
  constructor(
    @Inject(MESSAGING_PLATFORM_DB) private readonly platformDb: PlatformDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(GATEWAY) private readonly gateway: WhatsAppGateway | null,
    @Inject(PlatformNumber) private readonly number: PlatformNumber,
    @Inject(ClinicMessagingAdmin) private readonly clinics: ClinicMessagingAdmin,
    @Inject(Background) private readonly background: Background,
    @Inject(SessionRemoval) private readonly removal: SessionRemoval,
  ) {}

  #run<T>(
    principal: Principal,
    event: PlatformEvent,
    requestId: string,
    fn: (tx: PlatformTx) => Promise<T>,
  ): Promise<T> {
    return this.platformDb.withPlatformAdmin({ actorId: principal.userId, event, requestId }, fn);
  }

  view(principal: Principal, requestId: string): Promise<PlatformMessaging> {
    return this.#run(principal, 'platform.messaging_viewed', requestId, async (tx) => {
      const now = this.clock.now();
      const [row] = await tx.select().from(platformWhatsapp);
      const sessions = await tx
        .select({
          ...SESSION_FACTS,
          name: tenant.name,
          clinicStatus: tenant.status,
          stopped: messagingStop.stopped,
        })
        .from(whatsappSession)
        .innerJoin(tenant, eq(tenant.id, whatsappSession.tenantId))
        .leftJoin(messagingStop, eq(messagingStop.tenantId, whatsappSession.tenantId))
        .where(ne(whatsappSession.status, 'not_linked'));
      const attention: Attention[] = [];
      for (const s of sessions) {
        if (s.clinicStatus === 'suspended' || s.stopped === true) continue;
        const entries = attentionOf(s, now);
        // A clinic whose plan lost the feature sends nothing: nobody has to look at it.
        if (entries.length > 0 && (await whatsappIncluded(tx, s.tenantId, now))) {
          attention.push(...entries);
        }
      }
      attention.sort((a, b) => a.since.localeCompare(b.since));
      const [sending] = await tx
        .select({ sent: sum(messagingDaily.sent), failed: sum(messagingDaily.failed) })
        .from(messagingDaily)
        .where(eq(messagingDaily.day, damascusDay(now)));
      return {
        number: { ...numberState(row), today: await today(tx, now) },
        clinics: {
          linked: sessions.filter((s) => s.status === 'linked').length,
          sentToday: Number(sending?.sent ?? 0),
          failedToday: Number(sending?.failed ?? 0),
        },
        attention,
        stoppedAll: {
          stopped: row?.stoppedAll ?? false,
          reason: row?.stopReason ?? null,
          at: iso(row?.stopChangedAt),
        },
        waiting: await messagesWaitingCount(tx, now),
      };
    });
  }

  async link(
    principal: Principal,
    _input: LinkPlatformNumber,
    requestId: string,
  ): Promise<PlatformMessaging> {
    const { gateway } = this;
    if (gateway === null || (await gateway.info('platform', PLATFORM_SESSION)).kind === 'down') {
      throw new ApiError(503, 'gateway_down');
    }
    const now = this.clock.now();
    await this.#run(principal, 'platform.whatsapp_linking', requestId, async (tx) => {
      await tx
        .insert(platformWhatsapp)
        .values({ statusAt: now })
        .onConflictDoNothing({ target: platformWhatsapp.id });
      const [row] = await tx.select().from(platformWhatsapp).for('update');
      if (!row) throw new Error('platform number not found');
      if (row.status === 'linked') throw new ApiError(409, 'already_linked');
      await tx
        .update(platformWhatsapp)
        .set({
          ...NOT_LINKED,
          status: 'scanning',
          statusAt: now,
          scanStartedAt: now,
          // Until the start has removed any earlier session, that one's events are not ours.
          removalOwed: true,
          updatedAt: now,
        })
        .where(eq(platformWhatsapp.id, row.id));
    });
    const fresh = await gateway.startFresh('platform', PLATFORM_SESSION);
    await this.number.change((row) => {
      if (row.status !== 'scanning' || row.statusAt.getTime() !== now.getTime()) return null;
      const statusAt = this.clock.now();
      return fresh
        ? { statusAt, removalOwed: false }
        : { status: 'not_linked', statusAt, removalOwed: true };
    });
    if (!fresh) throw new ApiError(503, 'gateway_down');
    return this.view(principal, requestId);
  }

  async unlink(principal: Principal, requestId: string): Promise<PlatformMessaging> {
    const now = this.clock.now();
    await this.#run(principal, 'platform.whatsapp_unlinked', requestId, async (tx) => {
      await tx.update(platformWhatsapp).set({ ...NOT_LINKED, statusAt: now, updatedAt: now });
    });
    await this.removal.platform();
    return this.view(principal, requestId);
  }

  async qr(): Promise<WhatsAppQr> {
    return linkingQr(
      this.gateway,
      { container: 'platform', session: PLATFORM_SESSION, link: await this.number.read() },
      this.clock.now(),
    );
  }

  async setStoppedAll(
    principal: Principal,
    input: StopAllMessaging,
    requestId: string,
  ): Promise<PlatformMessaging> {
    const event = input.stopped ? 'platform.messaging_stopped' : 'platform.messaging_allowed';
    const changed = await this.#run(principal, event, requestId, async (tx) => {
      if (input.stopped) {
        await tx
          .insert(platformWhatsapp)
          .values({ statusAt: this.clock.now() })
          .onConflictDoNothing({ target: platformWhatsapp.id });
      }
      const [row] = await tx.select().from(platformWhatsapp).for('update');
      // The same command again, or nothing was ever stopped.
      if (!row || row.stopCommandId === input.commandId) return false;
      await tx
        .update(platformWhatsapp)
        .set({
          stoppedAll: input.stopped,
          stopReason: input.reason,
          stopChangedAt: this.clock.now(),
          stopCommandId: input.commandId,
          updatedAt: this.clock.now(),
        })
        .where(eq(platformWhatsapp.id, row.id));
      return true;
    });
    if (changed) await this.#tellClinics(principal, requestId);
    return this.view(principal, requestId);
  }

  /** Every linked clinic's owners read their page again, after the answer. */
  async #tellClinics(principal: Principal, requestId: string): Promise<void> {
    const linked = await this.#run(principal, 'platform.messaging_viewed', requestId, (tx) =>
      tx
        .select({ id: whatsappSession.tenantId })
        .from(whatsappSession)
        .where(ne(whatsappSession.status, 'not_linked')),
    );
    for (const { id } of linked) this.background.run(id, () => this.clinics.tellClinic(id));
  }
}

function numberState(row: PlatformRow | undefined) {
  const status = row?.status ?? 'not_linked';
  const down = status === 'linked' && iso(row?.gatewayDownAt) !== null;
  return {
    state: down ? ('gateway_down' as const) : status,
    phoneMasked: row?.numberE164 ? maskPhone(row.numberE164) : null,
    lastSeenAt: iso(row?.lastSeenAt),
  };
}

/** Why a clinic needs someone to look (criterion 58); nothing for one that works. */
function attentionOf(
  s: { [K in keyof typeof SESSION_FACTS]: (typeof whatsappSession.$inferSelect)[K] } & {
    name: string;
  },
  now: Date,
): Attention[] {
  const state = stateName(s, { included: true, stopped: false, now });
  const entry = (as: Attention['state'], since: Date | null): Attention[] => [
    { clinicId: s.tenantId, name: s.name, state: as, since: (since ?? s.statusAt).toISOString() },
  ];
  if (state === 'paused' || state === 'awaiting_resume') return entry(state, s.causeAt);
  if (state === 'unlinked_by_phone') return entry(state, s.statusAt);
  if (state === 'gateway_down') return entry(state, s.gatewayDownAt);
  return unseenDays(s, now) === null ? [] : entry('unseen', s.lastSeenAt ?? s.linkedAt);
}

/** The platform number's day in Damascus: integers from columns that hold no hash. */
async function today(tx: PlatformTx, now: Date): Promise<PlatformMessaging['number']['today']> {
  const day = damascusDay(now);
  const on = (column: unknown) =>
    sql`(${column} at time zone 'Asia/Damascus')::date = ${day}::date`;
  const [proofs] = await tx
    .select({
      verified: sql<number>`(count(*) filter (where ${on(phoneProof.verifiedAt)}))::integer`,
      incomplete: sql<number>`(count(*) filter (where ${and(
        on(phoneProof.createdAt),
        ne(phoneProof.state, 'verified'),
        sql`${phoneProof.expiresAt} <= ${now.toISOString()}::timestamptz`,
      )}))::integer`,
    })
    .from(phoneProof);
  const [inbound] = await tx
    .select({ hidden: sql<number>`count(*)::integer` })
    .from(platformInbound)
    .where(and(eq(platformInbound.hidden, true), on(platformInbound.receivedAt)));
  return {
    verified: proofs?.verified ?? 0,
    incomplete: proofs?.incomplete ?? 0,
    hidden: inbound?.hidden ?? 0,
  };
}
