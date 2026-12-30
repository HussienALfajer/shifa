// Spec A-07 criterion 17 beside A-06's rules (slice A-07-06, its reviews): an approved discount does
// not reach a service the doctor adds after it; the lines of a voided invoice join a draft with what
// was taken off them, and a void beside an add makes one draft; a cancelled appointment charges no
// consultation; what reception does to the services tells the visit's open screens.
import { appointment, realtimeOutbox } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type InvoiceWorld,
  invoiceAudit,
  invoiceError,
  invoiceWorld,
  issueOf,
  openOf as openInvoiceOf,
  parsed,
  putOf,
  readOf,
  voided,
  voidOf,
} from '../billing/invoices-support.ts';
import { addServiceOf, serviced } from './extras-support.ts';
import { inRoom, visited, visitOf } from './support.ts';

let w: InvoiceWorld;
let slot = 0;
const db = () => superuserDb(workerDatabaseName());

beforeAll(async () => {
  w = await invoiceWorld(2026_12_98);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

/** The next patient of the doctor in the room, with an open visit and the draft reception opened. */
async function seen() {
  slot += 1;
  const minutes = 9 * 60 + (slot - 1) * 10;
  const pad = (n: number) => String(n).padStart(2, '0');
  const time = `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
  const { visitId, appointmentId, patientId } = await inRoom(w.day, w.doctor, time);
  return { visitId, appointmentId, patientId };
}
const billed = async () => {
  const v = await seen();
  const { appointmentId, patientId } = v;
  return { ...v, draft: parsed(await openInvoiceOf(w, { appointmentId, patientId }), 201) };
};
const add = (visitId: string, serviceId: string) =>
  addServiceOf(w.day, w.doctor.cookie, visitId, { serviceId });
const invoiceOf = async (id: string) => parsed(await readOf(w, id));
const servicesOf = async (id: string) =>
  visited(await visitOf(w.day, w.doctor.cookie, id)).services;

type Invoiced = Awaited<ReturnType<typeof invoiceOf>>;
const linesOf = (inv: Invoiced) =>
  inv.lines.map(({ id, serviceId, quantity }) => ({ id, serviceId, quantity }));
/** `inv` saved by the accountant (who may go above the limit) with `discount` on the whole of it. */
const discounted = async (inv: Invoiced, discount: { kind: string; value: string }) =>
  parsed(
    await putOf(
      w,
      inv,
      { lines: linesOf(inv), discount, discountReasonCode: 'humanitarian' },
      w.accountant.cookie,
    ),
  );
const approvals = async () =>
  (await invoiceAudit(w.day.clinic.clinicId)).filter(
    (r) => r.event === 'billing.discount_above_limit',
  ).length;

describe('a discount approved above the limit', () => {
  it('does not reach the services added after it: approved again before the issue', async () => {
    const { visitId, draft } = await billed();
    await discounted(draft, { kind: 'percent', value: '100' });
    serviced(await add(visitId, w.services.implant));
    const now = await invoiceOf(draft.id);
    expect(now.totals).toMatchObject({ subtotal: { minor: '800000' }, total: { minor: '0' } });
    const refused = await issueOf(w, now);
    expect([refused.statusCode, invoiceError(refused).code]).toEqual([403, 'discount_above_limit']);
    const before = await approvals();
    const again = await discounted(now, { kind: 'percent', value: '100' });
    expect(await approvals()).toBe(before + 1);
    expect(parsed(await issueOf(w, again)).state).toBe('paid');
  });
});

describe('a voided invoice opened again beside the doctor’s new draft', () => {
  it('joins it with what was taken off its lines, nothing off the doctor’s', async () => {
    const { visitId, draft } = await billed();
    // 100% off the 1,500 SYP consultation, approved.
    const free = await discounted(draft, { kind: 'percent', value: '100' });
    const issued = parsed(await issueOf(w, free));
    w.day.clock.advanceBy(1000);
    const later = serviced(await add(visitId, w.services.visit));
    expect(later.invoiceId).not.toBe(draft.id);
    const { replacement } = voided(await voidOf(w, issued, { reopenWithLines: true }));
    expect(replacement).toMatchObject({
      id: later.invoiceId,
      discount: { kind: 'amount', value: '150000' },
      discountReasonCode: 'humanitarian',
      totals: {
        subtotal: { currency: 'SYP', minor: '300000' },
        discount: { minor: '150000' },
        total: { minor: '150000' },
      },
    });
    // The share fell and the amount is the one approved: the approval stands.
    if (!replacement) throw new Error('no replacement');
    expect((await issueOf(w, replacement)).statusCode).toBe(200);
  });

  it('keeps the draft’s percentage off the voided lines, and asks again when both gave', async () => {
    const { visitId, draft } = await billed();
    const issued = parsed(
      await issueOf(w, await discounted(draft, { kind: 'percent', value: '50' })),
    );
    w.day.clock.advanceBy(1000);
    const later = serviced(await add(visitId, w.services.visit));
    const own = await discounted(await invoiceOf(later.invoiceId), {
      kind: 'percent',
      value: '100',
    });
    const { replacement } = voided(await voidOf(w, issued, { reopenWithLines: true }));
    expect(replacement).toMatchObject({
      id: own.id,
      totals: { discount: { minor: '225000' }, total: { minor: '75000' } },
    });
    if (!replacement) throw new Error('no replacement');
    expect((await issueOf(w, replacement)).statusCode).toBe(403);
  });

  it('beside an add at the same moment, both succeed on one draft', async () => {
    for (let n = 0; n < 6; n += 1) {
      const { visitId, draft } = await billed();
      const issued = parsed(await issueOf(w, draft));
      const [gone, added] = await Promise.all([
        voidOf(w, issued, { reopenWithLines: true }),
        // Of its currency: one of another has a draft of its own (B-02b criterion 3).
        add(visitId, w.services.visit),
      ]);
      const { replacement } = voided(gone);
      const { invoiceId } = serviced(added);
      expect(replacement?.id).toBe(invoiceId);
      expect((await invoiceOf(invoiceId)).lines).toHaveLength(2);
    }
  }, 120_000);
});

describe('an appointment cancelled after its visit opened', () => {
  it('is charged what the doctor adds, no consultation', async () => {
    const { visitId, appointmentId } = await seen();
    await db()
      .update(appointment)
      .set({
        status: 'cancelled',
        cancelReason: 'patient_request',
        cancelledBy: w.desk.userId,
        cancelledAt: new Date(),
      })
      .where(eq(appointment.id, appointmentId));
    const { invoiceId } = serviced(await add(visitId, w.services.cleaning));
    expect((await invoiceOf(invoiceId)).lines.map((l) => l.serviceId)).toEqual([
      w.services.cleaning,
    ]);
  });
});

describe('what reception changes', () => {
  it('signals the visit: a draft opened, a line removed, the issue, the void', async () => {
    const { visitId, appointmentId, patientId } = await seen();
    const signals = async () => {
      const rows = await db()
        .select()
        .from(realtimeOutbox)
        .where(
          and(
            eq(realtimeOutbox.tenantId, w.day.clinic.clinicId),
            eq(realtimeOutbox.channel, `clinical:${w.day.clinic.clinicId}:${visitId}`),
          ),
        );
      return rows.length;
    };
    let last = await signals();
    const signalled = async <T>(change: Promise<T>): Promise<T> => {
      const done = await change;
      expect(await signals()).toBe(last + 1);
      last += 1;
      return done;
    };
    parsed(await signalled(openInvoiceOf(w, { appointmentId, patientId })), 201);
    const added = serviced(await signalled(add(visitId, w.services.cleaning)));
    const now = await invoiceOf(added.invoiceId);
    const lines = linesOf(now).filter((l) => l.id !== added.invoiceLineId);
    const saved = parsed(await signalled(putOf(w, now, { lines })));
    expect(await servicesOf(visitId)).toHaveLength(1);
    const issued = parsed(await signalled(issueOf(w, saved)));
    voided(await signalled(voidOf(w, issued, {})));
    expect(await servicesOf(visitId)).toEqual([]);
  });
});
