// «رسائل المرضى» for the clinic's owner (spec A-09 criteria 2, 5, 6, 35, 51; slice A-09-03): which
// events patients hear of, and their wordings. Switching one off drops what waits of it and makes
// no task; switching a reminder on plans it for the bookings ahead. Wordings are never changed in
// place: each save is a version, so a message's text can be built again from the one it left with.
import { Inject, Injectable } from '@nestjs/common';
import {
  CLINIC_EVENTS,
  type ClinicEvent,
  EVENT_PLACEHOLDERS,
  eventOnAtFirst,
  LOCKED_EVENTS,
  MESSAGE_RULES,
  type MessagePlaceholderKey,
  type MessageWordings,
  type MessagingEvents,
  ORIGINAL_WORDINGS,
  type RestoreMessageWordings,
  type SaveMessageWordings,
  type SwitchMessagingEvent,
  wordingFault,
} from '@shifa/contracts';
import {
  type AuditEventName,
  auditEvent,
  message,
  messageEvent,
  messageWordingSet,
  type Tx,
} from '@shifa/db';
import { and, asc, count, desc, eq } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { planReminders } from './engine/appointments.ts';
import { carrierOf } from './engine/carrier.ts';
import { sampleValues, wordingsNow } from './engine/content.ts';
import { drop } from './engine/ledger.ts';
import { sessionRow } from './session-store.ts';

type EventRow = typeof messageEvent.$inferSelect;

/** The page's list has one version: the sum of its switches'. */
const versionOf = (rows: readonly EventRow[]): number =>
  rows.reduce((sum, r) => sum + r.version, 0);

