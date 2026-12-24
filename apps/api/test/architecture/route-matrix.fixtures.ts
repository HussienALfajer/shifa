// Fixtures of the route matrix (route-matrix.test.ts): fresh phones, clinics with a pending or a
// set-up owner, and the calling person's TOTP put in a known state, so each sample request shows
// access only.
import { randomUUID } from 'node:crypto';
import {
  announcement,
  appointment,
  appointmentEvent,
  appointmentType,
  appointmentTypeDoctor,
  appointmentTypeRoom,
  area,
  branch,
  city,
  createClinic,
  membership,
  message,
  patient,
  patientField,
  platformAdmin,
  room,
  settingValue,
  supportAccessGrant,
  tenantOverride,
  twoFactor,
} from '@shifa/db';
import {
  fixtureId,
  superuserDb,
  syntheticPhones,
  testAuthDb,
  testPlatformDb,
  workerDatabaseName,
} from '@shifa/db/testing';
import { eq, sql } from 'drizzle-orm';
import { newLinkToken } from '../../src/modules/identity/links.ts';
import { sealSecret } from '../../src/modules/identity/secret-box.ts';
import { base32Encode } from '../../src/modules/identity/totp.ts';
import { seedPerson } from '../identity/support.ts';
import { totpAt } from '../identity/totp.ts';
import { TEST_SECRETS } from '../support.ts';

/** Fresh phones for clinic owners and links (a used link's phone has an account). */
const spare = syntheticPhones(2026_11_28, 1200);
let spareIndex = 0;
export const nextPhone = () => {
  const phone = spare[spareIndex];
  spareIndex += 1;
  if (!phone) throw new Error('out of spare phones');
  return phone;
};

/** A clinic with a pending owner and a fresh link; returns the link's token. */
export async function clinicWithLink(
  ownerPhone: string = nextPhone(),
): Promise<{ clinicId: string; token: string }> {
  const { token, hash } = newLinkToken();
  const created = await testPlatformDb().withPlatformAdmin(
    { actorId: fixtureId('matrix super admin'), event: 'clinic.created' },
    (tx) =>
      createClinic(tx, {
        name: 'عيادة المصفوفة',
        type: 'solo',
        owner: {
          displayName: 'مالك المصفوفة',
          phoneE164: ownerPhone,
          link: {
            purpose: 'owner_setup',
            tokenHash: hash,
            expiresAt: new Date(Date.now() + 3_600_000),
          },
        },
      }),
  );
  return { clinicId: created.tenantId, token };
}

/** A new clinic with an override of `limits.branches` (written as the superuser). */
export async function clinicWithOverride(): Promise<string> {
  const { clinicId } = await clinicWithLink();
  await superuserDb(workerDatabaseName())
    .insert(tenantOverride)
    .values({
      tenantId: clinicId,
      key: 'limits.branches',
      value: 2,
      reason: 'سبب تجريبي للمصفوفة',
      setBy: fixtureId('matrix super admin'),
    });
  return clinicId;
}

/** A new clinic whose idle sign-out the super admin locked (A-02-04 unlock). */
export async function clinicWithLock(): Promise<string> {
  const { clinicId } = await clinicWithLink();
  await superuserDb(workerDatabaseName()).insert(settingValue).values({
    tenantId: clinicId,
    scope: 'organization',
    key: 'session.idle_minutes',
    value: 60,
    locked: true,
  });
  return clinicId;
}

/**
 * A fresh active announcement for every clinic (A-02-07), written as the superuser: each edit, end
 * or dismissal of the matrix gets its own.
 */
export async function announcementOf(): Promise<string> {
  const [row] = await superuserDb(workerDatabaseName())
    .insert(announcement)
    .values({
      body: 'إعلان المصفوفة',
      level: 'info',
      startsAt: new Date(Date.now() - 3_600_000),
      target: 'all',
      createdBy: fixtureId('matrix announcer'),
      createdByName: 'مشرف تجريبي',
    })
    .returning({ id: announcement.id });
  if (!row) throw new Error('announcement not written');
  return row.id;
}

let fixtureCharts = 0;

/**
 * A fresh chart of `tenantId` written as the superuser (A-03-02), archived for a restore; file
 * numbers from 100000 so they never meet the ones the registration sample takes.
 */
export async function chartOf(
  tenantId: string,
  state: 'active' | 'archived' = 'active',
): Promise<{ id: string; updatedAt: string }> {
  fixtureCharts += 1;
  const at = new Date();
  const actor = fixtureId('matrix registrar');
  const [row] = await superuserDb(workerDatabaseName())
    .insert(patient)
    .values({
      tenantId,
      id: randomUUID(),
      fileNumber: 100_000 + fixtureCharts,
      givenName: 'مريض',
      familyName: 'المصفوفة',
      contactPhone: nextPhone(),
      sex: 'male',
      birthDate: '1990-01-01',
      state,
      archivedAt: state === 'archived' ? at : null,
      archivedBy: state === 'archived' ? actor : null,
      createHash: '0'.repeat(64),
      createdBy: actor,
      updatedBy: actor,
      createdAt: at,
      updatedAt: at,
    })
    .returning({ id: patient.id, updatedAt: patient.updatedAt });
  if (!row) throw new Error('chart not written');
  return { id: row.id, updatedAt: row.updatedAt.toISOString() };
}

