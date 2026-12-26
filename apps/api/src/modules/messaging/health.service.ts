// The health check (ADR-0036: every 5 minutes; spec A-09 criteria 14, 19, 58): asks the gateway how
// each linked session stands, so a lost webhook or a dead container shows on the owner's page. Each
// session is taken by one API process at a time. It only looks: it never restarts, links or logs
// out a working session, ends a link that nobody finished, and removes at the gateway what was
// given up here while it was away. When the database or the gateway is away it waits longer between
// runs instead of asking again and again. Once an hour it deletes old proofs of phones.
import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { WhatsAppContainer } from '@shifa/contracts';
import { dueWhatsAppSessions, type ShifaDb, type Tx } from '@shifa/db';
import { gatewayScope, NO_PERSON, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { describeError } from '../../platform/errors.ts';
import { PhoneProofs, PlatformNumber } from '../identity/index.ts';
import { ClinicEvents } from './clinic-events.ts';
import { NOT_LINKED } from './clinic-number.service.ts';
import { PLATFORM_SESSION, type SessionInfo, sessionOf, WhatsAppGateway } from './gateway.ts';
import { type GatewayEvent, numberOf } from './gateway-events.ts';
import { addNotice, toldSince } from './notices/notice-store.ts';
import { PlatformEvents } from './platform-events.ts';
import { SessionRemoval } from './removal.ts';
import { auditWhatsApp, saveSession, sessionRow } from './session-store.ts';
import { unseenDays } from './state.ts';
import { GATEWAY } from './tokens.ts';

const EVERY_MS = 5 * 60_000;
const TICK_MS = 30_000;
/** A link nobody finished by then is over; its QR stopped after 5 minutes. */
const LINKING_MS = 15 * 60_000;
const PURGE_MS = 60 * 60_000;
const BATCH = 50;

type StatusEvent = Extract<GatewayEvent, { kind: 'status' }>;

/** What the gateway answered, as the event it would have sent; null when it does not run there. */
function asEvent(session: string, info: SessionInfo, at: Date): StatusEvent | null {
  if (info.kind !== 'found' || info.status === 'STOPPED') return null;
  const { status, me } = info;
  return { kind: 'status', session, at, hash: '', me, status, before: [], warning: null };
}

/** A phone scanned after all and its event was lost: such a link is finished, not given up. */
const isLinked = (event: StatusEvent | null): boolean =>
  event?.status === 'WORKING' && numberOf(event.me) !== null;

@Injectable()
export class WhatsAppHealth {
  readonly #log = new Logger('WhatsAppHealth');
  #timer: NodeJS.Timeout | undefined;
  #running: Promise<void> | undefined;
  #stopped = true;
  #wait = TICK_MS;
  #purgedAt = 0;
  /** What the gateway answered in this run. */
  #answers = { up: 0, down: 0 };

  constructor(
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(GATEWAY) private readonly gateway: WhatsAppGateway | null,
    @Inject(ClinicEvents) private readonly clinics: ClinicEvents,
    @Inject(PlatformEvents) private readonly platform: PlatformEvents,
    @Inject(PlatformNumber) private readonly number: PlatformNumber,
    @Inject(PhoneProofs) private readonly proofs: PhoneProofs,
    @Inject(SessionRemoval) private readonly removal: SessionRemoval,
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
      const { up, down } = this.#answers;
      // Nobody answered: ask less often. Nothing was due: the wait stays as it is.
      if (up > 0) this.#wait = TICK_MS;
      else if (down > 0) this.#lengthen();
    } catch (err) {
      // Once per lengthening wait, not once per clinic.
      this.#lengthen();
      this.#log.error({ err: describeError(err) }, 'whatsapp health check failed');
    }
  }

  #lengthen(): void {
    this.#wait = Math.min(this.#wait * 2, EVERY_MS);
  }

  /** Checks every session last looked at more than five minutes ago. */
  async run(): Promise<void> {
    const { gateway } = this;
    if (gateway === null) return;
    this.#answers = { up: 0, down: 0 };
    const now = this.clock.now().getTime();
    if (now - this.#purgedAt >= PURGE_MS) {
      await this.proofs.purge();
      this.#purgedAt = now;
    }
    const before = new Date(now - EVERY_MS);
    await this.#checkPlatform(gateway, before);
    for (const tenantId of await dueWhatsAppSessions(this.db, before, BATCH)) {
      if (this.#stopped && this.#running) return;
      await this.#checkClinic(gateway, tenantId, before);
    }
  }

  async #look(gateway: WhatsAppGateway, container: WhatsAppContainer, session: string) {
    // The time before the question: an event that arrives meanwhile is newer than the answer.
    const at = this.clock.now();
    const info = await gateway.info(container, session);
    this.#heard(info.kind !== 'down');
    return { at, event: asEvent(session, info, at) };
  }

  #heard(answered: boolean): void {
    this.#answers[answered ? 'up' : 'down'] += 1;
  }

  async #checkClinic(gateway: WhatsAppGateway, tenantId: string, before: Date): Promise<void> {
    const scope = gatewayScope({ tenantId });
    const session = sessionOf(tenantId);
    const row = await this.tenants.run(scope, async (tx) => {
      const found = await sessionRow(tx, { lock: true });
      if (!found || (found.status === 'not_linked' && !found.removalOwed)) return null;
      if (found.checkedAt !== null && found.checkedAt >= before) return null;
      return saveSession(tx, found, { checkedAt: this.clock.now() }, { told: false });
    });
    if (row === null) return;
    if (row.status === 'not_linked') {
      this.#heard(await this.removal.clinic(tenantId));
      return;
    }
    const requestId = `health-${randomUUID()}`;
    const { at, event } = await this.#look(gateway, 'clinics', session);
    if (this.#abandoned(row) && (row.removalOwed || !isLinked(event))) {
      await this.tenants.run(scope, async (tx) => {
        const now = await sessionRow(tx, { lock: true });
        if (now?.version !== row.version) return;
        await saveSession(tx, now, { ...NOT_LINKED, statusAt: this.clock.now() });
        const who = { tenantId, userId: NO_PERSON, requestId };
        await auditWhatsApp(tx, who, 'whatsapp.linking_stopped', { by: 'time' });
      });
      await this.removal.clinic(tenantId);
      return;
    }
    if (event !== null) {
      await this.clinics.observe(tenantId, event, requestId);
      await this.tenants.run(scope, (tx) => this.#tellUnseen(tx, tenantId));
      return;
    }
    await this.tenants.run(scope, async (tx) => {
      const now = await sessionRow(tx, { lock: true });
      if (now?.status !== 'linked' || now.gatewayDownAt !== null || now.statusAt > at) return;
      await saveSession(tx, now, { gatewayDownAt: at });
    });
  }

  /** The phone was not online for ten days: its owners are told once (A-09-04, criterion 43). */
  async #tellUnseen(tx: Tx, tenantId: string): Promise<void> {
    const now = this.clock.now();
    const row = await sessionRow(tx);
    if (row === null || unseenDays(row, now) === null) return;
    const seen = row.lastSeenAt ?? row.linkedAt ?? now;
    if (await toldSince(tx, 'whatsapp_unseen', seen)) return;
    await addNotice(tx, { tenantId, kind: 'whatsapp_unseen', branchId: null, at: now });
  }

  async #checkPlatform(gateway: WhatsAppGateway, before: Date): Promise<void> {
    if (!(await this.number.claimCheck(before, this.clock.now()))) return;
    const row = await this.number.read();
    if (row === null) return;
    if (row.status === 'not_linked') {
      this.#heard(await this.removal.platform());
      return;
    }
    const { at, event } = await this.#look(gateway, 'platform', PLATFORM_SESSION);
    if (this.#abandoned(row) && (row.removalOwed || !isLinked(event))) {
      await this.number.change((now) =>
        now.status === row.status && now.statusAt.getTime() === row.statusAt.getTime()
          ? { status: 'not_linked', statusAt: this.clock.now(), removalOwed: true }
          : null,
      );
      await this.removal.platform();
      return;
    }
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

  /**
   * A link nobody finished. With `removalOwed` its start was cut off (the API stopped in the middle):
   * whatever the gateway works on is then not known to be the new number, so it is given up too.
   */
  #abandoned(row: { status: string; scanStartedAt: Date | null }): boolean {
    if (row.status !== 'scanning' && row.status !== 'linking') return false;
    return this.clock.now().getTime() - (row.scanStartedAt?.getTime() ?? 0) > LINKING_MS;
  }
}
