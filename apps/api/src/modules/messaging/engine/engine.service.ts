// The worker of patients' messages (slice A-09-03; ADR-0064): every few seconds it asks which
// clinics have something due and looks at each in its own transaction (due.ts), then hands what it
// claimed to its channel and writes the outcome (outcome.ts). The rows are the queue, so a restart
// loses nothing and several API processes share the work: the clinic's WhatsApp row, held while
// claiming, lets one message out at a time. Without a gateway it still runs: every message then
// becomes a member's task. It also plans the installments' reminders and forgets what is a year old.
import { randomInt } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  clinicsWithInstallmentsDue,
  clinicsWithMessagesDue,
  message,
  messageAttempt,
  messageTask,
  type ShifaDb,
  type Tx,
} from '@shifa/db';
import { asc, inArray, lt } from 'drizzle-orm';
import { gatewayScope, TenantDb } from '../../../access/index.ts';
import { CLOCK, type Clock } from '../../../platform/clock.ts';
import { SHIFA_DB } from '../../../platform/database.module.ts';
import { describeError } from '../../../platform/errors.ts';
import { addDays, wallClockOf } from '../../scheduling/index.ts';
import { Background } from '../background.ts';
import { type SendOutcome, sessionOf, WhatsAppGateway } from '../gateway.ts';
import { sessionRow } from '../session-store.ts';
import { GATEWAY } from '../tokens.ts';
import { type Claimed, type Look, lookAt, type Ports, stillToSend } from './due.ts';
import { planInstallments } from './installments.ts';
import { endLostSends, recordPush, recordSend } from './outcome.ts';
import {
  INSTALLMENTS_PORT,
  type InstallmentsPort,
  PATIENT_APP_PORT,
  type PatientAppPort,
} from './ports.ts';
import type { PushOutcome, PushService } from './push.ts';

const TICK_MS = 5000;
const SLOWEST_MS = 60_000;
const BATCH = 200;
const PLAN_MS = 10 * 60_000;
const KEPT_MONTHS = 12;
const PURGE_BATCH = 1000;

/** The PushService of the configured credentials, or null. */
export const PUSH = Symbol('PUSH');

@Injectable()
export class MessageEngine {
  readonly #log = new Logger('Messages');
  readonly #ports: Ports;
  #timer: NodeJS.Timeout | undefined;
  #running: Promise<void> | undefined;
  #stopped = true;
  #wait = TICK_MS;
  #plannedAt = 0;

  constructor(
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(GATEWAY) private readonly gateway: WhatsAppGateway | null,
    @Inject(PUSH) private readonly push: PushService | null,
    @Inject(Background) private readonly background: Background,
    @Inject(INSTALLMENTS_PORT) installments: InstallmentsPort,
    @Inject(PATIENT_APP_PORT) app: PatientAppPort,
  ) {
    this.#ports = { installments, app, pushOn: push !== null };
  }

  start(): void {
    if (!this.#stopped) return;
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
      // The database is away: ask less and less often.
      this.#wait = Math.min(this.#wait * 2, SLOWEST_MS);
      this.#log.error({ err: describeError(err) }, 'message run failed');
    }
  }

  /** One round over every clinic with something to do; sends go on after it, one per clinic. */
  async run(): Promise<void> {
    const now = this.clock.now();
    if (Math.abs(now.getTime() - this.#plannedAt) >= PLAN_MS) {
      await this.#planInstallments(now);
      this.#plannedAt = now.getTime();
    }
    for (const tenantId of await clinicsWithMessagesDue(this.db, now, BATCH)) {
      if (this.#stopped && this.#running) return;
      await this.#one(tenantId, () => this.#clinic(tenantId));
    }
  }

  /** Several installments of a chart on one day are one message; a day is planned again and again. */
  async #planInstallments(now: Date): Promise<void> {
    // The day after today anywhere on earth is among these.
    const today = wallClockOf(now, 'UTC').date;
    const clinics = await clinicsWithInstallmentsDue(this.db, today, addDays(today, 2));
    for (const tenantId of clinics) {
      if (this.#stopped && this.#running) return;
      await this.#one(tenantId, () =>
        this.tenants.run(gatewayScope({ tenantId }), (tx) =>
          planInstallments(tx, tenantId, this.#ports.installments, now),
        ),
      );
    }
  }

  /** One clinic's trouble does not stop the others'. */
  async #one(tenantId: string, work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (err) {
      this.#log.error({ tenantId, err: describeError(err) }, 'messages of a clinic failed');
    }
  }

