// The inbox of an account and the phones it is read on (spec A-11b criteria 28 to 30, 63; ADR-0038; slice
// A-11b-04). A line is written as the account's own database role, one for each source however often
// it is delivered, and kept twelve months. It holds ids, times, numbers and the clinic's name: of a
// paper only that there is one. The phones are found on the auth path; a token is never logged.
import type { InboxEvent } from '@shifa/contracts';
import {
  type AuthDb,
  type InboxSubject,
  type PatientDb,
  patientAccount,
  patientDevice,
  patientInbox,
  patientSession,
} from '@shifa/db';
import { and, count, eq, gt, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import type { PatientReach } from '../../access/index.ts';
import { inboxLineId } from '../messaging/index.ts';

const DAY = 86_400_000;
const KEPT_DAYS = 365;
/** A phone that said nothing for a week may have lost the app (ADR-0038). */
const SEEN_DAYS = 7;

export const inboxSince = (now: Date): Date => new Date(now.getTime() - KEPT_DAYS * DAY);

export interface InboxLine {
  /** The clinic's message or news it came from. */
  sourceId: string;
  event: InboxEvent;
  personId: string | null;
  clinic: { id: string; name: string } | null;
  subject: InboxSubject | null;
  target: { kind: 'appointment' | 'paper' | 'person'; id: string } | null;
}

/** Its id; the line is there whether it was written now or before. */
export async function writeLine(
  db: PatientDb,
  accountId: string,
  line: InboxLine,
  now: Date,
): Promise<string> {
  const { clinic, ...rest } = line;
  const id = inboxLineId(accountId, line.sourceId);
  await db.withAccount(accountId, async (tx) => {
    await tx
      .insert(patientInbox)
      .values({
        ...rest,
        id,
        accountId,
        clinicId: clinic?.id ?? null,
        clinicName: clinic === null || clinic.name === '' ? null : clinic.name,
        at: now,
      })
      .onConflictDoNothing();
    await tx.delete(patientInbox).where(lte(patientInbox.at, inboxSince(now)));
  });
  return id;
}

/** A session's reach, with the appointments it booked itself outside its clinic. */
export interface LineReach extends PatientReach {
  readonly bookedElsewhere: readonly string[];
}

/** The lines in reach: the account's own, a clinic's that the session reads, and of its own bookings. */
export const linesIn = ({ provenIn, bookedElsewhere: own }: LineReach) =>
  provenIn === null
    ? undefined
    : or(
        isNull(patientInbox.clinicId),
        eq(patientInbox.clinicId, provenIn),
        own.length === 0 ? undefined : inArray(sql`${patientInbox.target}->>'id'`, [...own]),
      );

export const unreadLines = (db: PatientDb, reach: LineReach, now: Date): Promise<number> =>
  db.withAccount(reach.accountId, async (tx) => {
    const { readAt, at } = patientInbox;
    const [row] = await tx
      .select({ n: count() })
      .from(patientInbox)
      .where(and(isNull(readAt), gt(at, inboxSince(now)), linesIn(reach)));
    return row?.n ?? 0;
  });

export interface AccountDevice {
  id: string;
  accountId: string;
  /** The clinic whose reception confirmed it; null: it proved its number itself. */
  provenIn: string | null;
  token: string;
  /** It may show nothing: no permission, the channel off, or not seen for a week. */
  silent: boolean;
  liveTurn: boolean;
  leaveNow: boolean;
  appVersion: string | null;
}
export interface AccountReach {
  phoneE164: string | null;
  /** The last choices of «دورك الآن»: `near` 0 is «لا تنبهني», null never asked. */
  near: number | null;
  travel: number | null;
  /** Those push reaches. */
  devices: AccountDevice[];
  /** Of every phone signed in, reached by push or not: what its app can show. */
  appVersions: string[];
}

/** The accounts that stand, with the phones push reaches; one being deleted is left out. */
export async function reachOf(
  db: AuthDb,
  accountIds: readonly string[],
  now: Date,
): Promise<ReadonlyMap<string, AccountReach>> {
  const ids = [...new Set(accountIds)];
  if (ids.length === 0) return new Map();
  const [accounts, devices] = await db.withAuth(async (tx) => [
    await tx
      .select({
        id: patientAccount.id,
        phoneE164: patientAccount.phoneE164,
        near: patientAccount.lastNear,
        travel: patientAccount.lastTravel,
      })
      .from(patientAccount)
      .where(and(inArray(patientAccount.id, ids), isNull(patientAccount.deletesOn))),
    await tx
      .select({
        device: patientDevice,
        provenIn: patientSession.provenIn,
        lastUsedAt: patientSession.lastUsedAt,
      })
      .from(patientDevice)
      .innerJoin(patientSession, eq(patientSession.id, patientDevice.id))
      .where(
        and(
          inArray(patientDevice.accountId, ids),
          isNull(patientSession.endedAt),
          gt(patientSession.expiresAt, now),
        ),
      ),
  ]);
  const since = now.getTime() - SEEN_DAYS * DAY;
  const reach = new Map<string, AccountReach>(
    accounts.map(({ id, ...account }) => [id, { ...account, devices: [], appVersions: [] }]),
  );
  for (const { device, provenIn, lastUsedAt } of devices) {
    const { id, accountId, pushToken: token, liveTurn, leaveNow, appVersion } = device;
    if (appVersion !== null) reach.get(accountId)?.appVersions.push(appVersion);
    if (token === null) continue;
    const seen = Math.max(
      lastUsedAt.getTime(),
      device.updatedAt.getTime(),
      device.lastReceiptAt?.getTime() ?? 0,
    );
    const silent = !isShown(device) || seen < since;
    const known = { id, accountId, provenIn, token, silent, liveTurn, leaveNow, appVersion };
    reach.get(accountId)?.devices.push(known);
  }
  return reach;
}

/** The phone shows what push brings. */
export const isShown = ({
  permission,
  channel,
}: Pick<typeof patientDevice.$inferSelect, 'permission' | 'channel'>): boolean =>
  permission === 'granted' && channel !== 'none';

/** The push service no longer knows it, or another session took it. */
export async function forgetToken(db: AuthDb, token: string, except?: string): Promise<void> {
  await db.withAuth(async (tx) => {
    const held = await tx
      .select({ id: patientDevice.id })
      .from(patientDevice)
      .where(eq(patientDevice.pushToken, token));
    for (const { id } of held) {
      if (id === except) continue;
      await tx.update(patientDevice).set({ pushToken: null }).where(eq(patientDevice.id, id));
    }
  });
}
