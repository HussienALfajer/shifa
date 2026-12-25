// The platform's word on a doctor (spec A-11a criteria 3 to 5, 48, 51, 63; slice A-11a-02): papers
// back with a note each, a verification for every clinic, a stop and a reopening. One at a time per
// doctor, and the first counts: a second one answers who decided and when. The approval copies what
// was sent beside the approved values; until then the page keeps those it had. The words written to
// the doctor stay on the doctor's rows: the audit names paper kinds and the specialty only.
import { Inject, Injectable } from '@nestjs/common';
import {
  type ApproveVerificationRequest,
  type PaperKind,
  PaperKind as PaperKinds,
  type ReopenVerificationRequest,
  type ReturnVerificationRequest,
  type StopVerificationRequest,
  VERIFICATION_RULES,
  type VerificationReview,
} from '@shifa/contracts';
import {
  doctorProfile,
  doctorVerification,
  type PlatformDb,
  type PlatformTx,
  verificationPaper,
} from '@shifa/db';
import { eq } from 'drizzle-orm';
import type { Principal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { DoctorBell } from './doctor-bell.ts';
import { lockVerification, ofKind, type PaperRow } from './paper-store.ts';
import { type Reviewed, ReviewService, reviewedOf } from './review.service.ts';
import { isKept } from './state.ts';
import { VERIFICATION_PLATFORM_DB } from './tokens.ts';

type Decision = 'returned' | 'approved' | 'stopped' | 'reopened';
type Data = Record<string, string | boolean>;
interface Command {
  commandId: string;
  expectVersion: number;
}
interface Work {
  tx: PlatformTx;
  held: Reviewed;
  now: Date;
}
type ProfileChange = Partial<typeof doctorProfile.$inferInsert>;
type VerificationChange = Partial<typeof doctorVerification.$inferInsert>;

const DAY = 86_400_000;
const identityEnds = (now: Date) => new Date(now.getTime() + VERIFICATION_RULES.identityDays * DAY);
function papersEnd(now: Date): Date {
  const end = new Date(now);
  end.setUTCMonth(end.getUTCMonth() + VERIFICATION_RULES.papersMonths);
  return end;
}

const change = (tx: PlatformTx, { id }: PaperRow, set: Partial<PaperRow>) =>
  tx.update(verificationPaper).set(set).where(eq(verificationPaper.id, id));

/** The paper gives its place up; its bytes go at the next cleaning. */
const replace = (tx: PlatformTx, paper: PaperRow, now: Date) =>
  change(tx, paper, { state: 'replaced', ...(isKept(paper) ? { deleteAfter: now } : {}) });

@Injectable()
export class DecisionsService {
  constructor(
    @Inject(VERIFICATION_PLATFORM_DB) private readonly platformDb: PlatformDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ReviewService) private readonly reviews: ReviewService,
    @Inject(DoctorBell) private readonly bell: DoctorBell,
  ) {}

  /** Papers back, each with its note; the others wait with it (criterion 3). */
  return(
    principal: Principal,
    id: string,
    { papers, ...command }: ReturnVerificationRequest,
    requestId: string,
  ): Promise<VerificationReview> {
    const data = Object.fromEntries(papers.map(({ kind }) => [kind, true]));
    return this.#decide(principal, id, 'returned', command, requestId, data, {
      allowed: ({ profile }) => profile.request === 'in_review',
      work: async ({ tx, held, now }) => {
        for (const { kind, note } of papers) {
          const paper = waitingPaper(held, kind);
          for (const old of ofKind(held.papers, kind, 'returned')) await replace(tx, old, now);
          await change(tx, paper, { state: 'returned', note });
        }
        // What was sent waits for the doctor, never for good: a request nobody sends again loses
        // its papers as a stopped one does, returned or not (criterion 5). Sending clears it.
        for (const paper of held.papers.filter(isKept)) {
          if (paper.state !== 'in_review') continue;
          await change(tx, paper, {
            deleteAfter: paper.kind === 'identity' ? identityEnds(now) : papersEnd(now),
          });
        }
        return { profile: { request: 'returned' }, verification: {} };
      },
    });
  }

  /** Verified in every clinic the doctor works in; the specialty is the platform's word. */
  approve(
    principal: Principal,
    id: string,
    { specialty, ...command }: ApproveVerificationRequest,
    requestId: string,
  ): Promise<VerificationReview> {
    return this.#decide(
      principal,
      id,
      'approved',
      command,
      requestId,
      { specialty },
      {
        allowed: ({ profile }) => profile.request === 'in_review',
        work: async ({ tx, held, now }) => {
          const { verification, profile, papers } = held;
          for (const kind of PaperKinds.options) {
            const [sent] = ofKind(papers, kind, 'in_review');
            const accepted = ofKind(papers, kind, 'accepted');
            if (sent) for (const old of accepted) await replace(tx, old, now);
            const [kept] = sent ? [sent] : accepted;
            if (!kept || !isKept(kept)) continue;
            // The identity's month runs from its own approval, not from a later change.
            const ends = sent ? identityEnds(now) : kept.deleteAfter;
            await change(tx, kept, {
              state: 'accepted',
              note: null,
              deleteAfter: kind === 'identity' ? ends : null,
            });
          }
          return {
            profile: {
              standing: 'verified',
              request: null,
              approvedName: verification.sentName,
              approvedSpecialty: specialty,
              verifiedAt: profile.standing === 'verified' ? profile.verifiedAt : now,
            },
            verification: {
              approvedLicence: verification.sentLicence,
              approvedLicenceKey: verification.licenceKey,
              approvedLicenceEndsOn: verification.sentLicenceEndsOn,
              stopReason: null,
            },
          };
        },
      },
    );
  }

  /** A request refused for good, or a verified doctor out of the public pages (criterion 3). */
  stop(
    principal: Principal,
    id: string,
    { reason, ...command }: StopVerificationRequest,
    requestId: string,
  ): Promise<VerificationReview> {
    return this.#decide(
      principal,
      id,
      'stopped',
      command,
      requestId,
      {},
      {
        allowed: ({ profile }) =>
          profile.request === 'in_review' || profile.standing === 'verified',
        work: async ({ tx, held, now }) => {
          for (const paper of held.papers.filter(isKept)) {
            const ends = paper.kind === 'identity' ? identityEnds(now) : papersEnd(now);
            const { deleteAfter } = paper;
            await change(tx, paper, {
              deleteAfter: deleteAfter !== null && deleteAfter < ends ? deleteAfter : ends,
            });
          }
          return {
            profile: { standing: 'stopped', request: null },
            verification: { stopReason: reason },
          };
        },
      },
    );
  }

  /** A stopped doctor may send again; the papers still kept wait for it. */
  reopen(
    principal: Principal,
    id: string,
    { reason, ...command }: ReopenVerificationRequest,
    requestId: string,
  ): Promise<VerificationReview> {
    return this.#decide(
      principal,
      id,
      'reopened',
      command,
      requestId,
      {},
      {
        allowed: ({ profile }) => profile.standing === 'stopped',
        work: async ({ tx, held, now }) => {
          for (const kind of PaperKinds.options) {
            const usable = [
              ...ofKind(held.papers, kind, 'ready'),
              ...ofKind(held.papers, kind, 'in_review'),
              ...ofKind(held.papers, kind, 'accepted'),
            ].filter(isKept);
            const [first] = usable;
            for (const paper of ofKind(
              held.papers,
              kind,
              'ready',
              'in_review',
              'accepted',
              'returned',
            )) {
              if (paper !== first) await replace(tx, paper, now);
            }
            if (first) await change(tx, first, { state: 'ready', deleteAfter: identityEnds(now) });
          }
          return {
            profile: { standing: 'none', request: null },
            verification: { stopReason: reason },
          };
        },
      },
    );
  }

  /** One decision: replayed, refused when another came first, or written with its audit row. */
  async #decide(
    principal: Principal,
    id: string,
    decision: Decision,
    { commandId, expectVersion }: Command,
    requestId: string,
    data: Data,
    {
      allowed,
      work,
    }: {
      allowed: (held: Reviewed) => boolean;
      work: (given: Work) => Promise<{ profile: ProfileChange; verification: VerificationChange }>;
    },
  ): Promise<VerificationReview> {
    const [clinics, name] = await Promise.all([
      this.reviews.clinicsOf(id),
      this.reviews.nameOf(principal),
    ]);
    const { view, again } = await this.platformDb.withPlatformAdmin(
      {
        actorId: principal.userId,
        event: `verification.${decision}`,
        requestId,
        targetId: id,
        data,
      },
      async (tx) => {
        await lockVerification(tx, id);
        const held = await reviewedOf(tx, id);
        const { verification } = held;
        if (verification.lastCommandId === commandId) {
          return { view: await this.reviews.view(tx, held, clinics), again: true };
        }
        if (!allowed(held)) throw alreadyDecided(verification);
        if (verification.version !== expectVersion) throw new ApiError(409, 'stale');
        const now = this.clock.now();
        const set = await work({ tx, held, now });
        await tx
          .update(doctorProfile)
          .set({ ...set.profile, updatedAt: now })
          .where(eq(doctorProfile.userId, id));
        await tx
          .update(doctorVerification)
          .set({
            ...set.verification,
            decision,
            decidedAt: now,
            decidedBy: principal.userId,
            decidedByName: name,
            openedBy: null,
            openedByName: null,
            openedAt: null,
            version: verification.version + 1,
            lastCommandId: commandId,
            updatedAt: now,
          })
          .where(eq(doctorVerification.userId, id));
        const done = await this.reviews.view(tx, await reviewedOf(tx, id), clinics);
        return { view: done, again: false };
      },
    );
    if (!again) await this.bell.decided(id);
    return view;
  }
}

/** The paper of a kind that is being looked at: the one sent, or the one accepted before. */
function waitingPaper({ papers }: Reviewed, kind: PaperKind): PaperRow {
  const [paper] = [...ofKind(papers, kind, 'in_review'), ...ofKind(papers, kind, 'accepted')];
  if (paper) return paper;
  throw new RequestValidationError([
    { path: `body.papers.${kind}`, code: 'custom', reason: 'paper_missing' },
  ]);
}

/** 409 with who decided first and when (criterion 48). */
export function alreadyDecided(row: {
  decidedAt: Date | null;
  decidedByName: string | null;
}): ApiError {
  const error = new ApiError(409, 'already_decided');
  if (row.decidedAt) {
    error.figures = { decided: { at: row.decidedAt.toISOString(), byName: row.decidedByName } };
  }
  return error;
}
