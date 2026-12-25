// «ظهوري للمرضى» of a doctor (spec A-11a criteria 8, 9, 46, 47; the screen contract's rows of
// `A11Profile`; slice A-11a-02): one photo and one text for every clinic, and an agreement clinic by
// clinic. Another clinic of the doctor's is opened only when it is among their active memberships
// (identity's DoctorClinics), and there only their own row is written. A photo is made again as a
// small square JPEG, so nothing of the place or the camera is kept. Audit rows hold flags alone.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AgreeToShowRequest,
  type DoctorPublicProfile,
  type ProfileClinic,
  PUBLIC_RULES,
  publicPageUrl,
  type SaveProfileTextRequest,
} from '@shifa/contracts';
import { type AuditEventName, auditEvent, doctorPhoto, doctorProfile, type Tx } from '@shifa/db';
import { and, eq, ne, sql } from 'drizzle-orm';
import sharp from 'sharp';
import { publicScope, type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { onlineUpcoming } from '../appointments/index.ts';
import { IMAGE_OPTIONS, inspect, sniff, Turns } from '../files/index.ts';
import { type DoctorClinic, DoctorClinics } from '../identity/index.ts';
import { PublishedCopies } from './copies.service.ts';
import { doctorSlug } from './copy.ts';
import { clinicFacts, type ProfileRow } from './facts.ts';
import { listingOf } from './listing.ts';
import { addressesOf } from './owner-page.service.ts';
import { type Command, lockPage, saveListing } from './page-store.ts';
import { BOOKING_WEB_URL } from './site-origin.ts';

/** The side of the square kept, twice what the page shows. */
const PHOTO_PX = 640;
const RESIZES_AT_ONCE = 2;
const RESIZES_WAITING = 4;

@Injectable()
export class MyProfileService {
  readonly #resizes = new Turns(RESIZES_AT_ONCE, RESIZES_WAITING);

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(DoctorClinics) private readonly doctorClinics: DoctorClinics,
    @Inject(PublishedCopies) private readonly copies: PublishedCopies,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(BOOKING_WEB_URL) private readonly site: string,
  ) {}

  async read(scope: RequestScope): Promise<DoctorPublicProfile> {
    const clinics = await this.doctorClinics.of(scope.userId);
    const views: ProfileClinic[] = [];
    for (const clinic of clinics) views.push(...(await this.#clinic(scope.userId, clinic)));
    return this.tenants.run(scope, async (tx) => {
      const row = await rowOf(tx, scope.userId);
      const [photo] = row?.photoId
        ? await tx
            .select({ bytes: doctorPhoto.bytes })
            .from(doctorPhoto)
            .where(eq(doctorPhoto.id, row.photoId))
        : [];
      return {
        text: row?.bio ?? null,
        photo: photo ? `data:image/jpeg;base64,${photo.bytes.toString('base64')}` : null,
        clinics: views,
        version: row?.version ?? 0,
      };
    });
  }

  /** Where the doctor appears in one of their clinics, and what is missing (criterion 46). */
  async #clinic(
    userId: string,
    { clinicId, name, memberId }: DoctorClinic,
  ): Promise<ProfileClinic[]> {
    const scope = publicScope({ tenantId: clinicId, userId });
    const entitled = await this.copies.entitled(scope);
    const { facts, address, onlineBookings } = await this.tenants.run(scope, async (tx) => {
      const now = this.clock.now();
      const { current } = await addressesOf(tx, clinicId, now);
      return {
        facts: await clinicFacts(tx, now, entitled),
        address: current,
        onlineBookings: await onlineUpcoming(tx, now, { memberId }),
      };
    });
    const me = facts.doctors.find((d) => d.userId === userId);
    if (!me) return [];
    const listing = listingOf(facts, me);
    return [
      {
        clinicId,
        name,
        agreed: me.row?.agreed ?? false,
        listing,
        hiddenByClinic: { photo: me.row?.hidePhoto ?? false, text: me.row?.hideText ?? false },
        page:
          listing.listed && me.row && address !== null
            ? publicPageUrl(this.site, address, doctorSlug(me.row.number))
            : null,
        onlineBookings,
      },
    ];
  }

  /** «أظهرني للمرضى» in one clinic (criterion 47). */
  async agree(
    own: RequestScope,
    clinicId: string,
    { agreed, ...command }: AgreeToShowRequest,
    requestId: string,
  ): Promise<DoctorPublicProfile> {
    const clinics = await this.doctorClinics.of(own.userId);
    const clinic = clinics.find((c) => c.clinicId === clinicId);
    if (!clinic) throw new NotFoundException();
    const scope = publicScope({ tenantId: clinicId, userId: own.userId });
    await this.#change(scope, command, requestId, 'public_page.doctor_agreed', async (tx, now) => {
      await lockPage(tx, clinicId);
      const set = agreed ? { agreed, agreedAt: now } : { agreed };
      await saveListing(tx, scope, clinic.memberId, set, now);
      return { set: {}, data: { agreed } };
    });
    await this.copies.refresh(clinicId);
    return this.read(own);
  }

  /** One text for every clinic; null removes it. */
  async text(
    scope: RequestScope,
    { text, ...command }: SaveProfileTextRequest,
    requestId: string,
  ): Promise<DoctorPublicProfile> {
    const bio = text?.trim() ?? null;
    await this.#change(scope, command, requestId, 'public_page.profile_changed', () =>
      Promise.resolve({ set: { bio }, data: { part: 'text', removed: bio === null } }),
    );
    return this.#everywhere(scope);
  }

  async photo(
    scope: RequestScope,
    command: Command,
    bytes: Buffer,
    requestId: string,
  ): Promise<DoctorPublicProfile> {
    if (bytes.length > PUBLIC_RULES.photoMaxBytes) {
      const error = new ApiError(400, 'file_too_large');
      error.figures = { maxBytes: PUBLIC_RULES.photoMaxBytes };
      throw error;
    }
    const image = await this.#resizes.take(scope.userId, () => squareOf(bytes));
    if (!image) throw new ApiError(400, 'unsupported_type');
    await this.#change(scope, command, requestId, 'public_page.profile_changed', async (tx) => {
      const [row] = await tx
        .insert(doctorPhoto)
        .values({ userId: scope.userId, bytes: image })
        .returning({ id: doctorPhoto.id });
      return { set: { photoId: row?.id ?? null }, data: { part: 'photo', removed: false } };
    });
    return this.#everywhere(scope);
  }

  async removePhoto(
    scope: RequestScope,
    command: Command,
    requestId: string,
  ): Promise<DoctorPublicProfile> {
    await this.#change(scope, command, requestId, 'public_page.profile_changed', () =>
      Promise.resolve({ set: { photoId: null }, data: { part: 'photo', removed: true } }),
    );
    return this.#everywhere(scope);
  }

  /** The page of every clinic says it at once. */
  async #everywhere(scope: RequestScope): Promise<DoctorPublicProfile> {
    const clinics = await this.doctorClinics.of(scope.userId);
    await Promise.all(clinics.map((c) => this.copies.refresh(c.clinicId)));
    return this.read(scope);
  }

  /** One change of the doctor's own row, under its version, with its audit row in the clinic. */
  #change(
    scope: RequestScope,
    { commandId, expectVersion }: Command,
    requestId: string,
    event: AuditEventName,
    work: (
      tx: Tx,
      now: Date,
    ) => Promise<{
      set: Partial<Pick<ProfileRow, 'bio' | 'photoId'>>;
      data: Record<string, string | boolean>;
    }>,
  ): Promise<void> {
    const { userId, tenantId } = scope;
    return this.tenants.run(scope, async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext('doctor_profile'), hashtext(${userId}))`,
      );
      const row = await rowOf(tx, userId);
      if (row?.lastCommandId === commandId) return;
      if ((row?.version ?? 0) !== expectVersion) throw new ApiError(409, 'stale');
      const now = this.clock.now();
      const { set, data } = await work(tx, now);
      const next = { ...set, version: expectVersion + 1, lastCommandId: commandId, updatedAt: now };
      if (row) await tx.update(doctorProfile).set(next).where(eq(doctorProfile.userId, userId));
      else await tx.insert(doctorProfile).values({ userId, ...next });
      if (set.photoId !== undefined) {
        await tx
          .delete(doctorPhoto)
          .where(
            and(
              eq(doctorPhoto.userId, userId),
              set.photoId === null ? undefined : ne(doctorPhoto.id, set.photoId),
            ),
          );
      }
      await tx.insert(auditEvent).values({
        tenantId,
        actorId: userId,
        targetId: userId,
        event,
        requestId,
        data: { version: expectVersion + 1, ...data },
      });
    });
  }
}

async function rowOf(tx: Tx, userId: string): Promise<ProfileRow | null> {
  const [row] = await tx.select().from(doctorProfile).where(eq(doctorProfile.userId, userId));
  return row ?? null;
}

/** The picture as a square JPEG without its metadata, or null when it is no picture. */
async function squareOf(bytes: Buffer): Promise<Buffer | null> {
  if (sniff(bytes) === 'application/pdf' || !(await inspect(bytes))) return null;
  try {
    return await sharp(bytes, IMAGE_OPTIONS)
      .autoOrient()
      .resize({ width: PHOTO_PX, height: PHOTO_PX, fit: 'cover' })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 82 })
      .toBuffer();
  } catch {
    return null;
  }
}