/**
 * A fresh custom field of `tenantId` written as the superuser (A-03-05), archived for a restore,
 * with the clinic's next number (as the create takes it). The clinic's earlier fields are purged
 * first, so it is the only live one (the order names it alone) and creates stay within
 * `limits.custom_fields`.
 */
export async function fieldOf(
  tenantId: string,
  state: 'active' | 'archived' = 'active',
): Promise<{ key: string; updatedAt: string }> {
  await purgeFieldsOf(tenantId);
  const at = new Date();
  const actor = fixtureId('matrix field owner');
  const [last] = await superuserDb(workerDatabaseName())
    .select({ number: sql<number>`coalesce(max(${patientField.number}), 0)::int` })
    .from(patientField)
    .where(eq(patientField.tenantId, tenantId));
  const number = (last?.number ?? 0) + 1;
  const [row] = await superuserDb(workerDatabaseName())
    .insert(patientField)
    .values({
      tenantId,
      number,
      key: `cf_${String(number)}`,
      label: `حقل المصفوفة ${String(number)}`,
      type: 'text',
      rules: {
        validation: { minLength: null, maxLength: null, min: null, max: null, pattern: null },
        default: null,
      },
      section: 'المصفوفة',
      position: 0,
      viewRoles: ['owner'],
      editRoles: ['owner'],
      state,
      archivedAt: state === 'archived' ? at : null,
      createdBy: actor,
      updatedBy: actor,
      createdAt: at,
      updatedAt: at,
    })
    .returning({ key: patientField.key, updatedAt: patientField.updatedAt });
  if (!row) throw new Error('field not written');
  return { key: row.key, updatedAt: row.updatedAt.toISOString() };
}

const freshName = (prefix: string) => `${prefix} ${randomUUID().slice(0, 8)}`;

/**
 * A fresh room of `tenantId` in a fresh branch (so the order names it alone), written as the
 * superuser (A-04-02), archived for a restore.
 */
export async function roomOf(
  tenantId: string,
  state: 'active' | 'archived' = 'active',
): Promise<{ id: string; branchId: string; updatedAt: string }> {
  const db = superuserDb(workerDatabaseName());
  const at = new Date();
  const actor = fixtureId('matrix room owner');
  const [home] = await db
    .insert(branch)
    .values({ tenantId, name: 'فرع الغرف' })
    .returning({ id: branch.id });
  if (!home) throw new Error('branch not written');
  const name = freshName('غرفة');
  const [row] = await db
    .insert(room)
    .values({
      tenantId,
      branchId: home.id,
      name,
      nameKey: name,
      kind: 'room',
      position: 0,
      archivedAt: state === 'archived' ? at : null,
      createdBy: actor,
      updatedBy: actor,
      createdAt: at,
      updatedAt: at,
    })
    .returning({ id: room.id, updatedAt: room.updatedAt });
  if (!row) throw new Error('room not written');
  return { id: row.id, branchId: home.id, updatedAt: row.updatedAt.toISOString() };
}

/** A fresh appointment type of `tenantId` written as the superuser (A-04-02). */
export async function appointmentTypeOf(
  tenantId: string,
  state: 'active' | 'archived' = 'active',
): Promise<{ id: string; updatedAt: string }> {
  const at = new Date();
  const actor = fixtureId('matrix type owner');
  const name = freshName('نوع');
  const [row] = await superuserDb(workerDatabaseName())
    .insert(appointmentType)
    .values({
      tenantId,
      name,
      nameKey: name,
      durationMinutes: 20,
      bufferMinutes: 0,
      colour: 'teal',
      archivedAt: state === 'archived' ? at : null,
      createdBy: actor,
      updatedBy: actor,
      createdAt: at,
      updatedAt: at,
    })
    .returning({ id: appointmentType.id, updatedAt: appointmentType.updatedAt });
  if (!row) throw new Error('type not written');
  return { id: row.id, updatedAt: row.updatedAt.toISOString() };
}

/** Removes every appointment type of `tenantId` with its links (the starter needs none). */
export async function clearTypesOf(tenantId: string): Promise<void> {
  const db = superuserDb(workerDatabaseName());
  // A-04-04: the matrix's bookings refer to types; they go first (messages, history, appointments).
  await db.delete(message).where(eq(message.tenantId, tenantId));
  await db.delete(appointmentEvent).where(eq(appointmentEvent.tenantId, tenantId));
  await db.delete(appointment).where(eq(appointment.tenantId, tenantId));
  await db.delete(appointmentTypeDoctor).where(eq(appointmentTypeDoctor.tenantId, tenantId));
  await db.delete(appointmentTypeRoom).where(eq(appointmentTypeRoom.tenantId, tenantId));
  await db.delete(appointmentType).where(eq(appointmentType.tenantId, tenantId));
}

