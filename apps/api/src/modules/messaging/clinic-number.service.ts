// «واتساب العيادة» for the clinic's owner (spec A-09 criteria 13, 14, 19, 34, 46; ADR-0036): accept
// the risk and link, stop linking, unlink, and resume after a warning. The clinic's row is written
// first and the gateway called after the commit, so no call holds it; a session given up while the
// gateway is away is removed by the health check, or by its own next event (removal.ts).
import { Inject, Injectable } from '@nestjs/common';
import type {
  LinkWhatsApp,
  WhatsAppQr,
  WhatsAppRisk,
  WhatsAppState,
  WhatsAppUnlinked,
} from '@shifa/contracts';
import { type Tx, whatsappRiskAcceptance, whatsappSession } from '@shifa/db';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { MessageEngine } from './engine/engine.service.ts';
import { sessionOf, WhatsAppGateway } from './gateway.ts';
import { inviteTo, linkedNumber } from './opt-ins.ts';
import { linkingQr } from './qr.ts';
import { SessionRemoval } from './removal.ts';
import { RISK } from './session-state.ts';
import {
  auditWhatsApp,
  platformStop,
  type SessionRow,
  type SessionSet,
  saveSession,
  sessionRow,
} from './session-store.ts';
import { clinicNameOf, readState } from './state.ts';
import { GATEWAY } from './tokens.ts';

/** A link given up: the gateway has yet to forget it (SessionRemoval). */
export const NOT_LINKED = {
  status: 'not_linked',
  numberE164: null,
  scanStartedAt: null,
  linkedAt: null,
  linkedBy: null,
  lastSeenAt: null,
  gatewayDownAt: null,
  warning: null,
  removalOwed: true,
} as const satisfies SessionSet;

