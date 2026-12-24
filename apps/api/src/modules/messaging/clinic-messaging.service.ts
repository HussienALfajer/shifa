// A clinic's messaging as the super admin sees it, and the stop of its sending (spec A-09 criteria
// 31, 46; PLT-16, PLT-17): states, times and integers on the shifa_platform pool, never a number, a
// text or a person. The reason of a stop is for the clinic's owner to read; the audit row says only
// that it was stopped.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  ClinicMessaging,
  ClinicMessagingStopped,
  StopClinicMessaging,
} from '@shifa/contracts';
import {
  clinicOptInCount,
  inTenantContext,
  messagingDaily,
  messagingStop,
  type PlatformDb,
  type PlatformTx,
  platformWhatsapp,
  tenant,
  whatsappSession,
} from '@shifa/db';
import { and, eq, gte } from 'drizzle-orm';
import { gatewayScope, type Principal, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { featureOn } from '../entitlements/index.ts';
import { addDays, damascusDay } from '../usage/index.ts';
import { MessageEngine } from './engine/engine.service.ts';
import { WHATSAPP_FEATURE } from './opt-ins.ts';
import { platformStop, saveSession, sessionRow } from './session-store.ts';
import { stateName } from './state.ts';
import { MESSAGING_PLATFORM_DB } from './tokens.ts';

const DAYS = 30;
const iso = (at: Date | null | undefined): string | null => at?.toISOString() ?? null;

/** The columns of a session the platform role may read: never the number. */
export const SESSION_FACTS = {
  tenantId: whatsappSession.tenantId,
  status: whatsappSession.status,
  statusAt: whatsappSession.statusAt,
  linkedAt: whatsappSession.linkedAt,
  lastSeenAt: whatsappSession.lastSeenAt,
  gatewayDownAt: whatsappSession.gatewayDownAt,
  pausedUntil: whatsappSession.pausedUntil,
  needsResume: whatsappSession.needsResume,
  causeAt: whatsappSession.causeAt,
};

/** Whether the clinic has the feature, read on the platform's pool. */
export const whatsappIncluded = (tx: PlatformTx, tenantId: string, now: Date): Promise<boolean> =>
  inTenantContext(tx, tenantId, (sp) => featureOn(sp, tenantId, WHATSAPP_FEATURE, now));

@Injectable()
export class ClinicMessagingAdmin {
  constructor(
    @Inject(MESSAGING_PLATFORM_DB) private readonly platformDb: PlatformDb,
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(MessageEngine) private readonly engine: MessageEngine,
  ) {}

  view(principal: Principal, rawId: string, requestId: string): Promise<ClinicMessaging> {
    const id = rawId.toLowerCase();
    return this.platformDb.withPlatformAdmin(
      { actorId: principal.userId, event: 'clinic.messaging_viewed', requestId, targetId: id },
      (tx) => this.#read(tx, id),
    );
  }

  async setStopped(
    principal: Principal,
    rawId: string,
    input: StopClinicMessaging,
    requestId: string,
  ): Promise<ClinicMessagingStopped> {
    const id = rawId.toLowerCase();
    const event = input.stopped ? 'clinic.messaging_stopped' : 'clinic.messaging_allowed';
    const messaging = await this.platformDb.withPlatformAdmin(
      { actorId: principal.userId, event, requestId, targetId: id },
      async (tx) => {
        const [clinic] = await tx.select({ id: tenant.id }).from(tenant).where(eq(tenant.id, id));
        if (!clinic) throw new NotFoundException();
        await this.#writeStop(tx, id, input);
        return this.#read(tx, id);
      },
    );
    return { messaging, movedToTasks: await this.tellClinic(id) };
  }

  async #writeStop(tx: PlatformTx, id: string, input: StopClinicMessaging): Promise<void> {
    const [row] = await tx
      .select()
      .from(messagingStop)
      .where(eq(messagingStop.tenantId, id))
      .for('update');
    // The same command again: written once.
    if (row?.commandId === input.commandId) return;
    if ((row?.version ?? 0) !== input.expectVersion) throw new ApiError(409, 'stale');
    // Allowed already, and never stopped: nothing to write.
    if (!row && !input.stopped) return;
    const set = {
      stopped: input.stopped,
      reason: input.stopped ? input.reason : null,
      changedAt: this.clock.now(),
      commandId: input.commandId,
      version: (row?.version ?? 0) + 1,
    };
    const written = row
      ? await tx.update(messagingStop).set(set).where(eq(messagingStop.tenantId, id)).returning()
      : await tx
          .insert(messagingStop)
          .values({ tenantId: id, ...set })
          .onConflictDoNothing({ target: messagingStop.tenantId })
          .returning();
    if (written.length === 0) throw new ApiError(409, 'stale');
  }

  /**
   * The clinic's owners read their page again, and what waited becomes its members' tasks while
   * sending is stopped; how many. A clinic that never linked has nobody to tell.
   */
  tellClinic(tenantId: string): Promise<number> {
    return this.tenants.run(gatewayScope({ tenantId }), async (tx) => {
      const row = await sessionRow(tx, { lock: true });
      if (row) await saveSession(tx, row, {});
      if ((await platformStop(tx)) === null) return 0;
      return this.engine.handOver(tx, tenantId);
    });
  }

  async #read(tx: PlatformTx, id: string): Promise<ClinicMessaging> {
    const now = this.clock.now();
    const [clinic] = await tx.select({ id: tenant.id }).from(tenant).where(eq(tenant.id, id));
    if (!clinic) throw new NotFoundException();
    const [row] = await tx
      .select(SESSION_FACTS)
      .from(whatsappSession)
      .where(eq(whatsappSession.tenantId, id));
    const [stop] = await tx.select().from(messagingStop).where(eq(messagingStop.tenantId, id));
    const [all] = await tx
      .select({ stopped: platformWhatsapp.stoppedAll, at: platformWhatsapp.stopChangedAt })
      .from(platformWhatsapp);
    const included = await whatsappIncluded(tx, id, now);
    const stopped = stop?.stopped === true;
    const state = stateName(row ?? null, {
      included,
      stopped: stopped || all?.stopped === true,
      now,
    });
    const from = addDays(damascusDay(now), 1 - DAYS);
    const counted = await tx
      .select()
      .from(messagingDaily)
      .where(and(eq(messagingDaily.tenantId, id), gte(messagingDaily.day, from)));
    const byDay = new Map(counted.map((c) => [c.day, c]));
    const total = (what: 'warnings' | 'hidden') => counted.reduce((sum, c) => sum + c[what], 0);
    const since = () => {
      if (state === 'stopped_by_platform') return stopped ? stop.changedAt : all?.at;
      if (state === 'gateway_down') return row?.gatewayDownAt;
      if (state === 'paused' || state === 'awaiting_resume') return row?.causeAt;
      return state === 'linked' ? row?.linkedAt : row?.statusAt;
    };
    return {
      state,
      since: iso(since()),
      lastSeenAt: iso(row?.lastSeenAt),
      pausedUntil: row?.needsResume === true ? iso(row.pausedUntil) : null,
      warnings30d: total('warnings'),
      hiddenNumbers: total('hidden'),
      optIns: await clinicOptInCount(tx, id),
      days: Array.from({ length: DAYS }, (_, i) => {
        const date = addDays(from, i);
        const { sent = 0, failed = 0 } = byDay.get(date) ?? {};
        return { date, sent, failed };
      }),
      stopped,
      stopReason: stopped ? stop.reason : null,
      stoppedAt: stopped ? iso(stop.changedAt) : null,
      version: stop?.version ?? 0,
    };
  }
}
