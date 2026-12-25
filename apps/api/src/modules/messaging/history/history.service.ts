// The chart's «الرسائل» and the text of one message (spec A-09 criterion 12; slice A-09-04). A text
// is rebuilt from the wording it was sent with and the fields it spoke of; it is kept nowhere.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { type MessageHistory, type MessageText, ORIGINAL_WORDINGS } from '@shifa/contracts';
import { message, messageWordingSet, type Tx } from '@shifa/db';
import { and, eq } from 'drizzle-orm';
import { TenantDb } from '../../../access/index.ts';
import { CLOCK, type Clock } from '../../../platform/clock.ts';
import { ApiError } from '../../../platform/errors.ts';
import { chartForDetail } from '../../patients/index.ts';
import { isSupport, type MessagingWho, readableOf, rolesIn } from '../access.ts';
import { type TextFacts, textFacts, textOf, type Wordings } from '../engine/content.ts';
import type { MessageRow } from '../engine/ledger.ts';
import { sessionRow } from '../session-store.ts';
import { auditedMessages, messageHistory } from './heads.ts';

@Injectable()
export class MessageHistoryService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  ofChart(
    who: MessagingWho,
    patientId: string,
    cursor: string | undefined,
    requestId: string,
  ): Promise<MessageHistory> {
    return auditedMessages(this.tenants, who, requestId, async (tx) => {
      await assertChart(tx, who, patientId);
      return { answer: await messageHistory(tx, who, { patientId, cursor }), patientId };
    });
  }

  text(who: MessagingWho, id: string, requestId: string): Promise<MessageText> {
    // A text holds a name: nobody of support reads one.
    if (isSupport(who)) throw new ApiError(403, 'support_read_only');
    return auditedMessages(this.tenants, who, requestId, async (tx) => {
      const [found] = await tx.select().from(message).where(eq(message.id, id));
      if (!found) throw new NotFoundException();
      await assertChart(tx, who, found.patientId);
      const [row] = await readableOf(tx, who, [found]);
      if (!row) throw new NotFoundException();
      const number = (await sessionRow(tx))?.numberE164 ?? null;
      const facts = await textFacts(tx, who.scope.tenantId, [row], number);
      const { text } = textOf(row, await asSent(tx, row, facts), row.sentAt ?? this.clock.now());
      return { answer: { text }, patientId: row.patientId };
    });
  }
}

/** 404 unless the member sees the chart ("my patients only"), whatever its state. */
async function assertChart(tx: Tx, who: MessagingWho, patientId: string): Promise<void> {
  const roles = rolesIn(who.principal, who.scope.branchId);
  const chart = await chartForDetail(tx, who.scope, roles, patientId);
  if (chart === null) throw new NotFoundException();
}

/** The one wording it was sent with; one that has not left has the wordings of now. */
async function asSent(tx: Tx, row: MessageRow, facts: TextFacts): Promise<TextFacts> {
  const { event, wordingVersion: version, wordingIndex: index } = row;
  if (version === null || index === null) return facts;
  const items = version === 0 ? ORIGINAL_WORDINGS[event] : await savedWordings(tx, row, version);
  const item = items[index];
  if (item === undefined) return facts;
  const only: Wordings = { version, items: [item] };
  return { ...facts, wordings: new Map([[event, only]]) };
}

async function savedWordings(tx: Tx, row: MessageRow, version: number): Promise<string[]> {
  const [saved] = await tx
    .select({ items: messageWordingSet.items })
    .from(messageWordingSet)
    .where(and(eq(messageWordingSet.event, row.event), eq(messageWordingSet.version, version)));
  return saved?.items ?? [];
}