@Injectable()
export class ClinicNumber {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(GATEWAY) private readonly gateway: WhatsAppGateway | null,
    @Inject(SessionRemoval) private readonly removal: SessionRemoval,
    @Inject(MessageEngine) private readonly engine: MessageEngine,
  ) {}

  read(scope: RequestScope, support: boolean): Promise<WhatsAppState> {
    return this.tenants.read(scope, (tx) =>
      readState(tx, scope.tenantId, this.clock.now(), { support }),
    );
  }

  risk(): WhatsAppRisk {
    return { version: RISK.version, points: [...RISK.points] };
  }

  /** What a patient writes to turn messages on: the poster and the card. */
  optInPoster(scope: RequestScope) {
    return this.tenants.run(scope, async (tx) => {
      const number = await linkedNumber(tx, scope.tenantId, this.clock.now());
      if (number === null) throw new ApiError(409, 'not_linked');
      return { ...inviteTo(number), clinicName: await clinicNameOf(tx, scope.tenantId) };
    });
  }

  async link(scope: RequestScope, input: LinkWhatsApp, requestId: string): Promise<WhatsAppState> {
    const { gateway } = this;
    const session = sessionOf(scope.tenantId);
    if (gateway === null) throw new ApiError(503, 'gateway_down');
    if (input.riskVersion !== RISK.version) throw new ApiError(409, 'risk_changed');
    // Asked before anything changes: a linked number is not given up for a gateway that is down.
    if ((await gateway.info('clinics', session)).kind === 'down') {
      throw new ApiError(503, 'gateway_down');
    }
    const started = await this.tenants.run(scope, async (tx) => {
      const now = this.clock.now();
      await tx
        .insert(whatsappSession)
        .values({ tenantId: scope.tenantId, statusAt: now })
        .onConflictDoNothing({ target: whatsappSession.tenantId });
      const row = await locked(tx);
      if ((await platformStop(tx)) !== null) throw new ApiError(409, 'stopped_by_platform');
      const accepted = await tx
        .insert(whatsappRiskAcceptance)
        .values({
          tenantId: scope.tenantId,
          riskVersion: input.riskVersion,
          acceptedBy: scope.userId,
          commandId: input.commandId,
          acceptedAt: now,
        })
        .onConflictDoNothing({
          target: [whatsappRiskAcceptance.tenantId, whatsappRiskAcceptance.commandId],
        })
        .returning({ id: whatsappRiskAcceptance.id });
      // The same command again, whose link stands: nothing starts twice.
      if (accepted.length === 0 && row.status !== 'not_linked') return null;
      if (row.status === 'linked' && !input.replace) throw new ApiError(409, 'already_linked');
      const saved = await saveSession(tx, row, {
        ...NOT_LINKED,
        status: 'scanning',
        statusAt: now,
        scanStartedAt: now,
        linkedBy: scope.userId,
        // The start removes any earlier session itself; until it has, that one's events are not ours.
        removalOwed: true,
      });
      await auditWhatsApp(tx, { ...scope, requestId }, 'whatsapp.linking_started', {
        riskVersion: input.riskVersion,
        replaced: row.status === 'linked',
      });
      return saved.version;
    });
    if (started === null) return this.read(scope, false);
    const fresh = await gateway.startFresh('clinics', session);
    await this.tenants.run(scope, async (tx) => {
      const row = await locked(tx);
      if (row.version !== started) return;
      const now = this.clock.now();
      if (!fresh) await saveSession(tx, row, { ...NOT_LINKED, statusAt: now });
      // From now on the events are of this link: an older one is of the number before (audit L-4).
      else {
        const ready = { statusAt: now, scanStartedAt: now, removalOwed: false };
        await saveSession(tx, row, ready, { told: false });
      }
    });
    if (!fresh) throw new ApiError(503, 'gateway_down');
    return this.read(scope, false);
  }

  async qr(scope: RequestScope): Promise<WhatsAppQr> {
    const link = await this.tenants.run(scope, (tx) => sessionRow(tx));
    return linkingQr(
      this.gateway,
      { container: 'clinics', session: sessionOf(scope.tenantId), link },
      this.clock.now(),
    );
  }

  async stopLinking(
    scope: RequestScope,
    expectVersion: number,
    requestId: string,
  ): Promise<WhatsAppState> {
    await this.tenants.run(scope, async (tx) => {
      const row = await expected(tx, expectVersion);
      if (row.status !== 'scanning' && row.status !== 'linking') throw new ApiError(409, 'stale');
      await saveSession(tx, row, { ...NOT_LINKED, statusAt: this.clock.now() });
      await auditWhatsApp(tx, { ...scope, requestId }, 'whatsapp.linking_stopped');
    });
    await this.removal.clinic(scope.tenantId);
    return this.read(scope, false);
  }

  async unlink(
    scope: RequestScope,
    expectVersion: number,
    requestId: string,
  ): Promise<WhatsAppUnlinked> {
    const movedToTasks = await this.tenants.run(scope, async (tx) => {
      const row = await expected(tx, expectVersion);
      if (row.status !== 'linked' && row.status !== 'unlinked_by_phone') {
        throw new ApiError(409, 'not_linked');
      }
      // A pause outlives the link: WhatsApp's warning is not ended by unlinking.
      await saveSession(tx, row, { ...NOT_LINKED, statusAt: this.clock.now() });
      await auditWhatsApp(tx, { ...scope, requestId }, 'whatsapp.unlinked', { by: 'owner' });
      return this.engine.handOver(tx, scope.tenantId);
    });
    await this.removal.clinic(scope.tenantId);
    return { whatsapp: await this.read(scope, false), movedToTasks };
  }

  resume(scope: RequestScope, expectVersion: number, requestId: string): Promise<WhatsAppState> {
    return this.tenants.run(scope, async (tx) => {
      const now = this.clock.now();
      const row = await sessionRow(tx, { lock: true });
      if (!row) throw new ApiError(409, 'stale');
      // The same command again, or another owner's: sending already goes on.
      if (row.needsResume) {
        if (row.version !== expectVersion) throw new ApiError(409, 'stale');
        if ((await platformStop(tx)) !== null) throw new ApiError(409, 'stopped_by_platform');
        if (row.pausedUntil !== null && row.pausedUntil > now) {
          throw new ApiError(409, 'still_paused', row.pausedUntil);
        }
        await saveSession(tx, row, {
          needsResume: false,
          pausedUntil: null,
          cause: null,
          causeAt: null,
        });
        await auditWhatsApp(tx, { ...scope, requestId }, 'whatsapp.resumed');
      }
      return readState(tx, scope.tenantId, now);
    });
  }
}

async function locked(tx: Tx): Promise<SessionRow> {
  const row = await sessionRow(tx, { lock: true });
  if (!row) throw new Error('whatsapp session not found');
  return row;
}

/** The row at the version the owner saw, or 409 `stale`. */
async function expected(tx: Tx, version: number): Promise<SessionRow> {
  const row = await sessionRow(tx, { lock: true });
  if (row?.version !== version) throw new ApiError(409, 'stale');
  return row;
}
