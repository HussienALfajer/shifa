// The health check (ADR-0036: every 5 minutes; spec A-09 criteria 14, 19, 58): asks the gateway how
// each linked session stands, so a lost webhook or a dead container shows on the owner's page. Each
// session is taken by one API process at a time. It only looks: it never restarts, links or logs
// out a working session, and ends a link that nobody finished. When the database or the gateway is
// away it waits longer between runs instead of asking again and again.
import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { WhatsAppContainer } from '@shifa/contracts';
import { dueWhatsAppSessions, type ShifaDb } from '@shifa/db';
import { gatewayScope, NO_PERSON, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { describeError } from '../../platform/errors.ts';
import { PlatformNumber } from '../identity/index.ts';
import { ClinicEvents } from './clinic-events.ts';
import { NOT_LINKED } from './clinic-number.service.ts';
import { PLATFORM_SESSION, type SessionInfo, sessionOf, WhatsAppGateway } from './gateway.ts';
import type { GatewayEvent } from './gateway-events.ts';
import { PlatformEvents } from './platform-events.ts';
import { auditWhatsApp, saveSession, sessionRow } from './session-store.ts';
import { GATEWAY } from './tokens.ts';

const EVERY_MS = 5 * 60_000;
const TICK_MS = 30_000;
/** A link nobody finished by then is over; its QR stopped after 5 minutes. */
const LINKING_MS = 15 * 60_000;
const BATCH = 50;

type StatusEvent = Extract<GatewayEvent, { kind: 'status' }>;

/** What the gateway answered, as the event it would have sent; null when it does not run there. */
function asEvent(session: string, info: SessionInfo, at: Date): StatusEvent | null {
  if (info.kind !== 'found' || info.status === 'STOPPED') return null;
  const { status, me } = info;
  return { kind: 'status', session, at, hash: '', me, status, before: [], warning: null };
}

@Injectable()
export class WhatsAppHealth {
  readonly #log = new Logger('WhatsAppHealth');
  #timer: NodeJS.Timeout | undefined;
  #running: Promise<void> | undefined;
  #stopped = true;
  #wait = TICK_MS;

  constructor(
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(GATEWAY) private readonly gateway: WhatsAppGateway | null,
    @Inject(ClinicEvents) private readonly clinics: ClinicEvents,
    @Inject(PlatformEvents) private readonly platform: PlatformEvents,
    @Inject(PlatformNumber) private readonly number: PlatformNumber,
  ) {}

  start(): void {
    if (!this.#stopped || this.gateway === null) return;
    this.#stopped = false;
    this.#schedule();
  }

  /** Stops the timer and waits for a run in progress. */
  async stop(): Promise<void> {
    this.#stopped = true;
    if (this.#timer) clearTimeout(this.#timer);
    await this.#running;
  }

  #schedule(): void {
    this.#timer = setTimeout(() => {
      this.#running = this.#tick().finally(() => {
        this.#running = undefined;
        if (!this.#stopped) this.#schedule();
      });
    }, this.#wait);
    this.#timer.unref();
  }

  async #tick(): Promise<void> {
    try {
      await this.run();
      this.#wait = TICK_MS;
    } catch (err) {
      // Once per lengthening wait, not once per clinic.
      this.#wait = Math.min(this.#wait * 2, EVERY_MS);
      this.#log.error({ err: describeError(err) }, 'whatsapp health check failed');
    }
  }

  /** Checks every session last looked at more than five minutes ago. */
  async run(): Promise<void> {
    const { gateway } = this;
    if (gateway === null) return;
    const before = new Date(this.clock.now().getTime() - EVERY_MS);
    await this.#checkPlatform(gateway, before);
    for (const tenantId of await dueWhatsAppSessions(this.db, before, BATCH)) {
      if (this.#stopped && this.#running) return;
      await this.#checkClinic(gateway, tenantId, before);
    }
  }

  async #look(gateway: WhatsAppGateway, container: WhatsAppContainer, session: string) {
    // The time before the question: an event that arrives meanwhile is newer than the answer.
    const at = this.clock.now();
    return { at, info: await gateway.info(container, session) };
  }

  async #checkClinic(gateway: WhatsAppGateway, tenantId: string, before: Date): Promise<void> {
    const scope = gatewayScope({ tenantId });
    const session = sessionOf(tenantId);
    const row = await this.tenants.run(scope, async (tx) => {
      const found = await sessionRow(tx, { lock: true });
      if (!found || found.status === 'not_linked') return null;
      if (found.checkedAt !== null && found.checkedAt >= before) return null;
      return saveSession(tx, found, { checkedAt: this.clock.now() }, { told: false });
    });
    if (row === null) return;
    const requestId = `health-${randomUUID()}`;
    if (this.#abandoned(row)) {
      await gateway.remove('clinics', session);
      await this.tenants.run(scope, async (tx) => {
        const now = await sessionRow(tx, { lock: true });
        if (now?.version !== row.version) return;
        await saveSession(tx, now, { ...NOT_LINKED, statusAt: this.clock.now() });
        const who = { tenantId, userId: NO_PERSON, requestId };
        await auditWhatsApp(tx, who, 'whatsapp.linking_stopped', { by: 'time' });
      });
      return;
    }
    const { at, info } = await this.#look(gateway, 'clinics', session);
    const event = asEvent(session, info, at);
    if (event !== null) {
      await this.clinics.observe(tenantId, event, requestId);
      return;
    }
    await this.tenants.run(scope, async (tx) => {
      const now = await sessionRow(tx, { lock: true });
      if (now?.status !== 'linked' || now.gatewayDownAt !== null || now.statusAt > at) return;
      await saveSession(tx, now, { gatewayDownAt: at });
    });
  }

  async #checkPlatform(gateway: WhatsAppGateway, before: Date): Promise<void> {
    if (!(await this.number.claimCheck(before, this.clock.now()))) return;
    const row = await this.number.read();
    if (row !== null && this.#abandoned(row)) {
      await gateway.remove('platform', PLATFORM_SESSION);
      await this.number.change((now) =>
        now.status === row.status && now.statusAt.getTime() === row.statusAt.getTime()
          ? { status: 'not_linked', statusAt: this.clock.now() }
          : null,
      );
      return;
    }
    const { at, info } = await this.#look(gateway, 'platform', PLATFORM_SESSION);
    const event = asEvent(PLATFORM_SESSION, info, at);
    if (event !== null) {
      await this.platform.handle(event, `health-${randomUUID()}`);
      return;
    }
    await this.number.change((now) =>
      now.status === 'linked' && now.gatewayDownAt === null && now.statusAt <= at
        ? { gatewayDownAt: at }
        : null,
    );
  }

  #abandoned(row: { status: string; scanStartedAt: Date | null }): boolean {
    if (row.status !== 'scanning' && row.status !== 'linking') return false;
    return this.clock.now().getTime() - (row.scanStartedAt?.getTime() ?? 0) > LINKING_MS;
  }
}
