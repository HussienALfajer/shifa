// The only way a super admin comes to exist (A-01a criterion 13): `pnpm --filter @shifa/api
// seed:super-admin` (scripts/seed-super-admin.ts) calls this with a phone and a name. It creates
// the person without a password, marks them in platform_admin (audited
// `platform.admin_created`) and returns a one-time setup link valid 72 h; its token is stored
// hashed in Better Auth's verification table (a super admin has no clinic, so no setup_link row).
// Run again it gives a new link to a super admin who never set a password, and with
// `--reset-existing` it lets one who is locked out start again. Never for anybody else's account.
import { normalisePhone } from '@shifa/contracts';
import {
  type AuthDb,
  account,
  membership,
  type PlatformDb,
  platformAdmin,
  registerPlatformAdmin,
  session,
  type Tx,
  twoFactor,
  user,
  verification,
} from '@shifa/db';
import { and, eq, isNotNull } from 'drizzle-orm';
import { isDeployed } from '../../config/env.ts';
import { type Clock, systemClock } from '../../platform/clock.ts';
import { clearPassword, createPerson, userIdByPhone } from './accounts.ts';
import { ADMIN_SETUP_IDENTIFIER, LINK_TTL_MS, linkUrls, newLinkToken } from './links.ts';

export interface SeedSuperAdminInput {
  authDb: AuthDb;
  platformDb: PlatformDb;
  /** As typed; normalised to E.164 (+963, +90). */
  phone: string;
  name: string;
  /** Of a super admin who is locked out: the password, TOTP and sessions go. Creates nobody. */
  resetExisting?: boolean;
  clinicWebUrl: string;
  clock?: Clock;
}

export interface SeededSuperAdmin {
  userId: string;
  done: 'created' | 'link_issued' | 'reset';
  /** Shown once; the token is not stored. */
  setupUrl: string;
  expiresAt: Date;
}

export class SeedError extends Error {
  override name = 'SeedError';
}

export interface SeedArgs {
  phone: string;
  /** Empty with `resetExisting`: the account keeps its name. */
  name: string;
  resetExisting: boolean;
}

/**
 * `--phone <phone> (--name <name> | --reset-existing) [--allow-production]`. Refuses
 * NODE_ENV=production unless `--allow-production` is given (a super admin in production is a
 * deliberate act).
 */
export function parseSeedArgs(
  argv: readonly string[],
  nodeEnv: string | undefined,
  deploymentEnvironment?: string,
): SeedArgs {
  const value = (flag: string) => {
    const at = argv.indexOf(flag);
    const found = at >= 0 ? argv[at + 1] : undefined;
    return found && !found.startsWith('--') ? found : undefined;
  };
  const phone = value('--phone');
  const resetExisting = argv.includes('--reset-existing');
  const name = value('--name') ?? (resetExisting ? '' : undefined);
  if (!phone || name === undefined) {
    throw new SeedError(
      'usage: seed:super-admin --phone <phone> (--name <name> | --reset-existing) ' +
        '[--allow-production]',
    );
  }
  // Deployed by either signal (security review L4): NODE_ENV or DEPLOYMENT_ENVIRONMENT.
  const deployed =
    nodeEnv === 'production' || isDeployed({ DEPLOYMENT_ENVIRONMENT: deploymentEnvironment });
  if (deployed && !argv.includes('--allow-production')) {
    throw new SeedError('refused in a deployed environment without --allow-production');
  }
  return { phone, name, resetExisting };
}

