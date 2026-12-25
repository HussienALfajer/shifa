// The owner's trial (spec A-09 criterion 48): one real message to the phone of the owner's own
// account, after that phone wrote to the clinic like a patient's. It goes to no other number, is
// not counted among patients' messages, and like every message is sent at most once: a send whose
// outcome is unknown ends as failed.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  maskPhone,
  messageName,
  messageText,
  OPT_IN_KEYWORD,
  WHATSAPP_RULES,
  type WhatsAppTest as WhatsAppTrial,
} from '@shifa/contracts';
import { type Tx, whatsappOptIn, whatsappTest } from '@shifa/db';
import { and, asc, desc, eq, gte } from 'drizzle-orm';
import { gatewayScope, type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { MemberAccounts } from '../identity/index.ts';
import { Background } from './background.ts';
import { pauseSending } from './breaker.ts';
import { sampleValues, wordingsNow } from './engine/content.ts';
import { sessionOf, WhatsAppGateway } from './gateway.ts';
import { trialText } from './reply-texts.ts';
import { auditWhatsApp, type SessionRow, sessionRow, tellOwners } from './session-store.ts';
import { clinicNameOf, maySend } from './state.ts';
import { GATEWAY } from './tokens.ts';

type TrialRow = typeof whatsappTest.$inferSelect;

const HOUR = 3_600_000;
/** A send that has not answered by then never will: its process is gone. */
const SENDING_MS = 120_000;

/** What a patient would read of a booking: the clinic's first wording, with sample values. */
async function textOfTrial(tx: Tx, tenantId: string, now: Date): Promise<string> {
  const clinic = await clinicNameOf(tx, tenantId);
  const items = (await wordingsNow(tx, ['booked'])).get('booked')?.items ?? [];
  const sample = messageText(items[0] ?? '', { ...sampleValues(now), clinic: messageName(clinic) });
  return trialText(clinic, sample);
}

/** What the owner sees of a trial that waited too long, or whose send was lost. */
function stateNow(row: TrialRow, now: Date): TrialRow['state'] {
  const age = now.getTime() - row.updatedAt.getTime();
  if (row.state === 'waiting_opt_in' && age > HOUR) return 'failed';
  if (row.state === 'sending' && age > SENDING_MS) return 'failed';
  return row.state;
}

@Injectable()
export class Trials {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(GATEWAY) private readonly gateway: WhatsAppGateway | null,
    @Inject(MemberAccounts) private readonly accounts: MemberAccounts,
    @Inject(Background) private readonly background: Background,
  ) {}

  async start(scope: RequestScope, commandId: string, requestId: string): Promise<WhatsAppTrial> {
    const phoneE164 = await this.accounts.phoneOf(scope.userId);
    if (phoneE164 === null || this.gateway === null) throw new ApiError(409, 'not_linked');
    const now = this.clock.now();
    const { view, send } = await this.tenants.run(scope, async (tx) => {
      // The clinic's row is held, so a burst cannot pass the hourly limit.
      const row = await sessionRow(tx, { lock: true });
      const [again] = await tx
        .select()
        .from(whatsappTest)
        .where(eq(whatsappTest.commandId, commandId));
      if (again) {
        if (again.userId !== scope.userId) throw new NotFoundException();
        return { view: await this.#view(tx, row, again, now), send: false };
      }
      if (!row?.numberE164 || !(await maySend(tx, row, now))) throw new ApiError(409, 'not_linked');
      await limitTrials(tx, now);
      const [optIn] = await tx
        .select({ state: whatsappOptIn.state })
        .from(whatsappOptIn)
        .where(
          and(eq(whatsappOptIn.numberE164, row.numberE164), eq(whatsappOptIn.phoneE164, phoneE164)),
        );
      const ready = optIn?.state === 'on';
      const [made] = await tx
        .insert(whatsappTest)
        .values({
          tenantId: scope.tenantId,
          commandId,
          userId: scope.userId,
          phoneE164,
          state: ready ? 'sending' : 'waiting_opt_in',
          createdAt: now,
          updatedAt: now,
        })
        .returning();
      if (!made) throw new Error('trial not written');
      await auditWhatsApp(tx, { ...scope, requestId }, 'whatsapp.tested');
      return { view: await this.#view(tx, row, made, now), send: ready };
    });
    if (send) this.sendSoon(scope.tenantId, view.id, requestId);
    return view;
  }

  read(scope: RequestScope, id: string): Promise<WhatsAppTrial> {
    return this.tenants.run(scope, async (tx) => {
      const [row] = await tx
        .select()
        .from(whatsappTest)
        .where(and(eq(whatsappTest.id, id), eq(whatsappTest.userId, scope.userId)));
      if (!row) throw new NotFoundException();
      return this.#view(tx, await sessionRow(tx), row, this.clock.now());
    });
  }

  async #view(
    tx: Tx,
    session: SessionRow | null,
    row: TrialRow,
    now: Date,
  ): Promise<WhatsAppTrial> {
    if (!session?.numberE164) throw new NotFoundException();
    return {
      id: row.id,
      state: stateNow(row, now),
      phone: session.numberE164,
      keyword: OPT_IN_KEYWORD,
      phoneMasked: maskPhone(row.phoneE164),
      text: await textOfTrial(tx, row.tenantId, now),
    };
  }

  /** The trial's phone turned messages on: its message goes once the caller's work committed. */
  sendSoon(tenantId: string, id: string, requestId: string): void {
    this.background.run(tenantId, () => this.#send(tenantId, id, requestId));
  }

  async #send(tenantId: string, id: string, requestId: string): Promise<void> {
    const { gateway } = this;
    if (gateway === null) return;
    const scope = gatewayScope({ tenantId });
    const ready = await this.tenants.run(scope, async (tx) => {
      const row = await sessionRow(tx);
      const [trial] = await tx
        .select()
        .from(whatsappTest)
        .where(and(eq(whatsappTest.id, id), eq(whatsappTest.state, 'sending')));
      if (!row || !trial) return null;
      const now = this.clock.now();
      if (await maySend(tx, row, now)) {
        return { phoneE164: trial.phoneE164, text: await textOfTrial(tx, tenantId, now) };
      }
      await this.#move(tx, id, 'failed', null);
      await tellOwners(tx, row);
      return null;
    });
    if (ready === null) return;
    const { phoneE164 } = ready;
    const sent = await gateway.send('clinics', sessionOf(tenantId), { phoneE164 }, ready.text);
    await this.tenants.run(scope, async (tx) => {
      const row = await sessionRow(tx, { lock: true });
      if (sent.kind === 'sent') await this.#move(tx, id, 'sent', sent.key);
      else await this.#move(tx, id, 'failed', null);
      if (!row) return;
      if (sent.kind === 'refused_by_whatsapp') {
        const now = this.clock.now();
        await pauseSending(tx, row, { cause: sent.cause, at: now, now, requestId });
      } else {
        await tellOwners(tx, row);
      }
    });
  }

  async #move(tx: Tx, id: string, state: 'sent' | 'failed', messageKey: string | null) {
    await tx
      .update(whatsappTest)
      .set({ state, messageKey, updatedAt: this.clock.now() })
      .where(eq(whatsappTest.id, id));
  }
}

