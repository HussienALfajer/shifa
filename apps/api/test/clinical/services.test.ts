// Spec A-07 criteria 17, 36 (OD-187, OD-235; slice A-07-06): a service a doctor adds in the visit is
// a line of its draft invoice at the price list's price, with who added it; the draft is opened when
// there is none, the type's service first; reception's later draft is the same one. The doctor
// removes only what they added, while the invoice is a draft; an issued one gets a new draft. Who may
// not see prices gets none. Two adds at once make one draft, and a voided invoice's lines join it.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type InvoiceWorld,
  invoiceError,
  invoiceSignals,
  invoiceWorld,
  issueOf,
  labCostOf,
  openOf as openInvoiceOf,
  parsed,
  putOf,
  readOf,
  voided,
  voidOf,
} from '../billing/invoices-support.ts';
import { updateService } from '../billing/services-support.ts';
import { errorOf } from '../scheduling/support.ts';
import { addServiceOf, choicesOf, chosen, removeServiceOf, serviced } from './extras-support.ts';
import { signedNow } from './signing-support.ts';
import { clinicalAudit, inRoom, openOf, visited, visitOf } from './support.ts';

let w: InvoiceWorld;
let slot = 0;

beforeAll(async () => {
  w = await invoiceWorld(2026_12_91);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

/** The next patient of the doctor in the room, with an open visit. */
async function seen() {
  slot += 1;
  const minutes = 9 * 60 + (slot - 1) * 10;
  const pad = (n: number) => String(n).padStart(2, '0');
  return inRoom(w.day, w.doctor, `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`);
}
const add = (visitId: string, serviceId: string, extra = {}, cookie = w.doctor.cookie) =>
  addServiceOf(w.day, cookie, visitId, { serviceId, ...extra });
const read = async (id: string, cookie = w.doctor.cookie) =>
  visited(await visitOf(w.day, cookie, id));
const invoiceOf = async (id: string) => parsed(await readOf(w, id));
const refusal = (res: Parameters<typeof errorOf>[0]) => [res.statusCode, errorOf(res).code];

describe('adding a service (criterion 17)', () => {
  it('opens the visit’s draft with the type’s service first, at the list’s price', async () => {
    const { visitId, appointmentId, patientId } = await seen();
    const before = await read(visitId);
    expect(before).toMatchObject({ services: [], empty: true });
    expect(before.allowed).toEqual(expect.arrayContaining(['add_service', 'remove_service']));
    const added = serviced(await add(visitId, w.services.implant, { quantity: 2 }));
    expect(added).toMatchObject({
      serviceId: w.services.implant,
      name: 'زرعة',
      quantity: 2,
      price: { currency: 'USD', minor: '5000' },
      addedByName: before.doctor.name,
      removable: true,
    });
    const after = await read(visitId);
    expect(after.services).toMatchObject([
      { serviceId: w.services.visit, addedByName: null, removable: false },
      { invoiceLineId: added.invoiceLineId, removable: true },
    ]);
    expect(after).toMatchObject({ empty: false, version: before.version + 1 });
    const invoice = await invoiceOf(added.invoiceId);
    expect(invoice).toMatchObject({
      state: 'draft',
      appointmentId,
      patient: { id: patientId },
      currency: 'SYP',
      lines: [
        { source: 'appointment_type', addedByMemberId: null },
        {
          id: added.invoiceLineId,
          source: 'visit',
          addedByMemberId: w.doctor.membershipId,
          doctorMemberId: w.doctor.membershipId,
          quantity: 2,
        },
      ],
    });
    // Reception opens the appointment's invoice: the same draft.
    const opened = parsed(await openInvoiceOf(w, { appointmentId, patientId }), 201);
    expect(opened.id).toBe(added.invoiceId);
    const [row] = (await clinicalAudit(w.day.clinic.clinicId, 'clinical.service_added')).slice(-1);
    expect(row).toMatchObject({ actorId: w.doctor.userId, targetId: visitId });
    expect(row?.data).toEqual({
      patientId,
      invoiceId: added.invoiceId,
      invoiceLineId: added.invoiceLineId,
      serviceId: w.services.implant,
      quantity: 2,
    });
  });

  it('joins the draft reception opened, moving its version; reception’s save keeps the line', async () => {
    const { visitId, appointmentId, patientId } = await seen();
    const draft = parsed(await openInvoiceOf(w, { appointmentId, patientId }), 201);
    const added = serviced(await add(visitId, w.services.cleaning));
    expect(added.invoiceId).toBe(draft.id);
    const now = await invoiceOf(draft.id);
    expect(now.version).toBe(draft.version + 1);
    expect(await invoiceSignals(w.day.clinic.clinicId)).toContainEqual(
      expect.objectContaining({ invoiceId: draft.id, version: now.version }),
    );
    const stale = await putOf(w, draft, { lines: [] });
    expect(invoiceError(stale)).toMatchObject({ code: 'stale', invoice: { id: draft.id } });
    const saved = parsed(
      await putOf(w, now, {
        lines: [
          ...now.lines.map(({ id, serviceId, quantity }) => ({ id, serviceId, quantity })),
          { serviceId: w.services.implant, quantity: 1, source: 'visit' },
        ],
      }),
    );
    // Only the visit makes a line of the visit.
    expect(saved.lines.map((l) => [l.source, l.addedByMemberId])).toEqual([
      ['appointment_type', null],
      ['visit', w.doctor.membershipId],
      ['price_list', null],
    ]);
  });

  it('adds the type’s own service once, and a visit without an appointment has its draft too', async () => {
    const { patientId } = await seen();
    const visit = visited(
      await openOf(w.day, w.doctor.cookie, {
        patientId,
        visitTypeId: w.day.typeId,
        branchId: w.branchId,
      }),
    );
    const added = serviced(await add(visit.id, w.services.visit));
    const invoice = await invoiceOf(added.invoiceId);
    expect(invoice).toMatchObject({ appointmentId: null, lines: [{ source: 'visit' }] });
    expect((await read(visit.id)).services).toHaveLength(1);
  });

  it('never takes a price from the doctor, and keeps the one of the moment', async () => {
    const { visitId } = await seen();
    const priced = await add(visitId, w.services.implant, {
      price: { currency: 'USD', minor: '1' },
    });
    expect(refusal(priced)).toEqual([400, 'validation_failed']);
    const added = serviced(await add(visitId, w.services.cleaning));
    const raised = await updateService(
      w.day.world.app,
      w.owner,
      { id: w.services.cleaning, version: 0 },
      { name: 'تنظيف', currency: 'TRY', price: '30000' },
    );
    const line = (await read(visitId)).services.find(
      (s) => s.invoiceLineId === added.invoiceLineId,
    );
    expect(line?.price).toEqual({ currency: 'TRY', minor: '20000' });
    await updateService(w.day.world.app, w.owner, raised, {
      name: 'تنظيف',
      currency: 'TRY',
      price: '20000',
    });
  });

  it('answers a repeated command once; the id of another write is refused', async () => {
    const { visitId } = await seen();
    const commandId = randomUUID();
    const [a, b] = await Promise.all([
      add(visitId, w.services.implant, { commandId }),
      add(visitId, w.services.implant, { commandId }),
    ]);
    expect(serviced(a)).toEqual(serviced(b));
    expect((await read(visitId)).services).toHaveLength(2);
    const other = await add(visitId, w.services.implant, { commandId, quantity: 3 });
    expect(refusal(other)).toEqual([409, 'command_id_taken']);
    const lineId = serviced(a).invoiceLineId;
    expect((await removeServiceOf(w.day, w.doctor.cookie, visitId, lineId)).statusCode).toBe(204);
    expect((await add(visitId, w.services.implant, { commandId })).statusCode).toBe(404);
  });

  it('two adds, and an add beside reception’s opening, make one draft', async () => {
    const { visitId, appointmentId, patientId } = await seen();
    const all = await Promise.all([
      add(visitId, w.services.implant),
      add(visitId, w.services.cleaning),
      openInvoiceOf(w, { appointmentId, patientId }),
    ]);
    expect(all.map((r) => r.statusCode)).toEqual([200, 200, 201]);
    const { services } = await read(visitId);
    expect(new Set(services.map((s) => s.invoiceId)).size).toBe(1);
    expect(services).toHaveLength(3);
  });

  it('is the visit’s own doctor’s, on a draft visit, with an active service', async () => {
    const { visitId } = await seen();
    expect(refusal(await add(visitId, w.services.implant, {}, w.otherDoctor.cookie))).toEqual([
      403,
      'forbidden',
    ]);
    for (const cookie of [w.assistant.cookie, w.desk.cookie, w.owner]) {
      expect((await add(visitId, w.services.implant, {}, cookie)).statusCode).toBe(403);
    }
    expect((await add(visitId, randomUUID())).statusCode).toBe(404);
    expect((await add(visitId, w.services.implant, { quantity: 0 })).statusCode).toBe(400);
    const foreign = await add(visitId, w.services.implant, {}, w.foreign.owner.cookie);
    expect(foreign.statusCode).toBe(403);
    const added = serviced(await add(visitId, w.services.implant));
    await signedNow(w.day, w.doctor.cookie, visitId);
    expect(refusal(await add(visitId, w.services.implant))).toEqual([409, 'visit_signed']);
    const removal = await removeServiceOf(w.day, w.doctor.cookie, visitId, added.invoiceLineId);
    expect(refusal(removal)).toEqual([409, 'visit_signed']);
    expect((await read(visitId)).services.map((s) => s.removable)).toEqual([false, false]);
  });
});

describe('removing one', () => {
  it('takes back what the doctor added, not reception’s, not one with a lab cost', async () => {
    const { visitId, appointmentId, patientId } = await seen();
    const draft = parsed(await openInvoiceOf(w, { appointmentId, patientId }), 201);
    const remove = (lineId: string, cookie = w.doctor.cookie) =>
      removeServiceOf(w.day, cookie, visitId, lineId);
    const added = serviced(await add(visitId, w.services.implant));
    expect(refusal(await remove(draft.lines[0]?.id ?? ''))).toEqual([403, 'forbidden']);
    expect(refusal(await remove(added.invoiceLineId, w.otherDoctor.cookie))).toEqual([
      403,
      'forbidden',
    ]);
    const cost = async (labCost: string | null) => {
      const now = await invoiceOf(draft.id);
      const lines = now.lines.map(({ id, serviceId, quantity }) =>
        id === added.invoiceLineId
          ? { id, serviceId, quantity, labCost }
          : { id, serviceId, quantity },
      );
      parsed(await putOf(w, now, { lines }));
    };
    await cost('100');
    expect((await read(visitId)).services.map((s) => s.removable)).toEqual([false, false]);
    expect(refusal(await remove(added.invoiceLineId))).toEqual([403, 'own_line']);
    await cost(null);
    expect((await remove(added.invoiceLineId)).statusCode).toBe(204);
    expect((await remove(added.invoiceLineId)).statusCode).toBe(404);
    expect((await read(visitId)).services).toHaveLength(1);
    const [row] = (await clinicalAudit(w.day.clinic.clinicId, 'clinical.service_removed')).slice(
      -1,
    );
    expect(row?.data).toEqual({
      patientId,
      invoiceId: draft.id,
      invoiceLineId: added.invoiceLineId,
      serviceId: w.services.implant,
    });
  });

  it('is refused when the invoice’s discount would not fit what is left', async () => {
    const { visitId, appointmentId, patientId } = await seen();
    const draft = parsed(await openInvoiceOf(w, { appointmentId, patientId }), 201);
    const added = serviced(await add(visitId, w.services.implant));
    const now = await invoiceOf(draft.id);
    // 1,600 SYP off 8,000; the visit's own service is 1,500.
    const discounted = await putOf(
      w,
      now,
      {
        lines: now.lines.map(({ id, serviceId, quantity }) => ({ id, serviceId, quantity })),
        discount: { kind: 'amount', value: '160000' },
        discountReasonCode: 'humanitarian',
      },
      w.accountant.cookie,
    );
    parsed(discounted);
    const removal = await removeServiceOf(w.day, w.doctor.cookie, visitId, added.invoiceLineId);
    expect(refusal(removal)).toEqual([409, 'discount_exceeds']);
    expect((await read(visitId)).services).toHaveLength(2);
  });
});

describe('a discount on the draft', () => {
  it('that becomes a larger share needs its approval again before the issue', async () => {
    const { visitId, appointmentId, patientId } = await seen();
    parsed(await openInvoiceOf(w, { appointmentId, patientId }), 201);
    const added = serviced(await add(visitId, w.services.implant));
    const now = await invoiceOf(added.invoiceId);
    // 600 SYP off 8,000 is under the limit; off the 1,500 left it is not.
    const lines = now.lines.map(({ id, serviceId, quantity }) => ({ id, serviceId, quantity }));
    parsed(await putOf(w, now, { lines, discount: { kind: 'amount', value: '60000' } }));
    const { statusCode } = await removeServiceOf(
      w.day,
      w.doctor.cookie,
      visitId,
      added.invoiceLineId,
    );
    expect(statusCode).toBe(204);
    const left = await invoiceOf(added.invoiceId);
    expect(left.totals.total).toEqual({ currency: 'SYP', minor: '90000' });
    expect((await issueOf(w, left)).statusCode).toBe(403);
  });
});

describe('after the invoice is issued', () => {
  it('a service opens a new draft of its own; a void’s lines open one of their currency', async () => {
    const { visitId, appointmentId, patientId } = await seen();
    const draft = parsed(await openInvoiceOf(w, { appointmentId, patientId }), 201);
    const first = serviced(await add(visitId, w.services.implant));
    const issued = parsed(await issueOf(w, await invoiceOf(draft.id)));
    const kept = await removeServiceOf(w.day, w.doctor.cookie, visitId, first.invoiceLineId);
    expect(refusal(kept)).toEqual([409, 'invoice_not_draft']);
    // 1,300 SYP: 400 TRY at today's rates.
    const costed = parsed(await labCostOf(w, issued, first.invoiceLineId, '130000'));
    w.day.clock.advanceBy(1000);
    const later = serviced(await add(visitId, w.services.cleaning));
    expect(later.invoiceId).not.toBe(draft.id);
    // Not the type's service a second time.
    expect((await invoiceOf(later.invoiceId)).lines).toHaveLength(1);
    expect((await read(visitId)).services.map((s) => [s.serviceId, s.removable])).toEqual([
      [w.services.visit, false],
      [w.services.implant, false],
      [w.services.cleaning, true],
    ]);
    w.day.clock.advanceBy(1000);
    const { replacement } = voided(await voidOf(w, costed, { reopenWithLines: true }));
    // Nothing is converted (B-02b criterion 3): the later draft is in another currency.
    expect(replacement).toMatchObject({ currency: 'SYP', replacesId: draft.id });
    expect(replacement?.id).not.toBe(later.invoiceId);
    expect(replacement?.lines.map((l) => [l.serviceId, l.labCost?.minor])).toEqual([
      [w.services.visit, undefined],
      [w.services.implant, '130000'],
    ]);
    expect(await invoiceOf(later.invoiceId)).toMatchObject({
      currency: 'TRY',
      lines: [{ serviceId: w.services.cleaning }],
    });
    const { services } = await read(visitId);
    expect(services).toHaveLength(3);
    expect(services.map((s) => s.removable)).toEqual([true, false, false]);
  });
});

describe('what is offered (criterion 36)', () => {
  it('the active services with the type’s and the usual ones named', async () => {
    const { visitId } = await seen();
    const body = chosen(await choicesOf(w.day, w.doctor.cookie, visitId));
    expect(body.typeServiceId).toBe(w.services.visit);
    expect(body.items).toContainEqual({
      serviceId: w.services.implant,
      name: 'زرعة',
      code: null,
      price: { currency: 'USD', minor: '5000' },
    });
    expect(body.frequentIds).toContain(w.services.visit);
    expect(refusal(await choicesOf(w.day, w.otherDoctor.cookie, visitId))).toEqual([
      403,
      'forbidden',
    ]);
  });

  it('shows no price to who may not see one', async () => {
    const { visitId } = await seen();
    serviced(await add(visitId, w.services.implant));
    const { services } = await read(visitId, w.assistant.cookie);
    expect(services).toHaveLength(2);
    for (const service of services) expect(service).not.toHaveProperty('price');
    // A doctor sees the prices of their own patients only.
    const seenByOther = await read(visitId, w.otherDoctor.cookie);
    for (const service of seenByOther.services) expect(service).not.toHaveProperty('price');
  });
});