export async function seedSuperAdmin(input: SeedSuperAdminInput): Promise<SeededSuperAdmin> {
  const phone = normalisePhone(input.phone);
  if (!phone.ok) throw new SeedError('the phone is not a valid +963 or +90 number');
  const now = (input.clock ?? systemClock).now();
  const { token, hash } = newLinkToken();
  const expiresAt = new Date(now.getTime() + LINK_TTL_MS);
  const answer = (userId: string, done: SeededSuperAdmin['done']): SeededSuperAdmin => ({
    userId,
    done,
    setupUrl: linkUrls(input.clinicWebUrl, token).url,
    expiresAt,
  });

  const admin = await input.authDb.withAuth((tx) => adminByPhone(tx, phone.e164));
  if (admin !== null) {
    if (admin.hasPassword && input.resetExisting !== true) {
      throw new SeedError(
        'this super admin has a password already; --reset-existing removes it, the authenticator ' +
          'and every session, and prints a new link',
      );
    }
    const { userId } = admin;
    const reset = input.resetExisting === true;
    await input.platformDb.withPlatformAdmin(
      {
        actorId: userId,
        event: reset ? 'platform.admin_reset' : 'platform.admin_link_issued',
        targetId: userId,
      },
      // The audit row is written after this: without it no link is printed.
      () =>
        input.authDb.withAuth(async (tx) => {
          if (reset) await resetAccount(tx, userId, now);
          await putLink(tx, userId, { hash, expiresAt, now });
        }),
    );
    return answer(userId, reset ? 'reset' : 'link_issued');
  }
  if (input.resetExisting === true) throw new SeedError('no super admin has this phone');

  const name = input.name.trim();
  if (name.length === 0 || name.length > 200)
    throw new SeedError('the name must be 1 to 200 characters');
  const unfinished = await unfinishedSeed(input.authDb, phone.e164);
  const userId = await input.authDb.withAuth(async (tx) => {
    // Never takes over an account in use (that would reset someone's password); only a run that
    // stopped before platform_admin was written is picked up again (review 5).
    const existing = await userIdByPhone(tx, phone.e164);
    if (existing !== null && existing !== unfinished) {
      throw new SeedError('an account with this phone already exists');
    }
    const id = existing ?? (await createPerson(tx, { name, phoneE164: phone.e164, now }));
    await putLink(tx, id, { hash, expiresAt, now });
    return id;
  });
  await input.platformDb.withPlatformAdmin(
    { actorId: userId, event: 'platform.admin_created', targetId: userId },
    (tx) => registerPlatformAdmin(tx, userId),
  );
  return answer(userId, 'created');
}

/** The person's one setup link: an earlier one ends. */
async function putLink(
  tx: Tx,
  userId: string,
  { hash, expiresAt, now }: { hash: string; expiresAt: Date; now: Date },
): Promise<void> {
  const identifier = `${ADMIN_SETUP_IDENTIFIER}:${userId}`;
  await tx.delete(verification).where(eq(verification.identifier, identifier));
  await tx
    .insert(verification)
    .values({ identifier, value: hash, expiresAt, createdAt: now, updatedAt: now });
}

/** No way in is left but the new link, which asks for a new password and a new authenticator. */
async function resetAccount(tx: Tx, userId: string, now: Date): Promise<void> {
  await clearPassword(tx, userId, now);
  await tx.delete(twoFactor).where(eq(twoFactor.userId, userId));
  await tx.update(user).set({ twoFactorEnabled: false, updatedAt: now }).where(eq(user.id, userId));
  await tx.delete(session).where(eq(session.userId, userId));
}

/** The super admin with this phone, or null: nobody has it, or somebody who is none. */
async function adminByPhone(
  tx: Tx,
  phoneE164: string,
): Promise<{ userId: string; hasPassword: boolean } | null> {
  const userId = await userIdByPhone(tx, phoneE164);
  if (userId === null) return null;
  const [admin] = await tx
    .select({ id: platformAdmin.userId })
    .from(platformAdmin)
    .where(eq(platformAdmin.userId, userId));
  return admin ? { userId, hasPassword: await hasPassword(tx, userId) } : null;
}

async function hasPassword(tx: Tx, userId: string): Promise<boolean> {
  const set = and(eq(account.userId, userId), isNotNull(account.password));
  return (await tx.$count(account, set)) > 0;
}

/**
 * The account an earlier seed run left behind (created, then the platform step failed): no
 * password, no membership, not yet a super admin. Null for any other account or none.
 */
async function unfinishedSeed(authDb: AuthDb, phoneE164: string): Promise<string | null> {
  const found = await authDb.withAuth(async (tx) => {
    const id = await userIdByPhone(tx, phoneE164);
    // A super admin was answered before this.
    return id === null || (await hasPassword(tx, id)) ? null : id;
  });
  if (found === null) return null;
  const memberships = await authDb.withUser(found, (tx) =>
    // Own memberships only: the auth path also sees invitations for the phone (A-01-05).
    tx.select({ id: membership.id }).from(membership).where(eq(membership.userId, found)),
  );
  return memberships.length === 0 ? found : null;
}
