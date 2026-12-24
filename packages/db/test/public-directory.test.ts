// A-11a-02 at the database (spec A-11a criteria 2, 3, 5, 7, 8; ADR-0063): a person reaches their own
// verification and papers alone, writes no column of a decision, and no clinic reads them; a clinic
// reads the profile and photo of its own active members only; the super admin decides in the right
// action and in their own name; an address belongs to one clinic for good.
import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { lookupPublicClinic, type PlatformEvent, type Tx } from '../src/index.ts';
import {
  branchPlaceCheck,
  doctorPhoto,
  doctorProfile,
  doctorVerification,
  publicAddress,
  publishedClinic,
  verificationPaper,
} from '../src/schema/index.ts';
import {
  createTestTenants,
  fixtureId,
  insertBranch,
  insertMembership,
  insertUser,
  superuserDb,
  syntheticPhones,
  testAuthDb,
  testDb,
  testPlatformDb,
  withoutTenant,
  workerDatabaseName,
} from '../test-harness/index.ts';

const A = fixtureId('directory clinic a');
const B = fixtureId('directory clinic b');
const DOCTOR = fixtureId('directory doctor');
const OWNER = fixtureId('directory owner');
const ADMIN = fixtureId('directory admin');
const PAPER = fixtureId('directory paper');
const BRANCH = fixtureId('directory branch');
const NOW = new Date('2026-12-24T09:00:00Z');
const [DOCTOR_PHONE = '', OWNER_PHONE = ''] = syntheticPhones(9411, 2);

async function refused(fn: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await fn();
  } catch (err) {
    const e = err as { code?: string; cause?: { code?: string } };
    return e.code ?? e.cause?.code;
  }
  return undefined;
}
const inA = <T>(userId: string, fn: (tx: Tx) => Promise<T>) =>
  testDb().withTenant({ tenantId: A, userId }, fn);
const inB = <T>(userId: string, fn: (tx: Tx) => Promise<T>) =>
  testDb().withTenant({ tenantId: B, userId }, fn);
const asAdmin = <T>(event: PlatformEvent, fn: (tx: Tx) => Promise<T>) =>
  testPlatformDb().withPlatformAdmin({ actorId: ADMIN, event }, fn);

const sent = {
  userId: DOCTOR,
  sentName: 'طبيب تجريبي',
  nameKey: 'طبيب تجريبي',
  sentSpecialty: 'dental' as const,
  sentLicence: 'T-100',
  licenceKey: 'T100',
  sentAt: NOW,
  sentClinicId: A,
};

beforeEach(async () => {
  await createTestTenants(A, B);
  await testAuthDb().withAuth(async (tx) => {
    await insertUser(tx, { id: DOCTOR, phone: DOCTOR_PHONE });
    await insertUser(tx, { id: OWNER, phone: OWNER_PHONE });
  });
  for (const [userId, phone, name] of [
    [DOCTOR, DOCTOR_PHONE, 'doctor'],
    [OWNER, OWNER_PHONE, 'owner'],
  ] as const) {
    await inA(OWNER, (tx) =>
      insertMembership(tx, { id: fixtureId(`directory ${name} in a`), tenantId: A, phone, userId }),
    );
  }
  await inA(DOCTOR, async (tx) => {
    await tx.insert(doctorProfile).values({ userId: DOCTOR, request: 'in_review', bio: 'نبذة' });
    await tx.insert(doctorVerification).values(sent);
    await tx.insert(verificationPaper).values({
      id: PAPER,
      userId: DOCTOR,
      kind: 'licence',
      mime: 'image/png',
      size: 10,
      sha256: 'a'.repeat(64),
      keyId: 'k1',
      wrappedKey: Buffer.alloc(60, 1),
      createdAt: NOW,
      deleteAfter: NOW,
    });
    await tx.insert(doctorPhoto).values({ userId: DOCTOR, bytes: Buffer.from('jpeg') });
  });
});

