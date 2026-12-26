// One event of a clinic's session (spec A-09 criteria 14–19, 27; ADR-0036), acted on in one
// transaction of that clinic with its receipt, so a repeated delivery does nothing. Of a message
// only its sender, time, what it quotes and which known word it is are used; its text is dropped here.
import { Inject, Injectable } from '@nestjs/common';
import { type Tx, whatsappSeen } from '@shifa/db';
import { lt } from 'drizzle-orm';
import { gatewayScope, NO_PERSON, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { featureOn } from '../entitlements/index.ts';
import { Background } from './background.ts';
import { applyWarning, pauseSending } from './breaker.ts';
import { backToQueue } from './engine/ledger.ts';
import { messageTick } from './engine/outcome.ts';
import { PATIENT_ANSWERS_PORT, type PatientAnswersPort } from './engine/ports.ts';
import { sessionOf, WhatsAppGateway } from './gateway.ts';
import {
  chatKind,
  FRESH_MS,
  type GatewayEvent,
  numberOf,
  phoneOfChat,
  warningOf,
} from './gateway-events.ts';
import { answerOf, isOptIn, isOptOut } from './keywords.ts';
import { addNotice } from './notices/notice-store.ts';
import { recordInbound, WHATSAPP_FEATURE, type Word } from './opt-ins.ts';
import { SessionRemoval } from './removal.ts';
import { patientAnswered } from './replies/match.ts';
import { optedOutText } from './reply-texts.ts';
import { isStray, onStatus } from './session-state.ts';
import {
  auditWhatsApp,
  countToday,
  type SessionRow,
  saveSession,
  sessionRow,
  tellOwners,
} from './session-store.ts';
import { clinicNameOf, maySend } from './state.ts';
import { GATEWAY } from './tokens.ts';
import { Trials, trialAnswered, trialTick } from './trials.service.ts';

const DAY = 86_400_000;

/** `foreign`: no such session here (403); `again`: the gateway must deliver it once more (503). */
export type Handled = 'done' | 'foreign' | 'again';

type Of<K extends GatewayEvent['kind']> = Extract<GatewayEvent, { kind: K }>;

/** What waits for the commit: messages and calls that must not hold the transaction. */
type After = (() => void)[];

class Again extends Error {}

const wordOf = (text: string | null): Word => {
  if (text === null) return null;
  return isOptOut(text) ? 'out' : isOptIn(text) ? 'in' : null;
};

@Injectable()
export class ClinicEvents {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(GATEWAY) private readonly gateway: WhatsAppGateway | null,
    @Inject(Background) private readonly background: Background,
    @Inject(Trials) private readonly trials: Trials,
    @Inject(SessionRemoval) private readonly removal: SessionRemoval,
    @Inject(PATIENT_ANSWERS_PORT) private readonly answers: PatientAnswersPort,
  ) {}

  async handle(tenantId: string, event: GatewayEvent, requestId: string): Promise<Handled> {
    const scope = gatewayScope({ tenantId });
    const known = await this.tenants.run(scope, (tx) => sessionRow(tx));
    if (known === null) return 'foreign';
    if (event.kind === 'ignored') return 'done';
    let phone: string | null = null;
    if (event.kind === 'inbound') {
      // Outside the transaction: a call to the gateway holds no row.
      const found = await this.#senderOf(event);
      if (found === 'down') return 'again';
      phone = found.phone;
    }
    const after: After = [];
    try {
      await this.tenants.run(scope, async (tx) => {
        const row = await sessionRow(tx, { lock: true });
        if (!row || !(await this.#firstTime(tx, tenantId, event.hash))) return;
        await this.#act(tx, row, event, { phone, requestId, after });
      });
    } catch (err) {
      if (err instanceof Again) return 'again';
      throw err;
    }
    for (const work of after) work();
    return 'done';
  }

  /** What the health check saw of the session, as the event the gateway would have sent. */
  async observe(tenantId: string, event: Of<'status'>, requestId: string): Promise<void> {
    const after: After = [];
    await this.tenants.run(gatewayScope({ tenantId }), async (tx) => {
      const row = await sessionRow(tx, { lock: true });
      if (row) await this.#act(tx, row, event, { phone: null, requestId, after });
    });
    for (const work of after) work();
  }

  /** The phone behind the message's chat; null when WhatsApp hides it (criterion 27). */
  async #senderOf(event: Of<'inbound'>): Promise<{ phone: string | null } | 'down'> {
    if (chatKind(event.chat) === 'phone') return { phone: phoneOfChat(event.chat) };
    if (this.gateway === null) return 'down';
    const found = await this.gateway.phoneChatOf('clinics', event.session, event.chat);
    if (found.kind === 'down') return 'down';
    return { phone: found.chat === null ? null : phoneOfChat(found.chat) };
  }

  /** Writes the event's receipt; false for one already handled. */
  async #firstTime(tx: Tx, tenantId: string, eventHash: string): Promise<boolean> {
    const now = this.clock.now();
    // Kept longer than any event is believed (`LATE_WORD_MS`): a captured one never works twice.
    await tx.delete(whatsappSeen).where(lt(whatsappSeen.seenAt, new Date(now.getTime() - DAY)));
    const [added] = await tx
      .insert(whatsappSeen)
      .values({ tenantId, eventHash, seenAt: now })
      .onConflictDoNothing({ target: [whatsappSeen.tenantId, whatsappSeen.eventHash] })
      .returning({ id: whatsappSeen.id });
    return added !== undefined;
  }

  async #act(
    tx: Tx,
    before: SessionRow,
    event: Exclude<GatewayEvent, { kind: 'ignored' }>,
    of: { phone: string | null; requestId: string; after: After },
  ): Promise<void> {
    const now = this.clock.now();
    const { requestId, after } = of;
    let row = before;
    const account = numberOf(event.me);
    if (isStray(row, event)) {
      // Unlinked here while the gateway still holds the account: it must not keep it, and nothing
      // it says is kept, except that a person wants no messages.
      await saveSession(tx, row, { removalOwed: true }, { told: false });
      after.push(() => {
        this.background.run(row.tenantId, () => this.removal.clinic(row.tenantId));
      });
      if (event.kind === 'inbound' && of.phone !== null && account !== null) {
        const input = { ...of, phone: of.phone, numberE164: account, ours: false };
        if (wordOf(event.text) === 'out') await this.#inbound(tx, row, event, input);
      }
      return;
    }
    if (event.kind === 'status') row = await this.#status(tx, row, event, requestId);
    const ours = row.status === 'linked' && account !== null && account === row.numberE164;
    if (ours) {
      const warning = warningOf(event.me) ?? (event.kind === 'status' ? event.warning : null);
      row = await applyWarning(tx, row, { warning, at: event.at, now, requestId });
    }
    if (event.kind === 'inbound') {
      // The number the person wrote to: a late message belongs to the number linked before.
      const numberE164 = account ?? row.numberE164;
      if (numberE164 === null) return;
      if (ours) await this.#seen(tx, row, event.at);
      if (of.phone === null) await countToday(tx, row.tenantId, 'hidden', now);
      else await this.#inbound(tx, row, event, { ...of, phone: of.phone, numberE164, ours });
    } else if (event.kind === 'ack') {
      const known = await messageTick(tx, event, now);
      const tick = known === 'moved' || known === 'known' ? known : await trialTick(tx, event, now);
      // One of the two is being sent right now, and this tick may be of it.
      if (tick === 'early' || (known === 'early' && tick === 'unknown')) throw new Again();
      if (ours && event.ack >= 2) await this.#seen(tx, row, event.at);
      if (ours && event.refusal !== null) {
        await pauseSending(tx, row, { cause: event.refusal, at: event.at, now, requestId });
      } else if (tick === 'moved') {
        await tellOwners(tx, row);
      }
    }
  }

  /** The phone is online: kept without telling anyone, as it moves with every message. */
  async #seen(tx: Tx, row: SessionRow, at: Date): Promise<void> {
    if (row.lastSeenAt !== null && row.lastSeenAt >= at) return;
    await saveSession(tx, row, { lastSeenAt: at }, { told: false });
  }

  async #inbound(
    tx: Tx,
    row: SessionRow,
    event: Of<'inbound'>,
    of: { phone: string; numberE164: string; ours: boolean; requestId: string; after: After },
  ): Promise<void> {
    const now = this.clock.now();
    const { phone, numberE164, after } = of;
    const { tenantId } = row;
    const word = wordOf(event.text);
    // A stop heard hours late is obeyed in silence: its answer could reach them at night.
    const fresh = now.getTime() - event.sentAt.getTime() <= FRESH_MS;
    // A clinic without the feature collects nobody; someone who wants no messages is still heard.
    if (word !== 'out' && !(await featureOn(tx, tenantId, WHATSAPP_FEATURE, now))) return;
    const result = await recordInbound(tx, {
      tenantId,
      numberE164,
      phoneE164: phone,
      word,
      sentAt: event.sentAt,
    });
    if (!of.ours) return;
    if (word === null && event.text !== null) {
      const { requestId } = of;
      const follow = await patientAnswered(tx, {
        tenantId,
        phoneE164: phone,
        answer: answerOf(event.text),
        quoted: event.quoted,
        sentAt: event.sentAt,
        now,
        requestId,
        answers: this.answers,
      });
      if (follow !== null) {
        after.push(() => {
          this.background.run(`today-${tenantId}`, () => follow(gatewayScope({ tenantId })));
        });
      }
    }
    if (result.state === 'on') {
      if (await maySend(tx, row, now)) await backToQueue(tx, phone, now);
      const trial = await trialAnswered(tx, phone, now);
      if (trial === null) return;
      after.push(() => {
        this.trials.sendSoon(tenantId, trial, of.requestId);
      });
    } else if (result.confirmStop && fresh && (await maySend(tx, row, now))) {
      const text = optedOutText(await clinicNameOf(tx, tenantId));
      after.push(() => {
        this.#confirmStop(tenantId, { phoneE164: phone, chat: event.chat }, text, of.requestId);
      });
    }
  }

  /** The one message after «إيقاف»; a refusal of it stops the clinic's sending like any other. */
  #confirmStop(
    tenantId: string,
    to: { phoneE164: string; chat: string },
    text: string,
    requestId: string,
  ): void {
    this.background.run(tenantId, async () => {
      const sent = await this.gateway?.send('clinics', sessionOf(tenantId), to, text);
      if (sent?.kind !== 'refused_by_whatsapp') return;
      await this.tenants.run(gatewayScope({ tenantId }), async (tx) => {
        const row = await sessionRow(tx, { lock: true });
        const now = this.clock.now();
        if (row) await pauseSending(tx, row, { cause: sent.cause, at: now, now, requestId });
      });
    });
  }

  async #status(
    tx: Tx,
    row: SessionRow,
    event: Of<'status'>,
    requestId: string,
  ): Promise<SessionRow> {
    const change = onStatus(row, event);
    if (change === null) return row;
    const newNumber = change.numberE164 !== undefined && change.numberE164 !== row.numberE164;
    const moved = change.status !== row.status || newNumber || row.gatewayDownAt !== null;
    const saved = await saveSession(
      tx,
      row,
      {
        ...change,
        gatewayDownAt: null,
        // Another number, another account: its warnings and its last contact are its own.
        ...(newNumber ? { warning: null, lastSeenAt: null } : {}),
      },
      { told: moved },
    );
    if (change.status === row.status && !newNumber) return saved;
    const who = { tenantId: row.tenantId, userId: NO_PERSON, requestId };
    if (change.status === 'linked') await auditWhatsApp(tx, who, 'whatsapp.linked');
    if (change.status === 'unlinked_by_phone') {
      await auditWhatsApp(tx, who, 'whatsapp.unlinked', { by: 'phone' });
      const { tenantId } = row;
      const at = this.clock.now();
      await addNotice(tx, { tenantId, kind: 'whatsapp_unlinked', branchId: null, at });
    }
    return saved;
  }
}
