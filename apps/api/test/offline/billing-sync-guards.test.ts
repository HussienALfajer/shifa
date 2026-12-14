// Spec A-06 criteria 27, 28 (slice A-06-08, review findings): what guards an offline billing
// command at sync. A command id an online write of the same member and kind already used answers
// that write (`replayed`, its receipt); a queue write's id is `command_id_taken`. A session that
// is not open takes late rows only when it is the one the device's last snapshot gave it (or ended
// after it): an older session the member once held is `no_session`. A deposit to credit on the
// held session closed meanwhile is kept late (`session_closed`). A cursor whose snapshot carried
// billing is refused (410) to a member without `billing.charge`, so the device re-snapshots.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { creditSum } from '../billing/credit-support.ts';
import { visitOf } from '../billing/invoices-support.ts';
import { issued, openSession, paid, payOf } from '../billing/payments-support.ts';
import { arriveOf, command, moveTo } from '../queue/support.ts';
import { post } from '../scheduling/support.ts';
import {
  type CashWorld,
  cashWorld,
  type Desk,
  deskFor,
  deskOne,
  freshId,
  oneFrom,
  payCmd,
  receiptRow,
  seenOf,
  sessionRow,
} from './billing-support.ts';
import { cmd } from './commands-support.ts';
import { changesOf, snapshot } from './support.ts';

let w: CashWorld;
let other: Desk;

beforeAll(async () => {
  w = await cashWorld(2026_12_148);
  other = await deskFor(w, (await w.day.member('receptionist')).cookie);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

/** Counts `desk`'s drawer at the float (nothing sold): the session closes. */
async function closeAtFloat(desk: Desk, sessionId: string) {
  const res = await post(
    w.day.world.app,
    `/billing/sessions/${sessionId}/count`,
    {
      commandId: freshId(),
      counts: [
        { currency: 'SYP', amount: '500000' },
        { currency: 'TRY', amount: '100000' },
        { currency: 'USD', amount: '10000' },
      ],
    },
    desk.cookie,
  );
  expect(res.statusCode).toBe(200);
  expect((await sessionRow(sessionId)).state).toBe('closed');
}

describe('a command id used before', () => {
  it('answers the online payment of the same member that used it: replayed', async () => {
    const { invoice } = await issued(w, '09:00', [{ serviceId: w.services.visit }]);
    const commandId = freshId();
    const online = paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'SYP', amount: '150000' }],
        commandId,
      }),
    );
    const r = await deskOne(w, {
      ...payCmd(w, {
        invoiceRefs: [invoice.id],
        tenders: [{ currency: 'SYP', amount: '150000' }],
        dueSeen: '150000',
        provisionalNumber: 1,
      }),
      commandId,
    });
    expect(r.outcome).toBe('replayed');
    expect(r.created?.receiptId).toBe(online.receipt.id);
  });

  it('refuses a queue write’s id: command_id_taken', async () => {
    const { appointmentId } = await visitOf(w, '09:10');
    const body = command(w.day.clock);
    expect((await arriveOf(w.day.world.app, w.desk.cookie, appointmentId, body)).statusCode).toBe(
      200,
    );
    const { invoice } = await issued(w, '09:20', [{ serviceId: w.services.visit }]);
    const r = await deskOne(w, {
      ...payCmd(w, {
        invoiceRefs: [invoice.id],
        tenders: [{ currency: 'SYP', amount: '150000' }],
        dueSeen: '150000',
        provisionalNumber: 2,
      }),
      commandId: body.commandId,
    });
    expect(r.outcome).toBe('rejected');
    expect(r.rejected?.code).toBe('command_id_taken');
  });
});

describe('the session an offline command names', () => {
  it('is never an older session the member once held: no_session', async () => {
    const old = other.session.id;
    await closeAtFloat(other, old);
    await moveTo(w.day, '10:00');
    const fresh = await openSession(w, { cookie: other.cookie, userId: '', membershipId: '' });
    const snap = await snapshot(w.day, other.cookie);
    other = { ...other, session: fresh, snap };
    const { invoice } = await issued(w, '10:10', [{ serviceId: w.services.visit }]);
    const r = await oneFrom(
      w,
      other,
      payCmd(
        w,
        {
          invoiceRefs: [invoice.id],
          tenders: [{ currency: 'SYP', amount: '150000' }],
          dueSeen: '150000',
          provisionalNumber: 1,
          sessionId: old,
        },
        snap,
      ),
    );
    expect(r.outcome).toBe('rejected');
    expect(r.rejected?.code).toBe('no_session');
  });

  it('keeps a deposit to credit late on the held session closed meanwhile: session_closed', async () => {
    const { patientId } = await visitOf(w, '10:20');
    await closeAtFloat(other, other.session.id);
    const r = await oneFrom(
      w,
      other,
      cmd(w.day, 'deposit', {
        invoiceRefs: [],
        patientRef: patientId,
        sessionId: other.session.id,
        tenders: [{ currency: 'USD', amount: '2000' }],
        provisionalNumber: 2,
        ratesSeen: seenOf(other.snap),
      }),
    );
    expect(r.outcome).toBe('conflict');
    expect(r.conflict?.code).toBe('session_closed');
    const rec = await receiptRow(r.created?.receiptId ?? '');
    expect(rec.late).toBe(true);
    expect(rec.sessionId).toBe(other.session.id);
    expect(await creditSum(patientId)).toBe(2000n);
  });
});

describe('a cursor whose snapshot carried billing', () => {
  it('is marked, and refused to a member without billing.charge (410)', async () => {
    expect((await snapshot(w.day)).cursor.endsWith('.b')).toBe(true);
    const theirs = (await snapshot(w.day, w.assistant.cookie)).cursor;
    expect(theirs.endsWith('.b')).toBe(false);
    expect((await changesOf(w.day, w.assistant.cookie, theirs)).statusCode).toBe(200);
    expect((await changesOf(w.day, w.assistant.cookie, `${theirs}.b`)).statusCode).toBe(410);
  });
});
