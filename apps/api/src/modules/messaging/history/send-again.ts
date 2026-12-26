// An appointment's message sent again by a member (spec A-09 criteria 3, 37, 38; slice A-09-04; gap 5),
// in the transaction of the appointments module, which holds the appointment and checked who asks.
// Nothing that left goes twice: what arrived answers 409 `already_sent`, what waits
// `already_waiting`, and a doubtful one comes back only as a member's task.
import { Inject, Injectable } from '@nestjs/common';
import type { MessageSentAgain, ResendableEvent } from '@shifa/contracts';
import { message, messageTask, type TaskReason, type Tx } from '@shifa/db';
import { and, desc, eq } from 'drizzle-orm';
import { ApiError } from '../../../platform/errors.ts';
import { auditAsked, type MessagingWho } from '../access.ts';
import {
  type AppointmentRow,
  expectedAt,
  freeKey,
  keyOf,
  messageOf,
  zonesOf,
} from '../engine/appointments.ts';
import { carrierOf, lateReason, refusalOf, wordsOf } from '../engine/carrier.ts';
import { chartFacts } from '../engine/content.ts';
import { eventsOn, type MessageRow, plan, toTasks } from '../engine/ledger.ts';
import { heardBy, PATIENT_APP_PORT, type PatientAppPort } from '../engine/ports.ts';
import { newsWindow } from '../engine/timing.ts';
import type { TaskRow } from '../tasks/no-reply.ts';
import { UNTOUCHED, writeTask } from '../tasks/task-writes.ts';
import { taskView, writerOf } from '../tasks/tasks.service.ts';
import { headsOf } from './heads.ts';

/** What the appointment is now, beside the row its messages are of. */
type Subject = AppointmentRow & { status: string; approval: string | null };

const notTrue = () => new ApiError(409, 'not_true_now');

interface Written {
  row: MessageRow;
  task: TaskRow | null;
}

@Injectable()
export class SendAgain {
  constructor(@Inject(PATIENT_APP_PORT) private readonly app: PatientAppPort) {}

  async send(
    tx: Tx,
    who: MessagingWho,
    row: Subject,
    asked: { event: ResendableEvent; commandId: string; now: Date; requestId: string },
  ): Promise<MessageSentAgain> {
    const { event, commandId, now, requestId } = asked;
    const memberId = await writerOf(tx, who);
    const answer = async (of: Written): Promise<MessageSentAgain> => {
      const [head] = await headsOf(tx, who, [of.row]);
      if (!head) throw new Error('message not read');
      const open = of.task?.state === 'open' ? of.task : null;
      return {
        message: head,
        task: open && (await taskView(tx, who, { row: of.row, task: open }, { memberId, now })),
      };
    };
    const before = await sentBefore(tx, row, event);
    const same = before.find((b) => b.row.commandId === commandId);
    if (same) return answer(same);
    await assertTrue(tx, row, event, now);
    // Of this very time, newest first; an earlier time's messages say nothing of it.
    const of = before.filter(
      (b) =>
        b.row.subjectAt?.getTime() === row.startsAt.getTime() &&
        b.row.queueNumber === row.queueNumber &&
        b.row.doctorMemberId === row.memberId,
    );
    const doubtful = standing(of);
    const written = doubtful
      ? await askMember(tx, doubtful, commandId, now)
      : await this.#write(tx, row, { event, commandId, now });
    await auditAsked(tx, who, 'messaging.sent_again', {
      targetId: row.id,
      requestId,
      message: written.row,
    });
    return answer(written);
  }