  async #clinic(tenantId: string): Promise<void> {
    const { claimed } = await this.tenants.run(gatewayScope({ tenantId }), async (tx) => {
      const now = this.clock.now();
      // First the clinic's row, then its messages: the order of every writer here.
      await sessionRow(tx, { lock: true });
      await endLostSends(tx, this.#ports.installments, now);
      await forget(tx, now);
      return lookAt(tx, tenantId, this.#ports, now, { claim: true });
    });
    for (const one of claimed) {
      if (one.channel === 'push') {
        this.background.run(`push-${tenantId}`, () => this.#push(tenantId, one));
      } else {
        this.background.run(tenantId, () => this.#send(tenantId, one));
      }
    }
  }

  /**
   * What waits is given to members now, in the caller's transaction (unlinked, stopped): the
   * clinic's WhatsApp row already says that nothing leaves by itself. How many tasks were made.
   */
  async handOver(tx: Tx, tenantId: string): Promise<number> {
    const { tasks }: Look = await lookAt(tx, tenantId, this.#ports, this.clock.now(), {
      claim: false,
    });
    return tasks;
  }

  async #send(tenantId: string, one: Claimed): Promise<void> {
    const to = { phoneE164: one.phoneE164 };
    const { installments } = this.#ports;
    const goes = await this.tenants.run(gatewayScope({ tenantId }), (tx) =>
      stillToSend(tx, tenantId, one, installments, this.clock.now()),
    );
    if (!goes) return;
    const sent: SendOutcome =
      this.gateway === null
        ? { kind: 'failed' }
        : await this.gateway.send('clinics', sessionOf(tenantId), to, one.text);
    await this.tenants.run(gatewayScope({ tenantId }), (tx) =>
      recordSend(tx, one, sent, {
        now: this.clock.now(),
        random: randomInt(1000) / 1000,
        installments,
      }),
    );
  }

  async #push(tenantId: string, one: Claimed & { channel: 'push' }): Promise<void> {
    const outcomes: PushOutcome[] = [];
    const { row } = one;
    for (const device of one.devices) {
      const outcome = await this.push?.send(
        {
          token: device.token,
          messageId: row.id,
          event: row.event,
          subjectId: row.appointmentId ?? row.id,
          endsAt: row.endsAt,
        },
        this.clock.now(),
      );
      outcomes.push(outcome ?? 'failed');
    }
    await this.tenants.run(gatewayScope({ tenantId }), async (tx) => {
      for (const [i, device] of one.devices.entries()) {
        if (outcomes[i] === 'dead') await this.#ports.app.dead(tx, device.id);
      }
      await recordPush(tx, one, outcomes, this.clock.now());
    });
  }
}

/** A year after what they spoke of, messages go; the day's counts stay (messaging_daily). */
async function forget(tx: Tx, now: Date): Promise<void> {
  const before = new Date(now);
  before.setUTCMonth(before.getUTCMonth() - KEPT_MONTHS);
  const old = await tx
    .select({ id: message.id })
    .from(message)
    .where(lt(message.endsAt, before))
    .orderBy(asc(message.endsAt))
    .limit(PURGE_BATCH);
  if (old.length === 0) return;
  const ids = old.map((o) => o.id);
  await tx.delete(messageAttempt).where(inArray(messageAttempt.messageId, ids));
  await tx.delete(messageTask).where(inArray(messageTask.messageId, ids));
  await tx.delete(message).where(inArray(message.id, ids));
}
