// A-01a criterion 13: super admins come from the seed command only. It takes a phone and a name,
// refuses NODE_ENV=production without --allow-production, never takes over an existing account,
// stores the link token only as a hash, and audits the creation (platform.admin_created).
import { createHash, randomUUID } from 'node:crypto';
import { account, platformAdmin, session, twoFactor, user, verification } from '@shifa/db';
import {
  superuserDb,
  syntheticPhones,
  testAuthDb,
  testPlatformDb,
  workerDatabaseName,
} from '@shifa/db/testing';
import { and, eq, isNotNull } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { parseSeedArgs, SeedError, seedSuperAdmin } from '../../src/modules/identity/index.ts';
import { platformAuditRows, resetDatabase, tokenOf } from '../platform/support.ts';
import { seedPerson } from './support.ts';

const [FIRST = '', TAKEN = ''] = syntheticPhones(2026_11_29, 2);
const seed = (phone: string, resetExisting = false) =>
  seedSuperAdmin({
    authDb: testAuthDb(),
    platformDb: testPlatformDb(),
    phone,
    name: 'مشرف تجريبي',
    resetExisting,
    clinicWebUrl: 'https://clinic.shifa.invalid',
  });
const su = () => superuserDb(workerDatabaseName());
const hashOf = (url: string) => createHash('sha256').update(tokenOf(url)).digest('hex');
const adminEvents = async () =>
  (await platformAuditRows()).map((r) => r.event).filter((e) => e.startsWith('platform.'));

/** A password, TOTP and a session: the account as it is after the first sign-in. */
async function inUse(userId: string): Promise<void> {
  const row = { accountId: userId, providerId: 'credential', userId, password: 'a-hash' };
  await su().insert(account).values(row);
  await su().insert(twoFactor).values({ secret: 'sealed', backupCodes: 'sealed', userId });
  await su().update(user).set({ twoFactorEnabled: true }).where(eq(user.id, userId));
  const expiresAt = new Date(Date.now() + 3_600_000);
  await su().insert(session).values({ userId, token: randomUUID(), expiresAt });
}
const counts = async (userId: string) => ({
  passwords: await su().$count(
    account,
    and(eq(account.userId, userId), isNotNull(account.password)),
  ),
  totp: await su().$count(twoFactor, eq(twoFactor.userId, userId)),
  sessions: await su().$count(session, eq(session.userId, userId)),
});

beforeEach(async () => {
  await resetDatabase();
});

describe('seed:super-admin arguments', () => {
  it('needs a phone and a name', () => {
    expect(parseSeedArgs(['--phone', FIRST, '--name', 'م'], undefined)).toEqual({
      phone: FIRST,
      name: 'م',
      resetExisting: false,
    });
    // An account that exists keeps its name.
    expect(parseSeedArgs(['--phone', FIRST, '--reset-existing'], undefined)).toEqual({
      phone: FIRST,
      name: '',
      resetExisting: true,
    });
    const reset = ['--phone', FIRST, '--reset-existing'];
    expect(() => parseSeedArgs(reset, 'production')).toThrow(/allow-production/);
    expect(() => parseSeedArgs(['--phone', FIRST], undefined)).toThrow(SeedError);
    expect(() => parseSeedArgs(['--name', 'م', '--phone'], undefined)).toThrow(SeedError);
  });

  it('refuses production without --allow-production', () => {
    const argv = ['--phone', FIRST, '--name', 'م'];
    expect(() => parseSeedArgs(argv, 'production')).toThrow(/allow-production/);
    expect(parseSeedArgs([...argv, '--allow-production'], 'production').phone).toBe(FIRST);
    expect(() => parseSeedArgs(argv, undefined, 'staging')).toThrow(/allow-production/);
    expect(() => parseSeedArgs(argv, undefined, 'live')).toThrow(/allow-production/);
    expect(parseSeedArgs(argv, undefined, 'development').phone).toBe(FIRST);
  });
});

describe('seedSuperAdmin()', () => {
  it('creates a super admin with a hashed one-time link, audited', async () => {
    const seeded = await seed(FIRST);
    const token = tokenOf(seeded.setupUrl);
    const hash = createHash('sha256').update(token).digest('hex');
    const rows = await superuserDb(workerDatabaseName()).select().from(verification);
    expect(rows.map((r) => r.value)).toEqual([hash]);
    expect(JSON.stringify(rows)).not.toContain(token);
    expect(await superuserDb(workerDatabaseName()).select().from(platformAdmin)).toMatchObject([
      { userId: seeded.userId },
    ]);
    expect(
      (await platformAuditRows()).filter((r) => r.event === 'platform.admin_created'),
    ).toMatchObject([{ actorId: seeded.userId, targetId: seeded.userId, tenantId: null }]);
  });

  it('never takes over an existing account', async () => {
    await seedPerson(TAKEN);
    await expect(seed(TAKEN)).rejects.toThrow(SeedError);
    expect(await superuserDb(workerDatabaseName()).select().from(platformAdmin)).toHaveLength(0);
  });

  it('gives a new link to a super admin who never set a password, and the old one ends', async () => {
    const first = await seed(FIRST);
    const again = await seed(FIRST);
    expect(again.userId).toBe(first.userId);
    expect(again.done).toBe('link_issued');
    const rows = await su().select().from(verification);
    expect(rows.map((r) => r.value)).toEqual([hashOf(again.setupUrl)]);
    expect(await su().select().from(platformAdmin)).toHaveLength(1);
    expect(await adminEvents()).toEqual(['platform.admin_created', 'platform.admin_link_issued']);
  });

  describe('a super admin who is locked out', () => {
    it('is reset only when asked: password, TOTP and sessions gone, a new link, audited', async () => {
      const { userId } = await seed(FIRST);
      await inUse(userId);
      await expect(seed(FIRST)).rejects.toThrow(/--reset-existing/);
      expect(await counts(userId)).toEqual({ passwords: 1, totp: 1, sessions: 1 });

      const reset = await seed(FIRST, true);
      expect(reset).toMatchObject({ userId, done: 'reset' });
      expect(await counts(userId)).toEqual({ passwords: 0, totp: 0, sessions: 0 });
      const [person] = await su().select().from(user).where(eq(user.id, userId));
      expect(person?.twoFactorEnabled).toBe(false);
      const rows = await su().select().from(verification);
      expect(rows.map((r) => r.value)).toEqual([hashOf(reset.setupUrl)]);
      expect(await adminEvents()).toEqual(['platform.admin_created', 'platform.admin_reset']);
    });

    it('nobody else is: an account of a clinic, or none', async () => {
      const { userId: id } = await seedPerson(TAKEN);
      const before = await counts(id);
      await expect(seed(TAKEN, true)).rejects.toThrow(SeedError);
      await expect(seed(FIRST, true)).rejects.toThrow(SeedError);
      expect(await counts(id)).toEqual(before);
      expect(await su().select().from(platformAdmin)).toHaveLength(0);
      expect(await su().select().from(verification)).toHaveLength(0);
    });
  });

  it('refuses a malformed phone', async () => {
    await expect(seed('12')).rejects.toThrow(SeedError);
  });
});