@Injectable()
export class MessagingEventsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** `billing`: whether the member sees billing; without it no installment message exists. */
  events(scope: RequestScope, billing: boolean): Promise<MessagingEvents> {
    return this.tenants.run(scope, (tx) => this.#list(tx, scope, billing));
  }

  async #list(tx: Tx, scope: RequestScope, billing: boolean): Promise<MessagingEvents> {
    const now = this.clock.now();
    const rows = await tx.select().from(messageEvent);
    const own = new Map(rows.map((r) => [r.event, r]));
    const waiting = await tx
      .select({ event: message.event, n: count() })
      .from(message)
      .where(eq(message.state, 'waiting'))
      .groupBy(message.event);
    const waits = new Map(waiting.map((w) => [w.event, w.n]));
    // The answers to online requests (A-11a-04) are always told, in Shifa's own words: no row here.
    const wordings = await wordingsNow(tx, CLINIC_EVENTS);
    return {
      items: CLINIC_EVENTS.map((event) => ({
        event,
        on: LOCKED_EVENTS.has(event) || (own.get(event)?.isOn ?? eventOnAtFirst(event)),
        lockedOn: LOCKED_EVENTS.has(event),
        wordings: wordings.get(event)?.items.length ?? 0,
        waiting: event === 'installment' && !billing ? 0 : (waits.get(event) ?? 0),
      })),
      quiet: { from: MESSAGE_RULES.quietFrom, to: MESSAGE_RULES.quietTo },
      whatsapp: (await carrierOf(tx, scope.tenantId, now)).state,
      version: versionOf(rows),
    };
  }

  switch(
    scope: RequestScope,
    of: { event: ClinicEvent; input: SwitchMessagingEvent; billing: boolean; requestId: string },
  ): Promise<MessagingEvents> {
    const { event, input, billing, requestId } = of;
    if (!input.on && LOCKED_EVENTS.has(event)) throw new ApiError(409, 'event_locked');
    return this.tenants.run(scope, async (tx) => {
      const now = this.clock.now();
      // First the clinic's WhatsApp row, then its messages: the worker's order.
      await sessionRow(tx, { lock: true });
      // Every switch has its row, so that holding them all orders two members' changes.
      await tx
        .insert(messageEvent)
        .values(
          CLINIC_EVENTS.map((e) => ({
            tenantId: scope.tenantId,
            event: e,
            isOn: eventOnAtFirst(e),
          })),
        )
        .onConflictDoNothing({ target: [messageEvent.tenantId, messageEvent.event] });
      const rows = await tx
        .select()
        .from(messageEvent)
        .orderBy(asc(messageEvent.event))
        .for('update');
      const row = rows.find((r) => r.event === event);
      if (!row) throw new Error('message event not found');
      // The same command again: written once.
      if (row.commandId !== input.commandId) {
        if (versionOf(rows) !== input.expectVersion) throw new ApiError(409, 'stale');
        if (row.isOn !== input.on) await this.#set(tx, scope, { row, input, requestId, now });
      }
      return this.#list(tx, scope, billing);
    });
  }

  async #set(
    tx: Tx,
    scope: RequestScope,
    of: { row: EventRow; input: SwitchMessagingEvent; requestId: string; now: Date },
  ): Promise<void> {
    const { row, input, now } = of;
    const { event } = row;
    await tx
      .update(messageEvent)
      .set({
        isOn: input.on,
        version: row.version + 1,
        commandId: input.commandId,
        changedBy: scope.userId,
        updatedAt: now,
      })
      .where(eq(messageEvent.event, event));
    await audit(tx, scope, 'messaging.event_switched', of.requestId, { event, on: input.on });
    if (input.on) {
      if (event === 'reminder' || event === 'reminder_soon') await planReminders(tx, event, now);
      return;
    }
    const waiting = await tx
      .select({ id: message.id, branchId: message.branchId })
      .from(message)
      .where(and(eq(message.event, event), eq(message.state, 'waiting')));
    await drop(tx, waiting, 'event_off', now);
  }

  wordings(scope: RequestScope, event: ClinicEvent): Promise<MessageWordings> {
    return this.tenants.run(scope, (tx) => this.#wordings(tx, event));
  }

  async #wordings(tx: Tx, event: ClinicEvent): Promise<MessageWordings> {
    const now = (await wordingsNow(tx, [event])).get(event);
    const sample = sampleValues(this.clock.now());
    const keys = Object.entries(EVENT_PLACEHOLDERS[event]) as [
      MessagePlaceholderKey,
      'required' | 'optional',
    ][];
    return {
      event,
      items: [...(now?.items ?? ORIGINAL_WORDINGS[event])],
      placeholders: keys.map(([key, need]) => ({ key, required: need === 'required' })),
      original: [...ORIGINAL_WORDINGS[event]],
      sample: keys.map(([key]) => ({ key, value: sample[key] })),
      maxLength: MESSAGE_RULES.textMax,
      version: now?.version ?? 0,
    };
  }

  async save(
    scope: RequestScope,
    event: ClinicEvent,
    input: SaveMessageWordings,
    requestId: string,
  ): Promise<MessageWordings> {
    const faults = input.items.flatMap((text, i) => {
      const reason = wordingFault(event, text);
      return reason === null
        ? []
        : [{ path: `body.items.${String(i)}`, code: 'custom' as const, reason }];
    });
    if (faults.length > 0) throw new RequestValidationError(faults);
    return this.#write(scope, event, { ...input, requestId }, 'messaging.wordings_saved');
  }

  restore(
    scope: RequestScope,
    event: ClinicEvent,
    input: RestoreMessageWordings,
    requestId: string,
  ): Promise<MessageWordings> {
    const items = [...ORIGINAL_WORDINGS[event]];
    return this.#write(scope, event, { ...input, items, requestId }, 'messaging.wordings_restored');
  }

  #write(
    scope: RequestScope,
    event: ClinicEvent,
    of: { commandId: string; items: string[]; expectVersion: number; requestId: string },
    name: AuditEventName,
  ): Promise<MessageWordings> {
    return this.tenants.run(scope, async (tx) => {
      const [again] = await tx
        .select({ event: messageWordingSet.event })
        .from(messageWordingSet)
        .where(eq(messageWordingSet.commandId, of.commandId));
      if (again) {
        if (again.event !== event) throw new ApiError(409, 'command_id_taken');
        return this.#wordings(tx, event);
      }
      const [last] = await tx
        .select({ version: messageWordingSet.version })
        .from(messageWordingSet)
        .where(eq(messageWordingSet.event, event))
        .orderBy(desc(messageWordingSet.version))
        .limit(1);
      const version = last?.version ?? 0;
      if (version !== of.expectVersion) throw new ApiError(409, 'stale');
      const written = await tx
        .insert(messageWordingSet)
        .values({
          tenantId: scope.tenantId,
          event,
          version: version + 1,
          items: of.items,
          commandId: of.commandId,
          createdBy: scope.userId,
          createdAt: this.clock.now(),
        })
        .onConflictDoNothing()
        .returning({ id: messageWordingSet.id });
      // Another member saved at the same moment.
      if (written.length === 0) throw new ApiError(409, 'stale');
      await audit(tx, scope, name, of.requestId, { event, wordings: of.items.length });
      return this.#wordings(tx, event);
    });
  }
}

async function audit(
  tx: Tx,
  scope: RequestScope,
  event: AuditEventName,
  requestId: string,
  data: Record<string, string | number | boolean>,
): Promise<void> {
  await tx.insert(auditEvent).values({
    tenantId: scope.tenantId,
    actorId: scope.userId,
    targetId: scope.tenantId,
    event,
    requestId,
    data,
  });
}
