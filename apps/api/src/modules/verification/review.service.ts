// One doctor as the super admin reads them (spec A-11a criteria 3 to 5, 48, 63; the screen contract's
// `A11VerifyOne`): what was sent beside what is approved, the papers, where they work, who else has
// it open and who else gave the same licence. A paper is looked at as an image made here, one page
// at a time, and each opening is audited before its bytes are read.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { VerificationReview } from '@shifa/contracts';
import {
  doctorVerification,
  type PlatformDb,
  type PlatformTx,
  tenant,
  verificationPaper,
} from '@shifa/db';
import { ObjectMissingError } from '@shifa/storage';
import { and, asc, eq, isNull, ne, or } from 'drizzle-orm';
import { type Principal, publicScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { onlineUpcoming } from '../appointments/index.ts';
import { Turns } from '../files/index.ts';
import { type DoctorClinic, DoctorClinics, SupportDirectory } from '../identity/index.ts';
import { paperPage } from './paper-image.ts';
import { PaperStorage } from './paper-storage.ts';
import {
  type Held,
  heldOf,
  type PaperRow,
  type ProfileRow,
  type VerificationRow,
} from './paper-store.ts';
import { kindOf } from './platform-queue.service.ts';
import { approvedDetails, sentDetails, stateOf } from './state.ts';
import { VERIFICATION_PLATFORM_DB } from './tokens.ts';

/** After this long an open review counts as left. */
const OPEN_MS = 30 * 60_000;
const RENDERS_AT_ONCE = 2;
const RENDERS_WAITING = 8;

export interface Reviewed extends Held {
  verification: VerificationRow;
  profile: ProfileRow;
}

/** Where the doctor works, and how many patients booked with them online there: a count alone. */
export interface Practice {
  clinics: DoctorClinic[];
  onlineBookings: number;
}

/** The doctor's rows in a verification action; 404 when nothing was ever sent. */
export async function reviewedOf(tx: PlatformTx, userId: string): Promise<Reviewed> {
  // The same reads as the doctor's own: the platform's policies decide what they show.
  const { verification, profile, papers } = await heldOf(tx, userId);
  if (!verification || !profile) throw new NotFoundException();
  return { verification, profile, papers };
}

const iso = (at: Date | null) => at?.toISOString() ?? null;

@Injectable()
export class ReviewService {
  readonly #renders = new Turns(RENDERS_AT_ONCE, RENDERS_WAITING);

  constructor(
    @Inject(VERIFICATION_PLATFORM_DB) private readonly platformDb: PlatformDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(DoctorClinics) private readonly doctorClinics: DoctorClinics,
    @Inject(SupportDirectory) private readonly directory: SupportDirectory,
    @Inject(PaperStorage) private readonly storage: PaperStorage,
    @Inject(TenantDb) private readonly tenants: TenantDb,
  ) {}

  /** The clinics a view names, read before the platform's transaction (another pool). */
  async clinicsOf(userId: string): Promise<Practice> {
    const clinics = await this.doctorClinics.of(userId);
    let onlineBookings = 0;
    for (const { clinicId: tenantId, memberId } of clinics) {
      onlineBookings += await this.tenants.read(publicScope({ tenantId, readOnly: true }), (tx) =>
        onlineUpcoming(tx, this.clock.now(), { memberId }),
      );
    }
    return { clinics, onlineBookings };
  }

  async nameOf({ userId }: Principal): Promise<string | null> {
    return this.directory.nameOf(userId);
  }

  async read(principal: Principal, id: string, requestId: string): Promise<VerificationReview> {
    const [clinics, name] = await Promise.all([this.clinicsOf(id), this.nameOf(principal)]);
    const { userId } = principal;
    return this.platformDb.withPlatformAdmin(
      { actorId: userId, event: 'verification.viewed', requestId, targetId: id },
      async (tx) => {
        const held = await reviewedOf(tx, id);
        const now = this.clock.now();
        const { openedBy, openedByName, openedAt } = held.verification;
        const other =
          openedBy !== null &&
          openedBy !== userId &&
          openedAt !== null &&
          now.getTime() - openedAt.getTime() < OPEN_MS
            ? { name: openedByName ?? '', since: openedAt.toISOString() }
            : null;
        if (!other) {
          await tx
            .update(doctorVerification)
            .set({ openedBy: userId, openedByName: name, openedAt: now })
            .where(eq(doctorVerification.userId, id));
        }
        return { ...(await this.view(tx, held, clinics)), openedBy: other };
      },
    );
  }

  async view(
    tx: PlatformTx,
    { verification, profile, papers }: Reviewed,
    { clinics, onlineBookings }: Practice,
  ): Promise<VerificationReview> {
    const state = stateOf(profile);
    const same = await tx
      .select({
        id: doctorVerification.userId,
        name: doctorVerification.sentName,
        clinic: tenant.name,
        since: doctorVerification.sentAt,
      })
      .from(doctorVerification)
      .leftJoin(tenant, eq(tenant.id, doctorVerification.sentClinicId))
      .where(
        and(
          or(
            eq(doctorVerification.licenceKey, verification.licenceKey),
            eq(doctorVerification.approvedLicenceKey, verification.licenceKey),
          ),
          ne(doctorVerification.userId, verification.userId),
        ),
      )
      .orderBy(asc(doctorVerification.sentAt))
      .limit(10);
    const { decidedAt } = verification;
    return {
      id: verification.userId,
      state,
      kind: kindOf(profile, verification),
      sent: state === 'stopped' ? null : sentDetails(verification),
      sentAt: state === 'stopped' ? null : verification.sentAt.toISOString(),
      approved: approvedDetails(verification, profile),
      verifiedAt: iso(profile.verifiedAt),
      decided: decidedAt && {
        at: decidedAt.toISOString(),
        byName: verification.decidedByName,
      },
      reason: state === 'stopped' ? verification.stopReason : null,
      papers: papers.filter(isReviewed).map(paperView),
      clinics: clinics.map((c) => ({ id: c.clinicId, name: c.name })),
      openedBy: null,
      sameLicence: same.map(({ since, ...row }) => ({ ...row, since: since.toISOString() })),
      onlineBookings,
      version: verification.version,
    };
  }

  /** One page of a paper as a JPEG; 404 once its bytes are deleted. */
  async paper(
    principal: Principal,
    { id, paperId }: { id: string; paperId: string },
    page: number,
    requestId: string,
  ): Promise<Buffer> {
    const row = await this.platformDb.withPlatformAdmin(
      {
        actorId: principal.userId,
        event: 'verification.paper_opened',
        requestId,
        targetId: id,
        data: { paper: paperId, page: String(page) },
      },
      async (tx) => {
        const [found] = await tx
          .select()
          .from(verificationPaper)
          .where(
            and(
              eq(verificationPaper.id, paperId),
              eq(verificationPaper.userId, id),
              isNull(verificationPaper.deletedAt),
            ),
          );
        if (!found || !isReviewed(found) || page > (found.pages ?? 0))
          throw new NotFoundException();
        return found;
      },
    );
    return this.#renders.take(principal.userId, async () => {
      const parts = await this.storage.parts(row);
      const bytes = await parts.read('original').catch((err: unknown) => {
        if (err instanceof ObjectMissingError) throw new NotFoundException();
        throw err;
      });
      const image = await paperPage(bytes, row.mime, page);
      if (!image) throw new NotFoundException();
      return image;
    });
  }
}

/** The platform sees what was sent, never a paper the doctor has not sent yet. */
const isReviewed = ({ state }: PaperRow) =>
  state === 'in_review' || state === 'accepted' || state === 'returned';

const paperView = (row: PaperRow): VerificationReview['papers'][number] => ({
  id: row.id,
  kind: row.kind,
  state: row.state as VerificationReview['papers'][number]['state'],
  note: row.note,
  uploadedAt: (row.uploadedAt ?? row.createdAt).toISOString(),
  pages: row.pages ?? 1,
  deleteAfter: row.deletedAt ? null : iso(row.deleteAfter),
  deletedAt: iso(row.deletedAt),
});
