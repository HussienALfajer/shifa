// Spec A-09 criteria 28, 44, MSG-21 (contract rows of «توثيق هاتف مريض»): reception finds the phone
// behind a patient's code with this clinic's charts on it, each opening audited, and confirms once
// that the person is present. It links no chart.
import { randomUUID } from 'node:crypto';
import { PhoneClaim, PhoneClaimVerified } from '@shifa/contracts';
import { auditEvent, patient, phoneClaim, verifiedPhone } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PhoneClaims } from '../../src/modules/identity/index.ts';
import { call, type MessagingWorld, MINUTE, messagingWorld } from '../messaging/support.ts';
import { archive, type ChartBody, registered } from '../patients/support.ts';
import { activeMember, type Clinic, errorCode } from '../team/support.ts';

let w: MessagingWorld;
let clinic: Clinic;
let other: Clinic;
let desk: string;
const su = () => superuserDb(workerDatabaseName());

beforeAll(async () => {
  w = await messagingWorld(2026_12_24_13);
  clinic = await w.clinic();
  other = await w.clinic();
  desk = (await activeMember(w, clinic, [{ role: 'receptionist', branchId: null }])).cookie;
});
afterAll(async () => {
  await w.close();
});

/** What A-11's route will do: a device asks for a code of the number it says it holds. */
const claimed = (phoneE164: string, deviceSecret: string = randomUUID()) =>
  w.app.app.get(PhoneClaims).createClaim({ phoneE164, deviceSecret });
const claimIdOf = ({ claimId }: { claimId: string }) => ({ claimId });
const verified = (phoneE164: string) =>
  su().select().from(verifiedPhone).where(eq(verifiedPhone.phoneE164, phoneE164));
const find = (code: string, cookie = desk) =>
  call(w.app, 'POST', '/patients/phone-claims/find', cookie, { code });
const confirm = (id: string, commandId = randomUUID(), cookie = desk) =>
  call(w.app, 'POST', `/patients/phone-claims/${id}/confirm`, cookie, {
    commandId,
    personPresent: true,
  });

describe('finding a claim', () => {
  it('shows the phone and this clinic’s active charts on it, and audits each', async () => {
    const phone = w.phone();
    const first = await registered(w, desk, { contactPhone: phone });
    const second = await registered(w, desk, { contactPhone: phone });
    const gone = await registered(w, desk, { contactPhone: phone });
    const archived = await archive(w, clinic.owner.cookie, gone.id, gone.updatedAt);
    expect(archived.statusCode, archived.body).toBe(200);
    await registered(w, other.owner.cookie, { contactPhone: phone });

    const claim = await claimed(phone);
    // As a person types it.
    const typed = ` ${claim.code.slice(0, 3).toLowerCase()} ${claim.code.slice(3)}`;
    const res = await find(typed);
    const body = PhoneClaim.parse(res.json());
    expect(body).toMatchObject({ claimId: claim.claimId, phone });
    expect(body.expiresAt).toBe(claim.expiresAt.toISOString());
    expect(body.charts.map((c) => c.patientId)).toEqual([first.id, second.id]);
    expect(body.charts[0]).toMatchObject({
      name: first.displayName,
      fileNumber: first.fileNumber,
      birthDate: first.birthDate,
    });
    const rows = await su()
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.event, 'patient.phone_claim_viewed'));
    expect(rows.map((r) => r.targetId).sort()).toEqual([first.id, second.id].sort());
    expect(rows.every((r) => r.tenantId === clinic.clinicId)).toBe(true);
    expect(JSON.stringify(rows)).not.toContain(phone.slice(4));
    expect(JSON.stringify(rows)).not.toContain(claim.code);
  });

  it('answers a phone without a chart too, and tells unknown from expired', async () => {
    const phone = w.phone();
    const claim = await claimed(phone);
    expect(PhoneClaim.parse((await find(claim.code)).json()).charts).toEqual([]);
    const seen = await su().select().from(auditEvent).where(eq(auditEvent.targetId, claim.claimId));
    expect(seen).toMatchObject([
      { event: 'patient.phone_claim_viewed', tenantId: clinic.clinicId, data: claimIdOf(claim) },
    ]);
    for (const code of ['222222', 'IIIIII', 'x'])
      expect(errorCode(await find(code))).toBe('code_unknown');
    w.clock.advanceBy(10 * MINUTE);
    const late = await find(claim.code);
    expect([late.statusCode, errorCode(late)]).toEqual([410, 'code_expired']);
    expect(errorCode(await confirm(claim.claimId))).toBe('code_expired');
  });

  it('is for reception and the owner, not a doctor', async () => {
    const claim = await claimed(w.phone());
    const doctor = await activeMember(w, clinic, [{ role: 'doctor', branchId: null }]);
    expect((await find(claim.code, doctor.cookie)).statusCode).toBe(403);
    expect((await confirm(claim.claimId, randomUUID(), doctor.cookie)).statusCode).toBe(403);
    expect((await find(claim.code, clinic.owner.cookie)).statusCode).toBe(200);
  });

  it('lets one member try thirty codes an hour', async () => {
    const m = await activeMember(w, clinic, [{ role: 'receptionist', branchId: null }]);
    for (let i = 0; i < 30; i += 1) expect((await find('333333', m.cookie)).statusCode).toBe(404);
    const res = await find('333333', m.cookie);
    expect([res.statusCode, errorCode(res)]).toEqual([429, 'rate_limited']);
    expect((await find('333333')).statusCode).toBe(404);
  });
});

