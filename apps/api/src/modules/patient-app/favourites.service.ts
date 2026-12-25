// The doctors an account keeps (spec A-11b criterion 60, PAT-19; slice A-11b-04): the member, not the
// address, so a clinic that changes its address keeps its patients' doctors. One no longer listed
// stays with the name it had, until the account drops it. No clinic learns who keeps its doctors.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { type Favourite, type FavouriteList, PUBLIC_SEARCH_RULES } from '@shifa/contracts';
import {
  doctorListing,
  doctorsByMembers,
  lookupPublicClinic,
  type PatientDb,
  patientFavourite,
  publicAddress,
  type ShifaDb,
} from '@shifa/db';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { type PatientPrincipal, publicScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { ApiError } from '../../platform/errors.ts';
import { PATIENT_DB } from '../patient-account/index.ts';
import { DoctorIndex, doctorOf, doctorSlug, PublishedCopies } from '../public-page/index.ts';
import { shownDoctor } from './doctor-search.service.ts';

type Kept = typeof patientFavourite.$inferSelect;
const keyOf = (r: { clinicId: string; memberId: string }) => `${r.clinicId}/${r.memberId}`;

@Injectable()
export class Favourites {
  constructor(
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
    @Inject(PATIENT_DB) private readonly patientDb: PatientDb,
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(PublishedCopies) private readonly copies: PublishedCopies,
    @Inject(DoctorIndex) private readonly doctors: DoctorIndex,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(patient: PatientPrincipal): Promise<FavouriteList> {
    const kept = await this.patientDb.withAccount(patient.accountId, (tx) =>
      tx
        .select()
        .from(patientFavourite)
        .where(eq(patientFavourite.accountId, patient.accountId))
        .orderBy(desc(patientFavourite.createdAt), desc(patientFavourite.id)),
    );
    const now = this.clock.now();
    const listed = new Map(
      (await doctorsByMembers(this.db, kept)).map((r) => [keyOf(r), shownDoctor(r.content, now)]),
    );
    const gone = await this.#goneOf(kept.filter((k) => !listed.get(keyOf(k))));
    return {
      items: kept.flatMap((k): Favourite[] => {
        const doctor = listed.get(keyOf(k)) ?? null;
        const at = doctor ?? gone.get(keyOf(k));
        if (!at) return [];
        return [
          {
            address: at.address,
            slug: at.slug,
            doctorName: doctor?.name ?? k.doctorName,
            clinicName: doctor?.clinicName ?? k.clinicName,
            doctor,
          },
        ];
      }),
    };
  }

  /** One already kept answers the same; 404 for a doctor no page lists, 409 past the limit. */
  async add(patient: PatientPrincipal, address: string, slug: string): Promise<FavouriteList> {
    const { accountId } = patient;
    const found = await this.copies.find(address);
    if (!found) throw new NotFoundException();
    const doctor = doctorOf(found, slug);
    if (doctor.halted) throw new NotFoundException();
    const clinicId = found.scope.tenantId;
    await this.patientDb.withAccount(accountId, async (tx) => {
      // Two at once are counted one after the other.
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${`favourite:${accountId}`}, 0))`,
      );
      const kept = await tx
        .select({ clinicId: patientFavourite.clinicId, memberId: patientFavourite.memberId })
        .from(patientFavourite)
        .where(eq(patientFavourite.accountId, accountId));
      if (kept.some((k) => keyOf(k) === keyOf({ clinicId, memberId: doctor.memberId }))) return;
      if (kept.length >= PUBLIC_SEARCH_RULES.favouritesMax) {
        throw new ApiError(409, 'favourite_limit');
      }
      await tx.insert(patientFavourite).values({
        accountId,
        clinicId,
        memberId: doctor.memberId,
        doctorName: doctor.name,
        clinicName: found.copy.name,
      });
    });
    const [row] = await doctorsByMembers(this.db, [{ clinicId, memberId: doctor.memberId }]);
    // Published a moment ago: the search does not hold it yet.
    if (!row) await this.doctors.refresh(clinicId);
    return this.list(patient);
  }

  async remove(patient: PatientPrincipal, address: string, slug: string): Promise<FavouriteList> {
    const { accountId } = patient;
    const clinic = await lookupPublicClinic(this.db, address.toLowerCase());
    const number = /^dr-(\d{1,9})$/.exec(slug)?.[1];
    if (clinic && number !== undefined) {
      const { clinicId } = clinic;
      const [member] = await this.tenants.read(
        publicScope({ tenantId: clinicId, readOnly: true }),
        (tx) =>
          tx
            .select({ id: doctorListing.memberId })
            .from(doctorListing)
            .where(eq(doctorListing.number, Number(number))),
      );
      if (member) {
        await this.patientDb.withAccount(accountId, (tx) =>
          tx
            .delete(patientFavourite)
            .where(
              and(
                eq(patientFavourite.accountId, accountId),
                eq(patientFavourite.clinicId, clinicId),
                eq(patientFavourite.memberId, member.id),
              ),
            ),
        );
      }
    }
    return this.list(patient);
  }

  /** The address and the slug of doctors no page lists any more. */
  async #goneOf(kept: Kept[]): Promise<Map<string, { address: string; slug: string }>> {
    const at = new Map<string, { address: string; slug: string }>();
    for (const clinicId of new Set(kept.map((k) => k.clinicId))) {
      const members = kept.filter((k) => k.clinicId === clinicId).map((k) => k.memberId);
      const rows = await this.tenants.read(
        publicScope({ tenantId: clinicId, readOnly: true }),
        (tx) =>
          tx
            .select({
              memberId: doctorListing.memberId,
              number: doctorListing.number,
              address: publicAddress.address,
            })
            .from(doctorListing)
            .innerJoin(
              publicAddress,
              and(
                eq(publicAddress.clinicId, doctorListing.tenantId),
                isNull(publicAddress.redirectsUntil),
              ),
            )
            .where(inArray(doctorListing.memberId, members)),
      );
      for (const r of rows) {
        at.set(keyOf({ clinicId, memberId: r.memberId }), {
          address: r.address,
          slug: doctorSlug(r.number),
        });
      }
    }
    return at;
  }
}
