// Audit SCH-02 and BIL-2: an outbox kept over a closed day. Money already in the drawer and a chart
// already registered are taken up to `maxAgeDays`; a queue change of a day that is over is the
// readable conflict `not_today`, never a refusal. The age is judged by the device's time corrected
// with its measured offset from the server's (`sentAt`), so a slow or dead clock loses nothing. An
// invoice whose appointment changed online meanwhile is issued without the link, not refused.
import { randomUUID } from 'node:crypto';
import { OFFLINE_COMMAND_RULES } from '@shifa/contracts';
import { billingCommand } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cancel, detail } from '../appointments/lifecycle-support.ts';
import { visitOf } from '../billing/invoices-support.ts';
import { setKey } from '../billing/payments-support.ts';
import { PASSWORD, sessionCookie, signIn } from '../identity/support.ts';
import { chartInput } from '../patients/support.ts';
import { activeMember, eventsOf, registerOf } from '../queue/support.ts';
import {
  type CashWorld,
  cashWorld,
  type Desk,
  deskFor,
  invoiceRow,
  issueCmd,
  movementsOf,
  payCmd,
  refundCmd,
  syncFrom,
} from './billing-support.ts';
import { type Cmd, cmd, uploaded, uploadOf } from './commands-support.ts';

const HOUR = 3_600_000;

let w: CashWorld;
const desks: { phone: string; desk: Desk }[] = [];
const visits: { patientId: string; appointmentId: string }[] = [];

