// Spec A-09 criteria 8, 12, 22 (slice A-09-04): an installment nobody could be told of is reception's
// row, without an amount; to a member without `billing.view` it does not exist: not in the list, the
// menu's count, the chart's messages, nor by its id.
import { randomUUID } from 'node:crypto';
import type { MessageHistory, TaskList } from '@shifa/contracts';
import { message, messageTask, patientTreatingDoctor } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MessageEngine } from '../../src/modules/messaging/index.ts';
import { dayPlus, planOf } from '../billing/credit-support.ts';
import { parsed } from '../billing/invoices-support.ts';
import { issuedFor, type PaymentWorld, paymentWorld } from '../billing/payments-support.ts';
import { registered } from '../patients/support.ts';
import { DAY, moveTo } from '../queue/support.ts';
import { activeMember } from '../team/support.ts';
import { ok } from './reception-support.ts';
import { call } from './support.ts';

let w: PaymentWorld;
let assistant: { cookie: string };
let patientId: string;
let messageId: string;
let taskId: string;

beforeAll(async () => {
  w = await paymentWorld(2026_12_24_45);
  const { world, clinic } = w.day;
  assistant = await activeMember(world, clinic, [{ role: 'assistant', branchId: null }]);
  // The clock moves with every session kept awake.
  w.day.cookies.add(assistant.cookie);
  patientId = (await registered(world, w.owner)).id;
  const invoice = await issuedFor(w, patientId, [{ serviceId: w.services.implant }]);
  parsed(
    await planOf(w, invoice, {
      downPayment: '0',
      installments: [
        { dueDate: dayPlus(DAY, 1), amount: '2000' },
        { dueDate: dayPlus(DAY, 9), amount: '3000' },
      ],
    }),
  );
  const round = () => world.app.app.get(MessageEngine).run();
  await round();
  await moveTo(w.day, '12:01');
  await round();
  const db = superuserDb(workerDatabaseName());
  const [row] = await db
    .select({ id: message.id, task: messageTask.id })
    .from(message)
    .innerJoin(messageTask, eq(messageTask.messageId, message.id))
    .where(eq(message.patientId, patientId));
  if (!row) throw new Error('no task');
  messageId = row.id;
  taskId = row.task;
}, 300_000);
afterAll(async () => {
  await w.day.world.app.app.close();
});

const read = (url: string, cookie: string) => call(w.day.world.app, 'GET', url, cookie);

describe("an installment's task", () => {
  it('names the patient and the day, and no amount', async () => {
    const list = ok<TaskList>(
      await read(`/messaging/tasks?branchId=${w.branchId}&filter=all`, w.desk.cookie),
    );
    const [task] = list.items;
    expect(task).toMatchObject({
      id: taskId,
      event: 'installment',
      reason: 'whatsapp_stopped',
      appointment: null,
      dueDate: dayPlus(DAY, 1),
    });
    expect(task?.text).toBeTruthy();
    expect(JSON.stringify(task)).not.toMatch(/2000|20[.,]00|USD/);
  });

  it('does not exist for a member without `billing.view`', async () => {
    const chart = `/patients/${patientId}/messages`;
    const text = `/messaging/messages/${messageId}/text`;
    const seen = ok<MessageHistory>(await read(chart, w.desk.cookie));
    expect(seen.items.map((m) => m.event)).toEqual(['installment']);
    expect((await read(text, w.desk.cookie)).statusCode).toBe(200);
    expect(ok<MessageHistory>(await read(chart, assistant.cookie)).items).toEqual([]);
    expect((await read(text, assistant.cookie)).statusCode).toBe(404);
  });

  it('a doctor knows only of the patients they treat, as in billing', async () => {
    const chart = `/patients/${patientId}/messages`;
    const text = `/messaging/messages/${messageId}/text`;
    const treats = async (yes: boolean) => {
      const db = superuserDb(workerDatabaseName());
      await db.delete(patientTreatingDoctor).where(eq(patientTreatingDoctor.patientId, patientId));
      if (!yes) return;
      await db.insert(patientTreatingDoctor).values({
        tenantId: w.day.clinic.clinicId,
        patientId,
        memberId: w.doctor.membershipId,
        addedBy: randomUUID(),
      });
    };
    await treats(false);
    expect(ok<MessageHistory>(await read(chart, w.doctor.cookie)).items).toEqual([]);
    expect((await read(text, w.doctor.cookie)).statusCode).toBe(404);
    await treats(true);
    expect(ok<MessageHistory>(await read(chart, w.doctor.cookie)).items).toHaveLength(1);
    expect((await read(text, w.doctor.cookie)).statusCode).toBe(200);
  });
});
