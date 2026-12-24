// «توثيق حسابي» (spec A-11a criteria 1 to 5; the screen contract's rows of `A11Verify`): the
// signed-in doctor's own request. It belongs to the person, not to a clinic: the clinic they are
// in is kept only as where it was sent from. Everything the form shows is sent each time; what was
// approved stays in force until the platform decides. Audit rows name the paper kinds and nothing
// of what was typed.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  PaperKind,
  placeKey,
  type SubmitVerificationRequest,
  type ValidationIssue,
  type VerificationState,
} from '@shifa/contracts';
import {
  auditEvent,
  branch,
  doctorProfile,
  doctorVerification,
  type Tx,
  verificationPaper,
} from '@shifa/db';
import { asc, eq, isNull } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { DEFAULT_TIME_ZONE, todayIn } from '../scheduling/index.ts';
import { type Held, heldOf, lockVerification, ofKind, replacePapers } from './paper-store.ts';
import { approvedDetails, isKept, verificationView } from './state.ts';

/** The licence's letters and digits: the same number written another way is the same licence. */
export function licenceKey(licence: string): string {
  const key = placeKey(licence.normalize('NFKC'))
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
  return (key || licence.trim()).slice(0, 40);
}

const issue = (path: string, reason: ValidationIssue['reason']): ValidationIssue => ({
  path,
  code: 'custom',
  ...(reason ? { reason } : {}),
});

@Injectable()
export class MyVerificationService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  read(scope: RequestScope): Promise<VerificationState> {
    return this.tenants.run(scope, async (tx) => this.view(await heldOf(tx, scope.userId)));
  }

  view(held: Held): VerificationState {
    return verificationView(held, todayIn(DEFAULT_TIME_ZONE, this.clock));
  }

  submit(
    scope: RequestScope,
    request: SubmitVerificationRequest,
    requestId: string,
  ): Promise<VerificationState> {
    const { userId } = scope;
    return this.tenants.run(scope, async (tx) => {
      await lockVerification(tx, userId);
      const held = await heldOf(tx, userId);
      const { verification, profile, papers } = held;
      if (verification?.lastCommandId === request.commandId) return this.view(held);
      assertOpen(held);
      if ((verification?.version ?? 0) !== request.expectVersion) {
        throw new ApiError(409, 'stale');
      }
      this.#check(held, request);

      const now = this.clock.now();
      const fresh = papers.filter((p) => p.state === 'ready' && isKept(p));
      for (const paper of fresh) {
        const old = ofKind(papers, paper.kind, 'in_review', 'returned');
        await replacePapers(tx, old, now);
        await tx
          .update(verificationPaper)
          .set({ state: 'in_review', sentAt: now, deleteAfter: null })
          .where(eq(verificationPaper.id, paper.id));
      }
      // Sent again with the request: a deletion a return had set no longer runs.
      const sentKinds = new Set(fresh.map((p) => p.kind));
      for (const paper of papers) {
        if (paper.state !== 'in_review' || sentKinds.has(paper.kind) || !isKept(paper)) continue;
        await tx
          .update(verificationPaper)
          .set({ deleteAfter: null })
          .where(eq(verificationPaper.id, paper.id));
      }

      const name = request.name.trim();
      const licence = request.licenceNumber.trim();
      const sent = {
        sentName: name,
        nameKey: placeKey(name).slice(0, 240),
        sentSpecialty: request.specialty,
        sentLicence: licence,
        licenceKey: licenceKey(licence),
        sentLicenceEndsOn: request.licenceEndsOn,
        sentAt: now,
        sentClinicId: scope.tenantId,
        sentCityId: await cityOf(tx, scope),
        version: request.expectVersion + 1,
        lastCommandId: request.commandId,
        updatedAt: now,
      };
      if (verification) {
        await tx.update(doctorVerification).set(sent).where(eq(doctorVerification.userId, userId));
      } else {
        await tx.insert(doctorVerification).values({ userId, ...sent });
      }
      if (profile) {
        await tx
          .update(doctorProfile)
          .set({ request: 'in_review', updatedAt: now })
          .where(eq(doctorProfile.userId, userId));
      } else {
        await tx.insert(doctorProfile).values({ userId, request: 'in_review' });
      }
      await tx.insert(auditEvent).values({
        tenantId: scope.tenantId,
        actorId: userId,
        targetId: userId,
        event: 'verification.sent',
        requestId,
        data: { version: sent.version, papers: [...sentKinds] },
      });
      return this.view(await heldOf(tx, userId));
    });
  }

  /** What the form lacks, all at once: 400 `validation_failed`. */
  #check(held: Held, request: SubmitVerificationRequest): void {
    const issues: ValidationIssue[] = [];
    if (
      request.licenceEndsOn !== null &&
      request.licenceEndsOn < todayIn(DEFAULT_TIME_ZONE, this.clock)
    ) {
      issues.push(issue('body.licenceEndsOn', 'ended'));
    }
    for (const kind of PaperKind.options) {
      if (!hasPaper(held, kind)) issues.push(issue(`body.papers.${kind}`, 'paper_missing'));
    }
    const { verification, profile, papers } = held;
    const approved =
      profile?.standing === 'verified' ? approvedDetails(verification, profile) : null;
    if (issues.length === 0 && approved && !papers.some((p) => p.state === 'ready')) {
      const same =
        approved.name === request.name.trim() &&
        approved.specialty === request.specialty &&
        approved.licenceNumber === request.licenceNumber.trim() &&
        approved.licenceEndsOn === request.licenceEndsOn;
      if (same) issues.push(issue('body', 'nothing_changed'));
    }
    if (issues.length > 0) throw new RequestValidationError(issues);
  }
}

/** A paper of the kind to look at: a new one, one still in review, or one accepted before. */
function hasPaper({ papers }: Held, kind: PaperKind): boolean {
  if (ofKind(papers, kind, 'ready', 'in_review').some(isKept)) return true;
  if (ofKind(papers, kind, 'returned').length > 0) return false;
  return ofKind(papers, kind, 'accepted').length > 0;
}

/** 409: the platform stopped this account, or the request is being looked at. */
export function assertOpen({ profile }: Held): void {
  if (profile?.standing === 'stopped') throw new ApiError(409, 'stopped');
  if (profile?.request === 'in_review') throw new ApiError(409, 'in_review');
}

/** The city the queue names: the active branch's, else the clinic's first with one. */
async function cityOf(tx: Tx, scope: RequestScope): Promise<string | null> {
  const branches = await tx
    .select({ id: branch.id, cityId: branch.cityId })
    .from(branch)
    .where(isNull(branch.archivedAt))
    .orderBy(asc(branch.createdAt), asc(branch.id));
  if (branches.length === 0) throw new NotFoundException();
  const here = branches.find((b) => b.id === scope.branchId);
  return here?.cityId ?? branches.find((b) => b.cityId !== null)?.cityId ?? null;
}