describe('a verification', () => {
  it('is the person’s alone: neither the owner nor another clinic reads it or its papers', async () => {
    const read = async (tx: Tx) => [
      ...(await tx.select().from(doctorVerification)),
      ...(await tx.select().from(verificationPaper)),
    ];
    expect(await inA(DOCTOR, read)).toHaveLength(2);
    // The same person in another clinic: the verification follows them (criterion 2).
    expect(await inB(DOCTOR, read)).toHaveLength(2);
    expect(await inA(OWNER, read)).toEqual([]);
    expect(await withoutTenant(testDb(), read)).toEqual([]);
  });

  it('takes no decision from its own doctor', async () => {
    for (const set of [
      sql`update doctor_verification set decision = 'approved'`,
      sql`update doctor_verification set approved_licence = 'X'`,
      sql`update doctor_verification set stop_reason = null`,
      sql`update doctor_profile set standing = 'verified'`,
      sql`update doctor_profile set approved_name = 'آخر'`,
      sql`update verification_paper set note = 'x'`,
      sql`update verification_paper set state = 'accepted'`,
    ]) {
      expect(await refused(() => inA(DOCTOR, (tx) => tx.execute(set)))).toBe('42501');
    }
    await superuserDb(workerDatabaseName()).execute(sql`truncate doctor_profile`);
    expect(
      await refused(() =>
        inA(DOCTOR, (tx) =>
          tx.insert(doctorProfile).values({
            userId: DOCTOR,
            standing: 'verified',
            approvedName: 'طبيب',
            approvedSpecialty: 'dental',
            verifiedAt: NOW,
          }),
        ),
      ),
    ).toBe('42501');
  });

  it('is written for nobody else', async () => {
    expect(
      await refused(() =>
        inA(OWNER, (tx) =>
          tx.insert(doctorPhoto).values({ userId: DOCTOR, bytes: Buffer.from('x') }),
        ),
      ),
    ).toBe('42501');
    const changed = await inA(OWNER, (tx) =>
      tx.update(doctorProfile).set({ bio: 'غيره' }).returning({ id: doctorProfile.userId }),
    );
    expect(changed).toEqual([]);
  });

  it('is decided by the super admin in its own action and name', async () => {
    const decide = (event: PlatformEvent, decision: 'approved' | 'stopped', by = ADMIN) =>
      asAdmin(event, (tx) =>
        tx
          .update(doctorVerification)
          .set({ decision, decidedAt: NOW, decidedBy: by, decidedByName: 'مشرف' })
          .returning({ id: doctorVerification.userId }),
      );
    // Outside a verification action nothing is seen, so nothing changes.
    expect(await decide('clinic.viewed', 'approved')).toEqual([]);
    expect(await asAdmin('clinic.viewed', (tx) => tx.select().from(verificationPaper))).toEqual([]);
    expect(await refused(() => decide('verification.stopped', 'approved'))).toBe('42501');
    expect(await refused(() => decide('verification.approved', 'approved', OWNER))).toBe('42501');
    expect(await decide('verification.approved', 'approved')).toHaveLength(1);
    expect(
      await refused(() =>
        asAdmin('verification.stopped', (tx) =>
          tx.update(doctorProfile).set({
            standing: 'verified',
            approvedName: 'ط',
            approvedSpecialty: 'dental',
            verifiedAt: NOW,
          }),
        ),
      ),
    ).toBe('42501');
  });

  it('loses a paper’s key only with its deletion', async () => {
    await inA(DOCTOR, (tx) =>
      tx
        .update(verificationPaper)
        .set({ state: 'in_review', received: 10, pages: 1, uploadedAt: NOW, sentAt: NOW }),
    );
    const drop = (event: PlatformEvent) =>
      asAdmin(event, (tx) =>
        tx.update(verificationPaper).set({ wrappedKey: null, deletedAt: NOW }),
      );
    expect(await refused(() => drop('verification.approved'))).toBe('42501');
    await drop('verification.papers_deleted');
    const [row] = await inA(DOCTOR, (tx) => tx.select().from(verificationPaper));
    expect(row).toMatchObject({ wrappedKey: null, deletedAt: NOW });
    // Without its bytes it may be asked for again or replaced, and be nothing else.
    const move = (state: 'accepted' | 'returned' | 'replaced') =>
      asAdmin('verification.returned', (tx) => tx.update(verificationPaper).set({ state }));
    expect(await refused(() => move('accepted'))).toBe('42501');
    await move('returned');
    const mine = (state: 'in_review' | 'replaced') =>
      inA(DOCTOR, (tx) => tx.update(verificationPaper).set({ state }));
    expect(await refused(() => mine('in_review'))).toBe('42501');
    await mine('replaced');
  });
});

