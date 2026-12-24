// The queue of «توثيق الأطباء» (spec A-11a criteria 4, 49; the screen contract's `A11VerifyQueue`):
// requests to decide, branches' places to look at, licences ending within 30 days, and everyone;
// oldest first, a page at a time. A doctor is searched by a part of the name, sent in a body: the
// audit row says a search was made and not for whom.
import { Inject, Injectable } from '@nestjs/common';
import {
  placeKey,
  type platformVerifications,
  type RequestQuery,
  VERIFICATION_RULES,
  type VerificationCounts,
  type VerificationItem,
  type VerificationListKey,
  type VerificationQueue,
} from '@shifa/contracts';
import {
  branchPlaceCheck,
  city,
  doctorProfile,
  doctorVerification,
  type PlatformDb,
  type PlatformTx,
  tenant,
} from '@shifa/db';
import { and, asc, count, eq, gt, lte, or, type SQL, sql } from 'drizzle-orm';
import type { Principal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { addDays, DEFAULT_TIME_ZONE, todayIn } from '../scheduling/index.ts';
import type { ProfileRow, VerificationRow } from './paper-store.ts';
import { stateOf } from './state.ts';
import { VERIFICATION_PLATFORM_DB } from './tokens.ts';

const PAGE = 50;
/** Matches a search answers at once; a longer name finds the rest. */
const FOUND = 50;

/** The last item of the page before. */
interface Cursor {
  since: Date;
  id: string;
}
interface Found {
  at: Date;
  item: VerificationItem;
}

/** First sending, one sent again, or a change of a verified doctor (the page keeps the old). */
export function kindOf(
  profile: Pick<ProfileRow, 'standing'>,
  { decision }: Pick<VerificationRow, 'decision'>,
): 'first' | 'resent' | 'change' {
  if (profile.standing === 'verified') return 'change';
  return decision === null ? 'first' : 'resent';
}

function cursorOf(text: string | undefined): Cursor | null {
  const [since, id] = text?.split('_') ?? [];
  const at = new Date(since ?? '');
  return id && !Number.isNaN(at.getTime()) ? { since: at, id } : null;
}

const after = (cursor: Cursor | null, since: SQL, id: SQL): SQL | undefined =>
  cursor
    ? sql`(${since}, ${id}) > (${cursor.since.toISOString()}::timestamptz, ${cursor.id}::uuid)`
    : undefined;

@Injectable()
export class PlatformQueue {
  constructor(
    @Inject(VERIFICATION_PLATFORM_DB) private readonly platformDb: PlatformDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  list(
    { userId }: Principal,
    { list, cursor }: RequestQuery<typeof platformVerifications>,
    requestId: string,
  ): Promise<VerificationQueue> {
    return this.platformDb.withPlatformAdmin(
      { actorId: userId, event: 'verification.listed', requestId, data: { list } },
      async (tx) => {
        const from = cursorOf(cursor);
        const found: Found[] = [];
        if (list !== 'places') found.push(...(await this.#doctors(tx, list, from)));
        if (list === 'places' || list === 'all') found.push(...(await places(tx, list, from)));
        found.sort((a, b) => a.at.getTime() - b.at.getTime() || (a.item.id < b.item.id ? -1 : 1));
        const page = found.slice(0, PAGE).map((f) => f.item);
        const last = page.at(-1);
        return {
          counts: await this.#counts(tx),
          items: page,
          next: last && found.length > PAGE ? `${last.since}_${last.id}` : null,
        };
      },
    );
  }

  search({ userId }: Principal, name: string, requestId: string): Promise<VerificationQueue> {
    return this.platformDb.withPlatformAdmin(
      { actorId: userId, event: 'verification.searched', requestId },
      async (tx) => {
        const words = placeKey(name).replace(/[\\%_]/gu, '\\$&');
        // Signs alone name nobody.
        const where = words ? sql`${doctorVerification.nameKey} like ${`%${words}%`}` : sql`false`;
        const found = await doctors(tx, where, FOUND);
        return {
          counts: await this.#counts(tx),
          items: found.map((row) => doctorItem(row).item),
          next: null,
        };
      },
    );
  }

  async #doctors(
    tx: PlatformTx,
    list: Exclude<VerificationListKey, 'places'>,
    from: Cursor | null,
  ): Promise<Found[]> {
    if (list === 'licences') {
      const since = sql`(${doctorVerification.approvedLicenceEndsOn}::timestamp at time zone 'UTC')`;
      const where = and(this.#ending(), after(from, since, sql`${doctorVerification.userId}`));
      return (await doctors(tx, where, PAGE + 1, since)).map(licenceItem);
    }
    const where = and(
      list === 'waiting' ? eq(doctorProfile.request, 'in_review') : undefined,
      after(from, sql`${doctorVerification.sentAt}`, sql`${doctorVerification.userId}`),
    );
    return (await doctors(tx, where, PAGE + 1)).map(doctorItem);
  }

  /** Verified with a licence that ends within 30 days, or ended (criterion 4). */
  #ending(): SQL | undefined {
    const until = addDays(
      todayIn(DEFAULT_TIME_ZONE, this.clock),
      VERIFICATION_RULES.licenceNoticeDays,
    );
    return and(
      eq(doctorProfile.standing, 'verified'),
      lte(doctorVerification.approvedLicenceEndsOn, until),
    );
  }

  async #counts(tx: PlatformTx): Promise<VerificationCounts> {
    const [people] = await tx
      .select({
        all: count(),
        waiting: sql<number>`count(*) filter (where ${doctorProfile.request} = 'in_review')::int`,
        licences: sql<number>`count(*) filter (where ${this.#ending()})::int`,
      })
      .from(doctorVerification)
      .innerJoin(doctorProfile, eq(doctorProfile.userId, doctorVerification.userId));
    const [sites] = await tx
      .select({
        all: count(),
        waiting: sql<number>`count(*) filter (where ${branchPlaceCheck.state} = 'waiting')::int`,
      })
      .from(branchPlaceCheck);
    return {
      waiting: people?.waiting ?? 0,
      places: sites?.waiting ?? 0,
      licences: people?.licences ?? 0,
      all: (people?.all ?? 0) + (sites?.all ?? 0),
    };
  }
}

type DoctorRow = Awaited<ReturnType<typeof doctors>>[number];

function doctors(tx: PlatformTx, where: SQL | undefined, limit: number, since?: SQL) {
  return tx
    .select({
      verification: doctorVerification,
      profile: doctorProfile,
      clinic: tenant.name,
      city: city.name,
    })
    .from(doctorVerification)
    .innerJoin(doctorProfile, eq(doctorProfile.userId, doctorVerification.userId))
    .leftJoin(tenant, eq(tenant.id, doctorVerification.sentClinicId))
    .leftJoin(city, eq(city.id, doctorVerification.sentCityId))
    .where(where)
    .orderBy(asc(since ?? doctorVerification.sentAt), asc(doctorVerification.userId))
    .limit(limit);
}

function doctorItem({ verification, profile, clinic, city: town }: DoctorRow): Found {
  const { standing, request } = profile;
  return {
    at: verification.sentAt,
    item: {
      id: verification.userId,
      kind: kindOf(profile, verification),
      name: verification.sentName,
      clinic,
      city: town,
      since: verification.sentAt.toISOString(),
      // A change waiting beside an approval reads as the wait it is, not as `verified`.
      state: standing === 'verified' && request ? request : stateOf(profile),
    },
  };
}

function licenceItem(row: DoctorRow): Found {
  const at = new Date(`${row.verification.approvedLicenceEndsOn ?? ''}T00:00:00.000Z`);
  const { item } = doctorItem(row);
  const name = row.profile.approvedName ?? item.name;
  return { at, item: { ...item, kind: 'licence', name, since: at.toISOString() } };
}

async function places(
  tx: PlatformTx,
  list: 'places' | 'all',
  from: Cursor | null,
): Promise<Found[]> {
  const rows = await tx
    .select({ check: branchPlaceCheck, clinic: tenant.name, city: city.name })
    .from(branchPlaceCheck)
    .leftJoin(tenant, eq(tenant.id, branchPlaceCheck.tenantId))
    .leftJoin(city, eq(city.id, branchPlaceCheck.cityId))
    .where(
      and(
        list === 'places' ? eq(branchPlaceCheck.state, 'waiting') : undefined,
        from
          ? or(
              gt(branchPlaceCheck.changedAt, from.since),
              and(
                eq(branchPlaceCheck.changedAt, from.since),
                gt(branchPlaceCheck.branchId, from.id),
              ),
            )
          : undefined,
      ),
    )
    .orderBy(asc(branchPlaceCheck.changedAt), asc(branchPlaceCheck.branchId))
    .limit(PAGE + 1);
  return rows.map(({ check, clinic, city: town }) => ({
    at: check.changedAt,
    item: {
      id: check.branchId,
      kind: 'place',
      name: check.branchName,
      clinic,
      city: town,
      since: check.changedAt.toISOString(),
      state: check.state,
    },
  }));
}