beforeAll(async () => {
  w = await cashWorld(2026_12_261);
  for (let i = 0; i < 2; i += 1) {
    const m = await activeMember(w.day.world, w.day.clinic, [
      { role: 'receptionist', branchId: null },
    ]);
    await setKey(w, m, 'billing.refund', true);
    desks.push({ phone: m.phone, desk: await deskFor(w, m.cookie) });
  }
  for (const time of ['09:00', '09:10']) visits.push(await visitOf(w, time));
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const visit = (i: number) => {
  const v = visits[i];
  if (!v) throw new Error('no visit');
  return v;
};

/** One evening's work of a desk, all offline: a chart, its invoice, its payment, a refund. */
function evening(desk: Desk, n: number) {
  const register = cmd(w.day, 'register_patient', {
    patient: chartInput(w.day.world.phone()),
    provisionalFileNumber: 9000 + n,
  });
  const lines = [{ serviceId: w.services.visit, unitPrice: '150000' }];
  const issue = issueCmd(
    w,
    { patientRef: register.commandId, lines, provisionalNumber: n },
    desk.snap,
  );
  const pay = payCmd(
    w,
    {
      invoiceRefs: [issue.commandId],
      tenders: [{ currency: 'SYP', amount: '150000' }],
      dueSeen: '150000',
      provisionalNumber: n,
      sessionId: desk.session.id,
    },
    desk.snap,
  );
  const refund = refundCmd(
    w,
    {
      receiptRef: pay.commandId,
      refundLines: [{ currency: 'SYP', amount: '50000' }],
      provisionalNumber: n + 1,
      sessionId: desk.session.id,
    },
    desk.snap,
  );
  return { register, issue, pay, refund, all: [register, issue, pay, refund] };
}

/** The member signs in again with the device they had (a session ends within 12 hours). */
async function again(i: number): Promise<Desk> {
  const held = desks[i];
  if (!held) throw new Error('no desk');
  const res = await signIn(w.day.world.app, held.phone, PASSWORD);
  if (res.statusCode !== 200) throw new Error(`sign-in: ${String(res.statusCode)} ${res.body}`);
  const cookie = sessionCookie(res);
  const bound = await registerOf(w.day.world.app, cookie, {
    label: `desk-${randomUUID().slice(0, 8)}`,
    deviceId: held.desk.deviceId,
  });
  if (bound.statusCode >= 300) throw new Error(`device: ${bound.body}`);
  return { ...held.desk, cookie };
}

const outcomes = (rows: readonly { outcome: string }[]) => rows.map((r) => r.outcome);
const deskOf = (i: number) => {
  const d = desks[i];
  if (!d) throw new Error('no desk');
  return d.desk;
};
const later = (command: Cmd, ms: number): Cmd => ({
  ...command,
  deviceTime: new Date(Date.parse(command.deviceTime) + ms).toISOString(),
});

describe('an invoice whose appointment was cancelled online meanwhile', () => {
  it('is issued without the link, and its payment is recorded', async () => {
    const desk = deskOf(0);
    const { patientId, appointmentId } = visit(0);
    const lines = [{ serviceId: w.services.visit, unitPrice: '150000' }];
    const issue = issueCmd(
      w,
      { patientRef: patientId, appointmentId, lines, provisionalNumber: 50 },
      desk.snap,
    );
    const pay = payCmd(
      w,
      {
        invoiceRefs: [issue.commandId],
        tenders: [{ currency: 'SYP', amount: '150000' }],
        dueSeen: '150000',
        provisionalNumber: 50,
        sessionId: desk.session.id,
      },
      desk.snap,
    );
    const app = w.day.world.app;
    const { updatedAt } = await detail(app, w.owner, appointmentId);
    const cancelled = await cancel(app, w.owner, appointmentId, {
      reason: 'patient_request',
      expectedUpdatedAt: updatedAt,
    });
    expect(cancelled.statusCode, cancelled.body).toBe(200);
    const [issued, paid] = await syncFrom(w, desk, [issue, pay]);
    expect(issued?.outcome).toBe('applied');
    expect(paid?.outcome).toBe('applied');
    expect((await invoiceRow(issued?.created?.invoiceId ?? '')).appointmentId).toBeNull();
  });
});

describe('an outbox sent after a closed day', () => {
  let work: ReturnType<typeof evening>;
  let arrive: Cmd;
  let tooLate: ReturnType<typeof evening>;
  let behind: ReturnType<typeof evening>;

  it('39 hours: the money and the chart are taken, the queue change is not_today', async () => {
    work = evening(deskOf(0), 60);
    tooLate = evening(deskOf(0), 70);
    behind = evening(deskOf(1), 80);
    arrive = cmd(w.day, 'arrive', { appointmentId: visit(1).appointmentId });
    w.day.cookies.clear();
    w.day.clock.advanceBy(39 * HOUR);
    const desk = await again(0);
    const [walk, ...money] = await syncFrom(w, desk, [arrive, ...work.all]);
    expect(walk?.outcome).toBe('conflict');
    expect(walk?.conflict).toEqual({
      code: 'not_today',
      detail: { byName: null, at: null, deviceLabel: null },
    });
    const events = await eventsOf(w.day.clinic.clinicId, visit(1).appointmentId);
    expect(events.filter((e) => e.kind === 'arrived')).toHaveLength(0);
    // The drawer's session is past its day: written, and listed for review.
    expect(outcomes(money)).toEqual(['applied', 'applied', 'conflict', 'conflict']);
    expect(money[2]?.conflict?.code).toBe('session_past_day');
    const cash = async (r: (typeof money)[number] | undefined) =>
      (await movementsOf(r?.created?.receiptId ?? '')).map((m) => m.amountMinor);
    expect(await cash(money[2])).toEqual([150_000n]);
    expect(await cash(money[3])).toEqual([-50_000n]);
  });

  it('a clock two days behind: applies, at the time the server works out', async () => {
    const desk = await again(1);
    const slow = -50 * HOUR;
    // Made just now, on a clock 50 hours behind: 50 hours old without the correction.
    const sent = behind.all.map((c) => later(c, slow + 39 * HOUR));
    const sentAt = new Date(w.day.clock.now().getTime() + slow).toISOString();
    const { results } = uploaded(
      await uploadOf(w.day, desk.cookie, desk.deviceId, sent, { sentAt }),
    );
    expect(outcomes(results)).toEqual(['applied', 'applied', 'conflict', 'conflict']);
    const [kept] = await superuserDb(workerDatabaseName())
      .select()
      .from(billingCommand)
      .where(eq(billingCommand.id, behind.pay.commandId));
    expect(kept?.deviceTime.getTime()).toBe(w.day.clock.now().getTime());
  });

  it('past the limit: refused too_old, and what depended on it with it', async () => {
    // The first evening's outbox was made 39 hours ago already.
    w.day.clock.advanceBy(OFFLINE_COMMAND_RULES.maxAgeDays * 24 * HOUR - 38 * HOUR);
    const desk = await again(0);
    const results = await syncFrom(w, desk, tooLate.all);
    expect(results.map((r) => r.rejected?.code)).toEqual(Array(4).fill('too_old'));
  });
});
