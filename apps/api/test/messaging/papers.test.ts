// Spec A-09 criterion 42 (contract row "Papers"): a ticket, a receipt and the day kept on the device
// carry how to turn the clinic's messages on, only for a phone that never wrote to its linked number,
// and nothing while no number is linked or the feature is off.
import { randomUUID } from 'node:crypto';
import { OPT_IN_KEYWORD, type OptInInvite, Ticket } from '@shifa/contracts';
import { patient, tenantOverride, whatsappOptIn, whatsappSession } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { visitOf } from '../billing/invoices-support.ts';
import {
  issuedFor,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
  printBody,
  printOf,
} from '../billing/payments-support.ts';
import { snapshot } from '../offline/support.ts';
import { arriveOf, command, get } from '../queue/support.ts';
import { CLINIC_NUMBER, MINUTE, OTHER_NUMBER } from './support.ts';

let w: PaymentWorld;
let visit: { appointmentId: string; patientId: string; phone: string; receiptId: string };
const su = () => superuserDb(workerDatabaseName());
const inviteTo = (number: string): OptInInvite => ({
  link: `https://wa.me/${number.slice(1)}?text=${encodeURIComponent(OPT_IN_KEYWORD)}`,
  phone: number,
  keyword: OPT_IN_KEYWORD,
});

beforeAll(async () => {
  w = await paymentWorld(2026_12_24_14);
  const { appointmentId, patientId } = await visitOf(w, '09:00');
  const arrived = await arriveOf(
    w.day.world.app,
    w.desk.cookie,
    appointmentId,
    command(w.day.clock),
  );
  if (arrived.statusCode !== 200) throw new Error(`arrive: ${arrived.body}`);
  const invoice = await issuedFor(w, patientId, [{ serviceId: w.services.implant }]);
  const { receipt } = paid(
    await payOf(w, {
      invoiceIds: [invoice.id],
      tenders: [{ currency: 'USD', amount: '5000' }],
    }),
  );
  const [chart] = await su().select().from(patient).where(eq(patient.id, patientId));
  visit = { appointmentId, patientId, phone: chart?.contactPhone ?? '', receiptId: receipt.id };
}, 300_000);
afterAll(async () => {
  await w.day.world.app.app.close();
});

/** What each paper of the visit says now: the ticket, the receipt, the day kept on the device. */
async function papers(): Promise<(OptInInvite | null | undefined)[]> {
  const ticket = await get(
    w.day.world.app,
    `/queue/entries/${visit.appointmentId}/ticket`,
    w.desk.cookie,
  );
  const receipt = printBody(await printOf(w, visit.receiptId, '80'));
  const day = await snapshot(w.day);
  return [
    Ticket.parse(ticket.json()).optIn,
    receipt.optIn,
    day.patients.find((p) => p.id === visit.patientId)?.optIn,
  ];
}

const clinicId = () => w.day.clinic.clinicId;
const linked = (numberE164: string, status: 'linked' | 'unlinked_by_phone' = 'linked') =>
  su()
    .insert(whatsappSession)
    .values({ tenantId: clinicId(), numberE164, status, linkedAt: w.day.clock.now() })
    .onConflictDoUpdate({ target: whatsappSession.tenantId, set: { numberE164, status } });
const wrote = (tenantId: string, numberE164: string) => {
  const at = w.day.clock.now();
  return su().insert(whatsappOptIn).values({
    tenantId,
    numberE164,
    phoneE164: visit.phone,
    state: 'stopped',
    stateAt: at,
    firstAt: at,
    lastInboundAt: at,
  });
};
const same = (invite: OptInInvite | null) => [invite, invite, invite];

it('invites a phone that never wrote, and only while a number is linked', async () => {
  expect(await papers()).toEqual(same(null));
  await linked(CLINIC_NUMBER);
  expect(await papers()).toEqual(same(inviteTo(CLINIC_NUMBER)));
  await linked(CLINIC_NUMBER, 'unlinked_by_phone');
  expect(await papers()).toEqual(same(null));
  await linked(CLINIC_NUMBER);
});

it('leaves out a phone that wrote to this number, whatever it said last', async () => {
  // To another clinic: this one knows nothing of it.
  await wrote(w.foreign.clinicId, CLINIC_NUMBER);
  expect(await papers()).toEqual(same(inviteTo(CLINIC_NUMBER)));
  await wrote(clinicId(), CLINIC_NUMBER);
  expect(await papers()).toEqual(same(null));
  // Another number starts without opt-ins.
  await linked(OTHER_NUMBER);
  expect(await papers()).toEqual(same(inviteTo(OTHER_NUMBER)));
});

it('says nothing without the feature', async () => {
  await su().insert(tenantOverride).values({
    tenantId: clinicId(),
    key: 'messaging.whatsapp',
    value: false,
    reason: 'سبب تجريبي للاختبار',
    setBy: randomUUID(),
  });
  w.day.clock.advanceBy(2 * MINUTE);
  expect(await papers()).toEqual(same(null));
});