describe('confirming', () => {
  it('verifies the phone once; the same command answers the same, another 409', async () => {
    const phone = w.phone();
    const chart = await registered(w, desk, { contactPhone: phone });
    const claim = await claimed(phone);
    const absent = await call(
      w.app,
      'POST',
      `/patients/phone-claims/${claim.claimId}/confirm`,
      desk,
      { commandId: randomUUID(), personPresent: false },
    );
    expect(absent.statusCode).toBe(400);

    const commandId = randomUUID();
    const done = PhoneClaimVerified.parse((await confirm(claim.claimId, commandId)).json());
    w.clock.advanceBy(1000);
    expect((await confirm(claim.claimId, commandId)).json()).toEqual(done);
    const used = await confirm(claim.claimId);
    expect([used.statusCode, errorCode(used)]).toEqual([409, 'claim_used']);
    expect(errorCode(await find(claim.code))).toBe('code_unknown');
    expect(errorCode(await confirm(randomUUID()))).toBe('code_unknown');

    const audited = await su()
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.targetId, claim.claimId));
    expect(audited).toMatchObject([
      { event: 'patient.phone_verified', tenantId: clinic.clinicId, data: { charts: 1 } },
    ]);
    // It links nothing: the chart is as it was.
    const [row] = await su().select().from(patient).where(eq(patient.id, chart.id));
    expect(row?.updatedAt.toISOString()).toBe(
      (chart as ChartBody & { updatedAt?: string }).updatedAt,
    );
  });

  it('is kept for this clinic, once, and renewed by a later one', async () => {
    const phone = w.phone();
    const [first, second] = [await claimed(phone), await claimed(phone)];
    const commandId = randomUUID();
    expect((await confirm(first.claimId, commandId)).statusCode).toBe(200);
    expect(await verified(phone)).toMatchObject([
      { tenantId: clinic.clinicId, claimId: first.claimId, verifiedAt: w.clock.now() },
    ]);
    const [stored] = await su().select().from(phoneClaim).where(eq(phoneClaim.id, first.claimId));
    expect(stored?.verifiedIn).toBe(clinic.clinicId);
    // Another clinic may not repeat it as its own.
    const theirs = await confirm(first.claimId, commandId, other.owner.cookie);
    expect([theirs.statusCode, errorCode(theirs)]).toEqual([409, 'claim_used']);

    // The clinic's own write was lost after the claim's: the repeated command makes it good.
    await su().delete(verifiedPhone).where(eq(verifiedPhone.phoneE164, phone));
    expect((await confirm(first.claimId, commandId)).statusCode).toBe(200);
    expect(await verified(phone)).toMatchObject([{ claimId: first.claimId }]);

    w.clock.advanceBy(1000);
    expect((await confirm(second.claimId)).statusCode).toBe(200);
    expect((await confirm(first.claimId, commandId)).statusCode).toBe(200);
    expect(await verified(phone)).toMatchObject([
      { claimId: second.claimId, verifiedAt: w.clock.now() },
    ]);
  });

  it('gives one device five codes an hour, and stores none of them', async () => {
    const device = randomUUID();
    const phone = w.phone();
    const codes: string[] = [];
    for (let i = 0; i < 5; i += 1) codes.push((await claimed(phone, device)).code);
    await expect(claimed(phone, device)).rejects.toMatchObject({ status: 429 });
    const stored = JSON.stringify(
      await su().select().from(phoneClaim).where(like(phoneClaim.phoneE164, phone)),
    );
    for (const code of codes) expect(stored).not.toContain(code);
    expect(stored).not.toContain(device);
  });
});
