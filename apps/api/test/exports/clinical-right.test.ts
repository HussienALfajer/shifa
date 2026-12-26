// Who may still download an export that holds the clinical record (spec A-12 criterion 34): its
// starter, while they may read notes somewhere in the clinic, whatever branch their session is in.
import { FileLink } from '@shifa/contracts';
import { clinicExport, permissionOverride, roleAssignment } from '@shifa/db';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { addBranch, errorCode, patch, post, type TeamWorld, teamWorld } from '../team/support.ts';
import { bytesOf, dayClock, db, linkOf, made, partRows, quick } from './support.ts';

let garage: TestGarage;
let w: TeamWorld;

beforeAll(async () => {
  garage = await startGarage();
  w = await teamWorld(dayClock(), 2028_01_14, { storage: garage.config });
  quick(w.app);
}, 300_000);

afterAll(async () => {
  await w.app.app.close();
  await garage.stop();
});

it('clinical content is downloaded only while its starter may read it', async () => {
  const c = await w.clinic();
  const { id } = await made(w, c.owner);
  const where = eq(clinicExport.id, id);
  // The owner's right to read notes ended after the export was made (criterion 34).
  await db().update(clinicExport).set({ clinical: true }).where(where);
  const refused = await linkOf(w, c.owner.cookie, id);
  expect([refused.statusCode, errorCode(refused)]).toEqual([403, 'forbidden']);
  expect((await partRows(id)).every((p) => p.downloadedAt === null)).toBe(true);
  // A link taken before does not outlive the right.
  await db().update(clinicExport).set({ clinical: false }).where(where);
  const { url } = FileLink.parse((await linkOf(w, c.owner.cookie, id)).json());
  await db().update(clinicExport).set({ clinical: true }).where(where);
  expect((await bytesOf(w, c.owner.cookie, url)).statusCode).toBe(404);
  // Turned on again: the same export is there.
  await db().insert(permissionOverride).values({
    tenantId: c.clinicId,
    membershipId: c.ownerMembershipId,
    key: 'clinical.notes.view',
    granted: true,
  });
  expect((await bytesOf(w, c.owner.cookie, url)).statusCode).toBe(200);
  expect((await linkOf(w, c.owner.cookie, id)).statusCode).toBe(200);
});

it('an owner who is a doctor in one branch downloads it wherever they are', async () => {
  const c = await w.clinic();
  const { cookie } = c.owner;
  const other = await addBranch(c.clinicId);
  await db().insert(roleAssignment).values({
    tenantId: c.clinicId,
    membershipId: c.ownerMembershipId,
    role: 'doctor',
    branchId: c.branchId,
  });
  const go = async (branchId?: string) => {
    const body = { tenantId: c.clinicId, ...(branchId ? { branchId } : {}) };
    const res = await post(w.app, '/me/switch', body, cookie);
    expect([res.statusCode, res.json()]).toEqual([
      200,
      expect.objectContaining({ branchId: branchId ?? null }),
    ]);
  };
  await go(c.branchId);
  const { id, clinical } = await made(w, c.owner);
  expect(clinical).toBe(true);
  const { url } = FileLink.parse((await linkOf(w, cookie, id)).json());
  /** The answers to a new link, and to the bytes of the one taken before. */
  const answers = async () => [
    (await linkOf(w, cookie, id)).statusCode,
    (await bytesOf(w, cookie, url)).statusCode,
  ];
  await go(other);
  expect(await answers()).toEqual([200, 200]);
  await go();
  expect(await answers()).toEqual([200, 200]);
  const setStatus = async (status: 'suspended' | 'active') => {
    const res = await patch(w.app, `/platform/clinics/${c.clinicId}`, { status }, w.admin.cookie);
    expect(res.statusCode).toBe(200);
  };
  await setStatus('suspended');
  expect(await answers()).toEqual([200, 200]);
  await setStatus('active');
  // The doctor role ended: the right is held in no branch.
  await db()
    .delete(roleAssignment)
    .where(
      and(eq(roleAssignment.membershipId, c.ownerMembershipId), eq(roleAssignment.role, 'doctor')),
    );
  expect(await answers()).toEqual([403, 404]);
});
