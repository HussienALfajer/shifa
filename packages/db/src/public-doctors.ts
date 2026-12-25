// The search over every clinic's listed doctors (spec A-11b criteria 13, 58, 60; slice A-11b-04), before
// or without a clinic: like lookupPublicClinic(), one transaction on shifa_app's pool with every
// `app.*` setting cleared. `published_doctor`, the clinics' addresses, the cities and the areas are
// public by nature. What a stranger types is compared as plain text, never as a pattern.
import { and, asc, desc, eq, inArray, isNull, type SQL, sql } from 'drizzle-orm';
import { type ShifaDb, withoutContext } from './client.ts';
import { area, city } from './schema/places.ts';
import {
  type MedicalSpecialtyName,
  publicAddress,
  publishedClinic,
} from './schema/public-directory.ts';
import { publishedDoctor } from './schema/public-search.ts';

export interface DoctorFilter {
  /** Folded words (normaliseName): all of them in the doctor's name, or all in the clinic's. */
  words: readonly string[];
  cityId?: string | undefined;
  areaId?: string | undefined;
  specialty?: MedicalSpecialtyName | undefined;
}

const hasAll = (key: typeof publishedDoctor.nameKey | typeof publishedDoctor.clinicKey) => {
  return (words: readonly string[]): SQL =>
    sql.join([sql`true`, ...words.map((w) => sql`strpos(${key}, ${w}) > 0`)], sql` and `);
};
const inName = hasAll(publishedDoctor.nameKey);
const inClinic = hasAll(publishedDoctor.clinicKey);

const placed = ({ cityId, areaId, specialty }: DoctorFilter): (SQL | undefined)[] => [
  cityId === undefined ? undefined : sql`${cityId}::uuid = any(${publishedDoctor.cityIds})`,
  areaId === undefined ? undefined : sql`${areaId}::uuid = any(${publishedDoctor.areaIds})`,
  specialty === undefined ? undefined : eq(publishedDoctor.specialty, specialty),
];

export interface FoundDoctorIds {
  total: number;
  /** The doctor's name that fits first, then the nearest free time; `most` of them. */
  ids: string[];
}

export async function findDoctors(
  db: ShifaDb,
  filter: DoctorFilter,
  most: number,
): Promise<FoundDoctorIds> {
  const named = inName(filter.words);
  const rows = await withoutContext(db, (tx) =>
    tx
      .select({ id: publishedDoctor.id, total: sql<number>`(count(*) over ())::int` })
      .from(publishedDoctor)
      .where(and(sql`((${named}) or (${inClinic(filter.words)}))`, ...placed(filter)))
      .orderBy(
        // Without a word every name fits, and an order by a constant is an error.
        ...(filter.words.length > 0 ? [desc(sql`(${named})`)] : []),
        sql`${publishedDoctor.nearestAt} asc nulls last`,
        asc(publishedDoctor.nameKey),
        asc(publishedDoctor.id),
      )
      .limit(most),
  );
  return { total: rows[0]?.total ?? 0, ids: rows.map((r) => r.id) };
}

/** What strangers read of these doctors, in no order; one no longer listed is left out. */
export function doctorsByIds(
  db: ShifaDb,
  ids: readonly string[],
): Promise<{ id: string; content: unknown }[]> {
  if (ids.length === 0) return Promise.resolve([]);
  return withoutContext(db, (tx) =>
    tx
      .select({ id: publishedDoctor.id, content: publishedDoctor.content })
      .from(publishedDoctor)
      .where(inArray(publishedDoctor.id, [...ids])),
  );
}

/** The listed doctors among the members named, whichever clinic each is of. */
export function doctorsByMembers(
  db: ShifaDb,
  members: readonly { clinicId: string; memberId: string }[],
): Promise<{ clinicId: string; memberId: string; content: unknown }[]> {
  if (members.length === 0) return Promise.resolve([]);
  return withoutContext(db, (tx) =>
    tx
      .select({
        clinicId: publishedDoctor.clinicId,
        memberId: publishedDoctor.memberId,
        content: publishedDoctor.content,
      })
      .from(publishedDoctor)
      .where(
        and(
          inArray(publishedDoctor.clinicId, [...new Set(members.map((m) => m.clinicId))]),
          inArray(publishedDoctor.memberId, [...new Set(members.map((m) => m.memberId))]),
        ),
      ),
  );
}

export interface FoundClinicRow {
  address: string;
  name: string;
  /** Null: in several areas, or in none. */
  area: string | null;
}

/** The clinics whose own name fits, with a listed doctor of the filter. */
export function findClinics(
  db: ShifaDb,
  filter: DoctorFilter,
  most: number,
): Promise<FoundClinicRow[]> {
  if (filter.words.length === 0) return Promise.resolve([]);
  const areas = sql`(select array_agg(distinct a) from ${publishedDoctor} d, unnest(d.area_ids) a
    where d.clinic_id = ${publishedDoctor.clinicId})`;
  return withoutContext(db, (tx) =>
    tx
      .select({
        address: publicAddress.address,
        name: sql<string>`min(${publishedDoctor.content}->>'clinicName')`,
        area: sql<string | null>`(select ${area.name} from ${area}
          where cardinality(${areas}) = 1 and ${area.id} = (${areas})[1])`,
      })
      .from(publishedDoctor)
      .innerJoin(
        publicAddress,
        and(
          eq(publicAddress.clinicId, publishedDoctor.clinicId),
          isNull(publicAddress.redirectsUntil),
        ),
      )
      .where(and(inClinic(filter.words), ...placed(filter)))
      .groupBy(publishedDoctor.clinicId, publicAddress.address)
      .orderBy(sql`min(${publishedDoctor.clinicKey})`, asc(publicAddress.address))
      .limit(most),
  );
}

export interface DoctorPlaces {
  cities: { id: string; name: string }[];
  areas: { id: string; cityId: string; name: string }[];
  specialties: MedicalSpecialtyName[];
}

/** The cities, areas and specialties with a listed doctor, in no order. */
export function doctorPlaces(db: ShifaDb): Promise<DoctorPlaces> {
  const having = (ids: SQL, of: SQL) =>
    sql`exists (select 1 from ${publishedDoctor} where ${of} = any(${ids}))`;
  return withoutContext(db, async (tx) => ({
    cities: await tx
      .select({ id: city.id, name: city.name })
      .from(city)
      .where(having(sql`${publishedDoctor.cityIds}`, sql`${city.id}`)),
    areas: await tx
      .select({ id: area.id, cityId: area.cityId, name: area.name })
      .from(area)
      .where(having(sql`${publishedDoctor.areaIds}`, sql`${area.id}`)),
    specialties: (
      await tx.selectDistinct({ name: publishedDoctor.specialty }).from(publishedDoctor)
    ).map((r) => r.name),
  }));
}

/**
 * The clinics that had a page whose rows are older than `before` or not there; ids only, oldest first.
 * One without rows is among them whatever its copy says: a clinic the platform lets go on is in the
 * search again before anybody opened its page.
 */
export async function clinicsToIndex(db: ShifaDb, before: Date): Promise<string[]> {
  const oldest = sql`(select min(${publishedDoctor.refreshedAt}) from ${publishedDoctor}
    where ${publishedDoctor.clinicId} = ${publishedClinic.clinicId})`;
  const rows = await withoutContext(db, (tx) =>
    tx
      .select({ id: publishedClinic.clinicId })
      .from(publishedClinic)
      .where(sql`coalesce(${oldest} <= ${before.toISOString()}::timestamptz, true)`)
      .orderBy(sql`${oldest} asc nulls first`),
  );
  return rows.map((r) => r.id);
}
