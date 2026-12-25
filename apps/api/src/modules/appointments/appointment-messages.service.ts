// An appointment's messages (spec A-09 criteria 12, 37; slice A-09-04): whoever sees the appointment
// sees how its messages stand (a doctor their own), and a member who sends messages in its branch
// sends one again. This module holds the appointment and decides who sees it; messaging does the rest.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { MessageHistory, MessageSentAgain, SendMessageAgain } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import {
  assertSends,
  auditedMessages,
  type MessagingWho,
  messageHistory,
  SendAgain,
} from '../messaging/index.ts';
import { chartForDetail } from '../patients/index.ts';
import { type AppointmentRow, findAppointment } from './appointment-store.ts';
import { assertCalendar, rolesIn, viewReach } from './booking-access.ts';
import { lockAppointment } from './lifecycle-store.ts';

@Injectable()
export class AppointmentMessagesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(SendAgain) private readonly again: SendAgain,
  ) {}

  list(who: MessagingWho, id: string, requestId: string): Promise<MessageHistory> {
    return auditedMessages(this.tenants, who, requestId, async (tx) => {
      const { patientId } = await seen(tx, who, await findAppointment(tx, id));
      return { answer: await messageHistory(tx, who, { patientId, appointmentId: id }), patientId };
    });
  }

  send(
    who: MessagingWho,
    id: string,
    input: SendMessageAgain,
    requestId: string,
  ): Promise<MessageSentAgain> {
    return this.tenants.run(who.scope, async (tx) => {
      const row = await seen(tx, who, await lockAppointment(tx, id));
      assertSends(who, row.branchId);
      return this.again.send(tx, who, row, { ...input, now: this.clock.now(), requestId });
    });
  }
}

/** The appointment as its reader may see it: their calendar, and a chart that is theirs; else 404. */
async function seen(
  tx: Tx,
  who: MessagingWho,
  row: AppointmentRow | undefined,
): Promise<AppointmentRow> {
  if (!row) throw new NotFoundException();
  const { permissions, principal, scope } = who;
  await assertCalendar(tx, viewReach(permissions, principal), scope.userId, row.memberId);
  const chart = await chartForDetail(tx, scope, rolesIn(principal, row.branchId), row.patientId);
  if (chart === null) throw new NotFoundException();
  return row;
}
