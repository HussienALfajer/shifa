// The listed doctors of every clinic, for the search and the kept ones (spec A-11b criteria 13, 58, 60;
// slice A-11b-04): one row for each in `published_doctor`, from the clinic's published copy and its
// free times. Written after a change of the clinic's page, and again within five minutes, as the
// nearest free time moves by itself. A stopped page and a halted doctor have no row.
import {
  type BeforeApplicationShutdown,
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { type FoundDoctor, normaliseName } from '@shifa/contracts';
import { branch, clinicsToIndex, publishedDoctor, type ShifaDb } from '@shifa/db';
import { and, inArray, lte, notInArray, sql } from 'drizzle-orm';
import { publicScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { describeError } from '../../platform/errors.ts';
import { PublishedCopies } from './copies.service.ts';
import type { CopyDoctor } from './copy.ts';
import { PublicTimes } from './times.service.ts';
import { foundDoctorView, nearestIn, type Site } from './views.ts';

/** Turns on the timer; without it only `run()` and a clinic's own change write (tests). */
export const KEEP_DOCTOR_INDEX = Symbol('KEEP_DOCTOR_INDEX');

const EVERY_MS = 30_000;
/** With the timer's pause and a run's own length, five minutes at most. */
const STALE_MS = 4 * 60_000;
const AT_ONCE = 4;

type Row = typeof publishedDoctor.$inferInsert;

@Injectable()
export class DoctorIndex implements OnApplicationBootstrap, BeforeApplicationShutdown {
  readonly #log = new Logger('PublicPage');
  /** When each clinic was last written: one without a listed doctor leaves no row to tell it. */
  readonly #written = new Map<string, number>();
  #timer: NodeJS.Timeout | undefined;
  #running: Promise<void> | null = null;

  constructor(
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PublishedCopies) private readonly copies: PublishedCopies,
    @Inject(PublicTimes) private readonly times: PublicTimes,
    @Inject(KEEP_DOCTOR_INDEX) private readonly isOn: boolean,
  ) {
    copies.afterRefresh((clinicId) => this.refresh(clinicId));
  }

  onApplicationBootstrap(): void {
    if (!this.isOn) return;
    this.#timer = setInterval(() => {
      this.#running ??= this.run()
        .catch((err: unknown) => {
          this.#log.warn({ err: describeError(err) }, 'doctor index not written');
        })
        .finally(() => {
          this.#running = null;
        });
    }, EVERY_MS);
    this.#timer.unref();
  }

  async beforeApplicationShutdown(): Promise<void> {
    clearInterval(this.#timer);
    await this.#running;
  }

  /** Every clinic whose rows are old. One that fails is looked at again the next time. */
  async run(): Promise<void> {
    const before = this.clock.now().getTime() - STALE_MS;
    const stale = await clinicsToIndex(this.db, new Date(before));
    const due = stale.filter((id) => (this.#written.get(id) ?? Number.NEGATIVE_INFINITY) <= before);
    const next = async (): Promise<void> => {
      for (let id = due.shift(); id !== undefined; id = due.shift()) {
        try {
          await this.refresh(id);
        } catch (err) {
          this.#log.warn({ err: describeError(err), tenantId: id }, 'doctor index not written');
        }
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, next));
  }

  /** Writes the clinic's rows as its page and its times are now. */
  async refresh(clinicId: string): Promise<void> {
    const at = this.clock.now();
    const found = await this.copies.ofClinic(clinicId);
    const site: Site | null =
      found && found.copy.state === 'published'
        ? {
            address: found.address,
            copy: found.copy,
            builtAt: found.builtAt,
            times: await this.times.ofClinic(found.scope, found.copy, found.builtAt),
          }
        : null;
    const listed = site?.copy.doctors.filter((d) => !d.halted) ?? [];
    const places = await this.#places(
      clinicId,
      listed.flatMap((d) => d.branches.map((b) => b.id)),
    );
    const rows = site ? listed.map((d) => rowOf(clinicId, site, d, places, at)) : [];
    await this.tenants.run(publicScope({ tenantId: clinicId }), async (tx) => {
      const older = lte(publishedDoctor.refreshedAt, at);
      const members = rows.map((r) => r.memberId);
      // The policy lets every row be read; a clinic drops its own alone.
      const own = sql`${publishedDoctor.clinicId} = ${clinicId}::uuid`;
      await tx
        .delete(publishedDoctor)
        .where(
          and(
            own,
            older,
            members.length ? notInArray(publishedDoctor.memberId, members) : undefined,
          ),
        );
      if (rows.length === 0) return;
      await tx
        .insert(publishedDoctor)
        // One order for every writer, so two never wait for each other.
        .values(rows.sort((a, b) => (a.memberId < b.memberId ? -1 : 1)))
        .onConflictDoUpdate({
          target: [publishedDoctor.clinicId, publishedDoctor.memberId],
          set: {
            nameKey: sql`excluded.name_key`,
            clinicKey: sql`excluded.clinic_key`,
            specialty: sql`excluded.specialty`,
            cityIds: sql`excluded.city_ids`,
            areaIds: sql`excluded.area_ids`,
            nearestAt: sql`excluded.nearest_at`,
            content: sql`excluded.content`,
            refreshedAt: sql`excluded.refreshed_at`,
          },
          setWhere: sql`${publishedDoctor.refreshedAt} <= excluded.refreshed_at`,
        });
    });
    this.#written.set(clinicId, at.getTime());
  }

  async #places(clinicId: string, branchIds: string[]): Promise<Places> {
    if (branchIds.length === 0) return new Map();
    const rows = await this.tenants.read(
      publicScope({ tenantId: clinicId, readOnly: true }),
      (tx) =>
        tx
          .select({ id: branch.id, cityId: branch.cityId, areaId: branch.areaId })
          .from(branch)
          .where(inArray(branch.id, branchIds)),
    );
    return new Map(rows.map((r) => [r.id, r]));
  }
}

type Places = ReadonlyMap<string, { cityId: string | null; areaId: string | null }>;

function rowOf(clinicId: string, site: Site, d: CopyDoctor, places: Places, at: Date): Row {
  const nearest = nearestIn(site, d);
  const idsOf = (key: 'cityId' | 'areaId') => [
    ...new Set(d.branches.flatMap((b) => places.get(b.id)?.[key] ?? [])),
  ];
  const content: FoundDoctor = foundDoctorView(site, d);
  return {
    clinicId,
    memberId: d.memberId,
    nameKey: normaliseName(d.name),
    clinicKey: normaliseName(site.copy.name),
    specialty: d.specialty,
    cityIds: idsOf('cityId'),
    areaIds: idsOf('areaId'),
    nearestAt: nearest < Number.MAX_SAFE_INTEGER ? new Date(nearest) : null,
    content,
    refreshedAt: at,
  };
}