/** Purges every field of `tenantId` (tombstones). */
async function purgeFieldsOf(tenantId: string): Promise<void> {
  const at = new Date();
  await superuserDb(workerDatabaseName())
    .update(patientField)
    .set({ state: 'purged', archivedAt: at, purgedAt: at, updatedAt: at })
    .where(eq(patientField.tenantId, tenantId));
}

/**
 * A fresh city (with a fresh area) written as the superuser (A-02-06): archived for a restore,
 * live otherwise, each with a unique name so adds and renames never collide.
 */
export async function placeOf(
  kind: 'city' | 'area',
  state: 'live' | 'archived' = 'live',
): Promise<string> {
  const su = superuserDb(workerDatabaseName());
  const tag = randomUUID().slice(0, 8);
  const archivedAt = state === 'archived' ? new Date() : null;
  const [c] = await su
    .insert(city)
    .values({
      name: `مدينة ${tag}`,
      nameKey: `مدينه ${tag}`,
      archivedAt: kind === 'city' ? archivedAt : null,
    })
    .returning({ id: city.id });
  if (!c) throw new Error('city not written');
  if (kind === 'city') return c.id;
  const [a] = await su
    .insert(area)
    .values({ cityId: c.id, name: `منطقة ${tag}`, nameKey: `منطقه ${tag}`, archivedAt })
    .returning({ id: area.id });
  if (!a) throw new Error('area not written');
  return a.id;
}

/**
 * The callers' clinic (A-02-03): the test feature on (so the gated probe shows a pass), and limits
 * high enough that the matrix's many adds and branches show access, never a full limit.
 */
export async function openLimitsAndTestFeature(tenantId: string): Promise<void> {
  const base = { tenantId, reason: 'سبب تجريبي للمصفوفة', setBy: fixtureId('matrix super admin') };
  await superuserDb(workerDatabaseName())
    .insert(tenantOverride)
    .values([
      { ...base, key: 'test.feature', value: true },
      { ...base, key: 'limits.practitioners', value: 100_000 },
      { ...base, key: 'limits.branches', value: 100_000 },
    ]);
}

/** A clinic whose owner set up an account (the owner membership bound and active). */
export async function clinicWithAccountOwner(): Promise<string> {
  const phone = nextPhone();
  const { userId } = await seedPerson(phone);
  const { clinicId: id } = await clinicWithLink(phone);
  await superuserDb(workerDatabaseName())
    .update(membership)
    .set({ userId, status: 'active' })
    .where(eq(membership.tenantId, id));
  return id;
}

/** An open support grant of `adminUserId` (any id for refused callers) on a new clinic (A-02-05). */
export async function openSupportGrant(
  adminUserId: string = randomUUID(),
  tenantId?: string,
  handoffHash: string | null = null,
): Promise<{ grantId: string; clinicId: string }> {
  const clinicId = tenantId ?? (await clinicWithLink()).clinicId;
  const [row] = await superuserDb(workerDatabaseName())
    .insert(supportAccessGrant)
    .values({
      tenantId: clinicId,
      adminUserId,
      adminName: 'مشرف المصفوفة',
      reason: 'سبب تجريبي لدخول الدعم',
      expiresAt: new Date(Date.now() + 3_600_000),
      handoffTokenHash: handoffHash,
      handoffExpiresAt: handoffHash ? new Date(Date.now() + 120_000) : null,
    })
    .returning({ id: supportAccessGrant.id });
  if (!row) throw new Error('no grant');
  return { grantId: row.id, clinicId };
}

/** A fresh hand-off token of an open grant of a new super admin (the exchange route). */
export async function supportHandoffToken(): Promise<string> {
  const { userId } = await seedPerson(nextPhone());
  await superuserDb(workerDatabaseName()).insert(platformAdmin).values({ userId });
  const { token, hash } = newLinkToken();
  await openSupportGrant(userId, undefined, hash);
  return token;
}

/** A known TOTP key, so the matrix can send a valid code. */
const TOTP_KEY = Buffer.alloc(20, 7);

/** Puts `userId`'s TOTP in `state` and returns the current code. */
export async function totpState(
  userId: string | undefined,
  state: 'none' | 'unconfirmed' | 'enrolled' | 'reenrolling',
): Promise<string> {
  const code = totpAt(base32Encode(TOTP_KEY), new Date());
  if (userId === undefined) return code;
  await testAuthDb().withAuth(async (tx) => {
    await tx.delete(twoFactor).where(eq(twoFactor.userId, userId));
    if (state === 'none') return;
    await tx.insert(twoFactor).values({
      userId,
      secret: sealSecret(TOTP_KEY, TEST_SECRETS.betterAuthSecret),
      backupCodes: '[]',
      verified: state !== 'unconfirmed',
      failedVerificationCount: 0,
      // A re-enrolment pending with the same known key (OD-98), so the new app's code is known.
      pendingSecret:
        state === 'reenrolling' ? sealSecret(TOTP_KEY, TEST_SECRETS.betterAuthSecret) : null,
    });
  });
  return code;
}
