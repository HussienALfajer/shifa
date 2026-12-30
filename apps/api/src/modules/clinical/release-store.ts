// The rows of what the patient may see (spec A-11b criteria 21 to 24, 53, 54, 70; slice A-11b-03), read
// and written in the caller's transaction, which holds the subject: its visit, its document or its
// attachment. Each change is a new version, kept whole; a summary's words are in the versions only
// and never in audit data, logs or errors.
import { randomUUID } from 'node:crypto';
import { MouthCopy, type VisitSummaryDraft } from '@shifa/contracts';
import {
  auditEvent,
  patientRelease,
  patientReleaseVersion,
  type ReleaseHowName,
  type ReleaseStateName,
  type Tx,
} from '@shifa/db';
import type { SentRecord } from '@shifa/dental-chart';
import { and, asc, desc, eq, inArray, isNotNull } from 'drizzle-orm';
import { linksOfChart } from '../patients/index.ts';
import { addAppNews } from '../realtime/index.ts';

export type ReleaseRow = typeof patientRelease.$inferSelect;

/** What a release is of; a merge moves the subject, so its chart is not named here. */
export type ReleaseOf =
  | { readonly documentId: string }
  | { readonly attachmentId: string }
  | { readonly visitId: string }
  /** The chart whose mouth it is: the only one a merge moves by itself (patients/merge-clinical.ts). */
  | { readonly patientId: string }
  /** A dental plan (B-02-04): shown as one of its offers. */
  | { readonly planId: string };

export interface ReleaseActor {
  readonly tenantId: string;
  /** The chart it is of now, for the audit row. */
  readonly patientId: string;
  readonly userId: string;
  readonly requestId: string;
  readonly at: Date;
}

const subjectOf = (of: ReleaseOf) =>
  'documentId' in of
    ? ({ subject: 'document', id: of.documentId } as const)
    : 'attachmentId' in of
      ? ({ subject: 'attachment', id: of.attachmentId } as const)
      : 'patientId' in of
        ? ({ subject: 'teeth', id: of.patientId } as const)
        : 'planId' in of
          ? ({ subject: 'plan', id: of.planId } as const)
          : ({ subject: 'summary', id: of.visitId } as const);

export async function findRelease(tx: Tx, of: ReleaseOf): Promise<ReleaseRow | undefined> {
  const { documentId, attachmentId, visitId, patientId, planId } = patientRelease;
  const { subject, id } = subjectOf(of);
  const column = {
    document: documentId,
    attachment: attachmentId,
    summary: visitId,
    teeth: patientId,
    plan: planId,
  }[subject];
  const [row] = await tx.select().from(patientRelease).where(eq(column, id));
  return row;
}

/** The releases of these documents, attachments or plans, by the subject's id. */
export async function releasesOf(
  tx: Tx,
  kind: 'documentId' | 'attachmentId' | 'planId',
  ids: readonly string[],
): Promise<Map<string, ReleaseRow>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select()
    .from(patientRelease)
    .where(inArray(patientRelease[kind], [...ids]));
  return new Map(rows.flatMap((r) => (r[kind] === null ? [] : [[r[kind], r] as const])));
}

/** The words of a summary's version now. */
export async function summaryOf(tx: Tx, release: ReleaseRow): Promise<VisitSummaryDraft> {
  const { releaseId, version, found, todo, followUp } = patientReleaseVersion;
  const [row] = await tx
    .select({ found, todo, followUp })
    .from(patientReleaseVersion)
    .where(and(eq(releaseId, release.id), eq(version, release.version)));
  const words = row ?? { found: null, todo: null, followUp: null };
  if (words.found === null || words.todo === null || words.followUp === null) {
    throw new Error('a summary without its words');
  }
  return { found: words.found, todo: words.todo, followUp: words.followUp };
}

/** A mouth as it was sent (B-01-06): from which visit, the copy, and the records it was made of. */
export interface SentMouth {
  readonly visitId: string;
  readonly copy: MouthCopy;
  readonly sent: readonly SentRecord[];
}
const {
  releaseId: ofRelease,
  version: atVersion,
  visitId: fromVisit,
  mouth,
  sent,
} = patientReleaseVersion;
/** The last mouth of `release` that was sent, also once it was taken back. */
export async function sentMouth(tx: Tx, release: ReleaseRow): Promise<SentMouth | undefined> {
  const [row] = await tx
    .select({ visitId: fromVisit, mouth, sent })
    .from(patientReleaseVersion)
    .where(and(eq(ofRelease, release.id), isNotNull(mouth)))
    .orderBy(desc(atVersion))
    .limit(1);
  if (!row?.visitId || row.sent === null) return undefined;
  // Written by this module alone, from `sentRecords`.
  const records = row.sent as readonly SentRecord[];
  return { visitId: row.visitId, copy: MouthCopy.parse(row.mouth), sent: records };
}