  async #write(
    tx: Tx,
    row: Subject,
    { event, commandId, now }: { event: ResendableEvent; commandId: string; now: Date },
  ): Promise<Written> {
    const zone = (await zonesOf(tx, [row.branchId])).get(row.branchId) ?? 'UTC';
    const key = await freeKey(tx, keyOf(event, row));
    const window = newsWindow({ now, by: expectedAt(row), zone, key });
    const values = messageOf(event, row, key, window ?? { dueAt: now, latestAt: now });
    const [written] = await plan(tx, [{ ...values, commandId }], now);
    // The appointment is held, so nobody else took the key.
    if (!written) throw new Error('message not planned');
    const reason = await this.#byHand(tx, written, window === null, now);
    if (reason === null) return { row: written, task: null };
    await toTasks(tx, [{ row: written, reason }], now);
    return reread(tx, written.id);
  }

  /** Why a member must send it, known at once; null while a channel may carry it. */
  async #byHand(tx: Tx, row: MessageRow, late: boolean, now: Date): Promise<TaskReason | null> {
    const { session, state } = await carrierOf(tx, row.tenantId, now);
    const phone = (await chartFacts(tx, [row.patientId])).get(row.patientId)?.phone ?? '';
    const words = await wordsOf(tx, [phone], session?.numberE164 ?? null);
    const refusal = refusalOf(words.get(phone), state);
    if (late) return lateReason(refusal);
    // The patient's app is tried by the worker, before any member.
    const { patientId } = row;
    const accounts = await this.app.devices(tx, [{ patientId, phoneE164: phone }], now);
    return heardBy(accounts, row).length > 0 ? null : refusal;
  }
}

/** The appointment's messages of `event`, newest first, held with their tasks. */
function sentBefore(tx: Tx, row: Subject, event: ResendableEvent): Promise<Written[]> {
  return tx
    .select({ row: message, task: messageTask })
    .from(message)
    .leftJoin(messageTask, eq(messageTask.messageId, message.id))
    .where(and(eq(message.appointmentId, row.id), eq(message.event, event)))
    .orderBy(desc(message.createdAt), desc(message.id))
    .for('update', { of: message });
}

/** 409 `not_true_now`: the appointment is not what the message would say, or nobody hears of it. */
async function assertTrue(tx: Tx, row: Subject, event: ResendableEvent, now: Date): Promise<void> {
  if (row.source === 'walk_in' || expectedAt(row) <= now) throw notTrue();
  // A request the clinic never accepted was no booking, and ended as none (A-11a-04).
  if (row.approval === 'waiting') throw notTrue();
  const wanted =
    event === 'cancelled'
      ? row.status === 'cancelled'
      : row.status === 'booked' || row.status === 'confirmed';
  if (!wanted || !(await eventsOn(tx)).has(event)) throw notTrue();
  if (event !== 'moved') return;
  // Never moved, there is nothing to tell again.
  const [told] = await tx
    .select({ id: message.id })
    .from(message)
    .where(and(eq(message.appointmentId, row.id), eq(message.event, 'moved')))
    .limit(1);
  if (!told) throw notTrue();
}

/** 409 when it waits or arrived; the doubtful one; null when it never left. */
function standing(of: readonly Written[]): Written | null {
  for (const { row, task } of of) {
    const open = task?.state === 'open';
    if (row.state === 'waiting' || row.state === 'sending' || (row.state === 'manual' && open)) {
      throw new ApiError(409, 'already_waiting');
    }
  }
  const arrived = ['sent', 'delivered', 'read', 'manual', 'called'];
  if (of.some(({ row }) => arrived.includes(row.state))) throw new ApiError(409, 'already_sent');
  return of.find(({ row }) => row.state === 'maybe') ?? null;
}

/** «ربما أُرسلت» is a person's to judge: its task, open again if it was closed or put aside. */
async function askMember(
  tx: Tx,
  { row, task }: Written,
  commandId: string,
  now: Date,
): Promise<Written> {
  if (task?.state === 'open') return { row, task };
  if (task === null) {
    await toTasks(tx, [{ row, reason: 'maybe_sent' }], now);
  } else {
    await writeTask(
      tx,
      task,
      { ...UNTOUCHED, state: 'open', reason: 'maybe_sent', closesAt: row.endsAt },
      now,
    );
  }
  await tx.update(message).set({ commandId }).where(eq(message.id, row.id));
  return reread(tx, row.id);
}

async function reread(tx: Tx, messageId: string): Promise<Written> {
  const [found] = await tx
    .select({ row: message, task: messageTask })
    .from(message)
    .leftJoin(messageTask, eq(messageTask.messageId, message.id))
    .where(eq(message.id, messageId));
  if (!found) throw new Error('message not read');
  return found;
}