/** The newest trial this phone's opt-in answers, now to be sent; null when none waits for it. */
export async function trialAnswered(tx: Tx, phoneE164: string, now: Date): Promise<string | null> {
  const [waiting] = await tx
    .select({ id: whatsappTest.id })
    .from(whatsappTest)
    .where(
      and(
        eq(whatsappTest.phoneE164, phoneE164),
        eq(whatsappTest.state, 'waiting_opt_in'),
        gte(whatsappTest.createdAt, new Date(now.getTime() - HOUR)),
      ),
    )
    .orderBy(desc(whatsappTest.createdAt))
    .limit(1);
  if (!waiting) return null;
  await tx
    .update(whatsappTest)
    .set({ state: 'sending', updatedAt: now })
    .where(eq(whatsappTest.id, waiting.id));
  return waiting.id;
}

/**
 * A tick of one of our messages. `unknown` when no trial has its key; `early` when one is being
 * sent right now, whose key this may be: the gateway is asked to deliver the tick again.
 */
export async function trialTick(
  tx: Tx,
  tick: { key: string; ack: number },
  now: Date,
): Promise<'moved' | 'known' | 'early' | 'unknown'> {
  const [row] = await tx
    .select()
    .from(whatsappTest)
    .where(eq(whatsappTest.messageKey, tick.key))
    .for('update');
  if (!row) {
    const [sending] = await tx
      .select({ id: whatsappTest.id })
      .from(whatsappTest)
      .where(
        and(
          eq(whatsappTest.state, 'sending'),
          gte(whatsappTest.updatedAt, new Date(now.getTime() - SENDING_MS)),
        ),
      )
      .limit(1);
    return sending ? 'early' : 'unknown';
  }
  // Ticks come in any order: a delivered message never goes back.
  const state = tick.ack === -1 ? 'failed' : tick.ack >= 2 ? 'delivered' : null;
  if (state === null || row.state === 'delivered' || row.state === state) return 'known';
  await tx.update(whatsappTest).set({ state, updatedAt: now }).where(eq(whatsappTest.id, row.id));
  return 'moved';
}

async function limitTrials(tx: Tx, now: Date): Promise<void> {
  const rows = await tx
    .select({ at: whatsappTest.createdAt })
    .from(whatsappTest)
    .where(gte(whatsappTest.createdAt, new Date(now.getTime() - HOUR)))
    .orderBy(asc(whatsappTest.createdAt));
  const oldest = rows[rows.length - WHATSAPP_RULES.testsPerHour];
  if (oldest) throw new ApiError(429, 'rate_limited', new Date(oldest.at.getTime() + HOUR));
}