/**
 * Of each release of a plan that is shown, the offers its patient got since it was last shown anew, the
 * one they have now at the end (B-02-04): what was taken back in between starts over.
 */
export async function shownOffers(
  tx: Tx,
  releases: readonly ReleaseRow[],
): Promise<Map<string, string[]>> {
  const shown = releases.filter((r) => r.state === 'shown' && r.planId !== null);
  if (shown.length === 0) return new Map();
  const { offerId } = patientReleaseVersion;
  const rows = await tx
    .select({ releaseId: ofRelease, offerId })
    .from(patientReleaseVersion)
    .where(
      inArray(
        ofRelease,
        shown.map((r) => r.id),
      ),
    )
    .orderBy(asc(atVersion));
  return new Map(
    shown.map(({ id }) => {
      const offers = rows.filter((r) => r.releaseId === id).map((r) => r.offerId);
      return [id, offers.slice(offers.lastIndexOf(null) + 1).flatMap((o) => o ?? [])];
    }),
  );
}

/** `consent_cancelled`: a consent made by mistake leaves the app with its cancelling (B-02-09). */
type TakenBackBecause = 'wrong_patient' | 'file_hidden' | 'consent_cancelled';

/** The next version of `before`, or the first; `because`: what else in the clinic caused it. */
export async function writeRelease(
  tx: Tx,
  { tenantId, patientId, userId, requestId, at }: ReleaseActor,
  of: ReleaseOf,
  before: ReleaseRow | undefined,
  next: {
    state: ReleaseStateName;
    how: ReleaseHowName;
    words?: VisitSummaryDraft;
    mouth?: SentMouth;
    /** Of a plan that is shown: the offer that is sent. */
    offerId?: string;
    because?: 'issue' | TakenBackBecause;
  },
): Promise<ReleaseRow> {
  const { state, how, words, mouth: sentNow, offerId, because } = next;
  const { subject, id } = subjectOf(of);
  const now = { state, how, at, by: userId };
  const [row] = before
    ? await tx
        .update(patientRelease)
        .set({ ...now, version: before.version + 1, checkedAt: null })
        .where(eq(patientRelease.id, before.id))
        .returning()
    : await tx
        .insert(patientRelease)
        .values({ tenantId, id: randomUUID(), subject, ...of, ...now })
        .returning();
  if (!row) throw new Error('release not written');
  await tx.insert(patientReleaseVersion).values({
    tenantId,
    releaseId: row.id,
    version: row.version,
    ...now,
    ...(words ? { found: words.found, todo: words.todo, followUp: words.followUp } : {}),
    ...(offerId === undefined ? {} : { offerId }),
    ...(sentNow ? { visitId: sentNow.visitId, mouth: sentNow.copy, sent: sentNow.sent } : {}),
  });
  await tx.insert(auditEvent).values({
    tenantId,
    actorId: userId,
    targetId: row.id,
    event: 'clinical.release_changed',
    requestId,
    data: {
      patientId,
      subject,
      subjectId: id,
      state,
      how,
      version: row.version,
      ...(because === undefined ? {} : { because }),
    },
  });
  // Whoever sees the file hears of it once its copy is stored; a chart nobody sees tells nobody.
  if (state === 'shown' && (await linksOfChart(tx, patientId)).some((l) => l.access === 'file')) {
    await addAppNews(tx, {
      tenantId,
      kind: 'paper_ready',
      accountId: null,
      releaseId: row.id,
      now: at,
    });
  }
  return row;
}

/** Its doctor read a shown summary again and left it: no version, nothing new for the patient. */
export async function checkSummary(
  tx: Tx,
  { tenantId, patientId, userId, requestId, at }: ReleaseActor,
  { id, visitId, version }: ReleaseRow,
): Promise<ReleaseRow> {
  const [row] = await tx
    .update(patientRelease)
    .set({ checkedAt: at })
    .where(eq(patientRelease.id, id))
    .returning();
  if (!row) throw new Error('release not written');
  await tx.insert(auditEvent).values({
    tenantId,
    actorId: userId,
    targetId: id,
    event: 'clinical.release_changed',
    requestId,
    data: { patientId, subject: 'summary', subjectId: visitId, version, because: 'checked' },
  });
  return row;
}

/** Takes back what the patient sees of a document or a file, when they see it. */
export async function takeBack(
  tx: Tx,
  actor: ReleaseActor,
  of: { readonly documentId: string } | { readonly attachmentId: string },
  because: TakenBackBecause,
): Promise<void> {
  const row = await findRelease(tx, of);
  if (row?.state !== 'shown') return;
  const how = row.subject === 'document' ? 'by_itself' : row.how;
  await writeRelease(tx, actor, of, row, { state: 'withdrawn', how, because });
}