describe('what a clinic reads of a doctor', () => {
  const read = async (tx: Tx) => ({
    profiles: (await tx.select().from(doctorProfile)).length,
    photos: (await tx.select().from(doctorPhoto)).length,
  });

  it('is the profile and photo of its own active members', async () => {
    expect(await inA(OWNER, read)).toEqual({ profiles: 1, photos: 1 });
    expect(await inB(OWNER, read)).toEqual({ profiles: 0, photos: 0 });
    await superuserDb(workerDatabaseName()).execute(
      sql`update membership set status = 'deactivated' where user_id = ${DOCTOR}`,
    );
    expect(await inA(OWNER, read)).toEqual({ profiles: 0, photos: 0 });
  });
});

describe('addresses and the published copy', () => {
  const add = (inClinic: typeof inA, clinicId: string, address: string) =>
    inClinic(OWNER, (tx) => tx.insert(publicAddress).values({ address, clinicId }));

  it('a clinic adds its own first address and no other', async () => {
    expect(await refused(() => add(inA, B, 'clinic-b'))).toBe('42501');
    await add(inA, A, 'clinic-a');
    expect(await refused(() => add(inA, A, 'clinic-a2'))).toBe('23505');
    expect(await refused(() => add(inB, B, 'clinic-a'))).toBe('23505');
    expect(await refused(() => add(inB, B, '-bad'))).toBe('23514');
    expect(
      await refused(() => inA(OWNER, (tx) => tx.update(publicAddress).set({ changedAt: NOW }))),
    ).toBe('42501');
  });

  it('an old address leads to the current one, and the copy is its own clinic’s to write', async () => {
    await add(inA, A, 'old-name');
    await asAdmin('clinic.address_changed', async (tx) => {
      await tx.update(publicAddress).set({
        redirectsUntil: new Date('2027-12-24T09:00:00Z'),
        changedAt: NOW,
        changeReason: 'خطأ في الاسم',
      });
      await tx.insert(publicAddress).values({ address: 'new-name', clinicId: A, version: 2 });
    });
    // The reason is the platform's alone.
    expect(
      await refused(() =>
        inA(OWNER, (tx) => tx.select({ why: publicAddress.changeReason }).from(publicAddress)),
      ),
    ).toBe('42501');
    expect(
      await refused(() =>
        inB(OWNER, (tx) =>
          tx.insert(publishedClinic).values({ clinicId: A, content: {}, builtAt: NOW }),
        ),
      ),
    ).toBe('42501');
    await inA(OWNER, (tx) =>
      tx.insert(publishedClinic).values({ clinicId: A, content: { name: 'عيادة' }, builtAt: NOW }),
    );
    expect(await lookupPublicClinic(testDb(), 'old-name')).toEqual({
      clinicId: A,
      address: 'new-name',
      redirectsUntil: new Date('2027-12-24T09:00:00Z'),
      copy: { content: { name: 'عيادة' }, builtAt: NOW },
    });
    expect(await lookupPublicClinic(testDb(), 'new-name')).toMatchObject({ redirectsUntil: null });
    expect(await lookupPublicClinic(testDb(), 'nobody')).toBeNull();
    expect(await lookupPublicClinic(testDb(), "x' or 1")).toBeNull();
  });
});

describe('a branch’s place', () => {
  it('is answered by the platform across clinics, in its own action only', async () => {
    await inA(OWNER, async (tx) => {
      await insertBranch(tx, { id: BRANCH, tenantId: A });
      await tx.insert(branchPlaceCheck).values({
        tenantId: A,
        branchId: BRANCH,
        branchName: 'فرع',
        place: { address: 'شارع', landmark: null, pin: null },
        changedAt: NOW,
      });
    });
    expect(await asAdmin('clinic.viewed', (tx) => tx.select().from(branchPlaceCheck))).toEqual([]);
    const answer = (event: PlatformEvent) =>
      asAdmin(event, (tx) =>
        tx
          .update(branchPlaceCheck)
          .set({ state: 'checked', decidedAt: NOW, decidedBy: ADMIN })
          .where(eq(branchPlaceCheck.branchId, BRANCH)),
      );
    expect(await refused(() => answer('place.returned'))).toBe('42501');
    await answer('place.checked');
    // The clinic sends it again; it cannot call it checked.
    expect(
      await refused(() =>
        inA(OWNER, (tx) => tx.update(branchPlaceCheck).set({ branchName: 'فرع آخر' })),
      ),
    ).toBe('42501');
    await inA(OWNER, (tx) => tx.update(branchPlaceCheck).set({ state: 'waiting' }));
  });
});
