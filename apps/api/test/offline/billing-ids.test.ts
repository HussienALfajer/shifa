// Backlog taken by slice A-06-08 (A-06-04b, OD-180): one command id space. A command id a queue
// write used answers 409 `command_id_taken` on a billing write and the other way round, and an
// offline billing command's id is taken for the online writes too, so a device's retry can never
// land on a different write.
import { randomUUID } from 'node:crypto';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { visitOf } from '../billing/invoices-support.ts';
import { issued, paid, payOf } from '../billing/payments-support.ts';
import { arriveOf, command } from '../queue/support.ts';
import { type CashWorld, cashWorld, deskOne, payCmd } from './billing-support.ts';

let w: CashWorld;

beforeAll(async () => {
  w = await cashWorld(2026_12_145);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const codeOf = (res: LightMyRequestResponse) => res.json<{ error: { code: string } }>().error.code;

describe('one command id space', () => {
  it('refuses a queue write’s id on a billing payment', async () => {
    const { appointmentId } = await visitOf(w, '09:00');
    const body = command(w.day.clock);
    expect((await arriveOf(w.day.world.app, w.desk.cookie, appointmentId, body)).statusCode).toBe(
      200,
    );
    const { invoice } = await issued(w, '09:10', [{ serviceId: w.services.visit }]);
    const res = await payOf(w, {
      invoiceIds: [invoice.id],
      tenders: [{ currency: 'SYP', amount: '150000' }],
      commandId: body.commandId,
    });
    expect(res.statusCode).toBe(409);
    expect(codeOf(res)).toBe('command_id_taken');
  });

  it('refuses a billing payment’s id on a queue write', async () => {
    const { invoice } = await issued(w, '09:20', [{ serviceId: w.services.visit }]);
    const commandId = randomUUID();
    paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'SYP', amount: '150000' }],
        commandId,
      }),
    );
    const { appointmentId } = await visitOf(w, '09:30');
    const res = await arriveOf(
      w.day.world.app,
      w.desk.cookie,
      appointmentId,
      command(w.day.clock, { commandId }),
    );
    expect(res.statusCode).toBe(409);
    expect(codeOf(res)).toBe('command_id_taken');
  });

  it('takes an offline billing command’s id for the online writes', async () => {
    const { invoice } = await issued(w, '09:40', [{ serviceId: w.services.visit }]);
    const pay = payCmd(w, {
      invoiceRefs: [invoice.id],
      tenders: [{ currency: 'SYP', amount: '50000' }],
      dueSeen: '150000',
      provisionalNumber: 1,
    });
    expect((await deskOne(w, pay)).outcome).toBe('applied');
    const res = await payOf(w, {
      invoiceIds: [invoice.id],
      tenders: [{ currency: 'SYP', amount: '50000' }],
      commandId: pay.commandId,
    });
    expect(res.statusCode).toBe(409);
    expect(codeOf(res)).toBe('command_id_taken');
    const { appointmentId } = await visitOf(w, '09:50');
    const queue = await arriveOf(
      w.day.world.app,
      w.desk.cookie,
      appointmentId,
      command(w.day.clock, { commandId: pay.commandId }),
    );
    expect(queue.statusCode).toBe(409);
    expect(codeOf(queue)).toBe('command_id_taken');
  });
});
