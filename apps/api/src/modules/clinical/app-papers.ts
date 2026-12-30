// What a clinic released, as its patient reads it in the app (spec A-11b criteria 21 to 25, 41, 54, 61, 70;
// slice A-11b-04). Which releases an account may see is asked before, as the patient's own role; here
// exactly those ids are read, in the clinic. Nothing of the note, no member's name but the doctor's.
// A cancelled paper is the page the staff route makes, with its mark: made once and kept in memory
// for a while, so that the bytes sent are those whose hash the head said.
import { createHash } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  Frozen,
  type PageData,
  type Paper,
  type PaperDetail,
  type RxLineContent,
} from '@shifa/contracts';
import {
  attachment,
  clinicalDocument,
  membership,
  patientRelease,
  releaseOpening,
  roleAssignment,
  type Tx,
  visit,
} from '@shifa/db';
import { FORM_TEXT } from '@shifa/print-templates';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { describeError } from '../../platform/errors.ts';
import { StoredFiles } from '../files/index.ts';
import { PdfRenderer } from '../print/index.ts';
import { DEFAULT_TIME_ZONE, wallClockOf } from '../scheduling/index.ts';
import { changesOf, mouthsOf, sentBefore } from './app-paper-versions.ts';
import { CONSENTS_PORT, type ConsentsPort } from './consents-port.ts';
import { owePdf, pdfsOf } from './document-copies-store.ts';
import { DocumentPictures, pageOf, picturesOf } from './document-paper.ts';
import { DocumentPdfs } from './document-pdfs.ts';
import { type DocumentRow, findDocument, numberOf } from './documents-store.ts';
import { endedMark } from './offer-papers.ts';
import { OFFERS_PORT, type OffersPort } from './offers-port.ts';
import { PLAN_PAPERS_PORT, type PlanPapersPort, type ReaderWhyNot } from './plan-papers-port.ts';
import type { ReleaseRow } from './release-store.ts';

type Head = Omit<Paper, 'personId' | 'linkId' | 'clinicName'>;

export interface AppPaper {
  release: ReleaseRow;
  /** The chart it is on now: whose paper it is, by the link. */
  patientId: string;
  /** The newest first. */
  at: Date;
  head: Head;
}
export type PaperBody = Pick<
  PaperDetail,
  'number' | 'lines' | 'summary' | 'mouth' | 'plan' | 'file'
>;

/** A marked copy: as long as a reader needs between the head and the file, and a second look. */
const KEPT_MS = 15 * 60_000;
const KEPT_MAX = 30;

const APP_KINDS = {
  prescription: 'prescription',
  sick_leave: 'sick_leave',
  medical_report: 'report',
  referral: 'referral',
  dental_consent: 'consent',
} as const;

const dayOf = (at: Date): string => wallClockOf(at, DEFAULT_TIME_ZONE).date;

interface MarkedCopy {
  bytes: Promise<Buffer>;
  until: number;
}

@Injectable()
export class AppPapers {
  readonly #log = new Logger('PatientApp');
  readonly #marked = new Map<string, MarkedCopy>();

  constructor(
    @Inject(StoredFiles) private readonly files: StoredFiles,
    @Inject(PdfRenderer) private readonly renderer: PdfRenderer,
    @Inject(DocumentPictures) private readonly pictures: DocumentPictures,
    @Inject(DocumentPdfs) private readonly pdfs: DocumentPdfs,
    @Inject(PLAN_PAPERS_PORT) private readonly plans: PlanPapersPort,
    @Inject(OFFERS_PORT) readonly offers: OffersPort,
    @Inject(CONSENTS_PORT) readonly consents: ConsentsPort,
  ) {}

  /** The papers of these releases that are shown, in no order. */
  async list(tx: Tx, accountId: string, releaseIds: readonly string[]): Promise<AppPaper[]> {
    if (releaseIds.length === 0) return [];
    const releases = await tx
      .select()
      .from(patientRelease)
      .where(and(inArray(patientRelease.id, [...releaseIds]), eq(patientRelease.state, 'shown')));
    const opened = await openedBy(tx, accountId, releases);
    const base = (release: ReleaseRow) => ({
      id: release.id,
      title: null,
      isNew: !opened.has(release.id),
      state: 'valid' as const,
      replacedBy: null,
      editedAt: null,
      mark: null,
    });
    return [
      ...(await this.#documents(tx, releases, base)),
      ...(await this.#attachments(tx, releases, base)),
      ...(await this.#summaries(tx, releases, base)),
      ...(await this.#mouths(tx, releases, base)),
      ...(await this.#plans(tx, releases, base)),
    ];
  }

  /** It can be opened: a document has its copy, or the copy is asked for now. */
  async isStored(tx: Tx, { release }: AppPaper): Promise<boolean> {
    const { documentId } = release;
    return documentId === null || (await pdfsOf(tx, [documentId])).has(documentId);
  }

  async #documents(tx: Tx, releases: ReleaseRow[], base: Base): Promise<AppPaper[]> {
    const of = bySubject(releases, 'documentId');
    if (of.size === 0) return [];
    const { id, kind, patientId, issuedAt, state, doctorMemberId, replacesDocumentId } =
      clinicalDocument;
    const rows = await tx
      .select({ id, kind, patientId, issuedAt, state, doctorMemberId, replacesDocumentId })
      .from(clinicalDocument)
      .where(inArray(id, [...of.keys()]));
    const names = await doctorsOf(
      tx,
      rows.map((r) => r.doctorMemberId),
    );
    const back = await this.consents.withdrawn(tx, [...of.keys()]);
    return rows.flatMap((row) => {
      // Never released (the database refuses them): the mouth and a plan have ways of their own.
      if (row.kind === 'dental_chart' || row.kind === 'dental_offer') return [];
      const release = releaseIn(of, row.id);
      // Its replacement, once the patient sees that one too.
      const next = rows.find((r) => r.replacesDocumentId === row.id);
      const head: Head = {
        ...base(release),
        kind: APP_KINDS[row.kind],
        doctorName: names.get(row.doctorMemberId) ?? null,
        date: dayOf(row.issuedAt),
        // The app keeps what it opened until this says that its file has another: the marked one.
        editedAt: back.get(row.id)?.at.toISOString() ?? null,
        state: row.state === 'cancelled' ? 'cancelled' : 'valid',
        replacedBy: next && row.state === 'cancelled' ? releaseIn(of, next.id).id : null,
      };
      return { release, patientId: row.patientId, at: row.issuedAt, head };
    });
  }

  async #attachments(tx: Tx, releases: ReleaseRow[], base: Base): Promise<AppPaper[]> {
    const of = bySubject(releases, 'attachmentId');
    if (of.size === 0) return [];
    const rows = await tx
      .select()
      .from(attachment)
      .where(and(inArray(attachment.id, [...of.keys()]), isNull(attachment.hiddenAt)));
    const files = await this.files.named(
      tx,
      rows.map((r) => r.fileId),
    );
    const names = await doctorsOf(
      tx,
      rows.map((r) => r.uploaderMemberId),
      'doctors',
    );
    return rows.map((row) => {
      const release = releaseIn(of, row.id);
      const name = files.get(row.fileId)?.fileName ?? null;
      const head: Head = {
        ...base(release),
        kind: 'attachment',
        title: name === null ? null : name.replace(/\.[A-Za-z0-9]{1,5}$/u, ''),
        doctorName: names.get(row.uploaderMemberId) ?? null,
        date: row.paperDate,
      };
      return { release, patientId: row.patientId, at: release.at, head };
    });
  }

  async #summaries(tx: Tx, releases: ReleaseRow[], base: Base): Promise<AppPaper[]> {
    const of = bySubject(releases, 'visitId');
    if (of.size === 0) return [];
    const { id, patientId, createdAt, doctorMemberId } = visit;
    const rows = await tx
      .select({ id, patientId, createdAt, doctorMemberId })
      .from(visit)
      .where(inArray(id, [...of.keys()]));
    const names = await doctorsOf(
      tx,
      rows.map((r) => r.doctorMemberId),
    );
    const edited = await sentBefore(tx, [...of.values()]);
    return rows.map((row) => {
      const release = releaseIn(of, row.id);
      const head: Head = {
        ...base(release),
        kind: 'summary',
        doctorName: names.get(row.doctorMemberId) ?? null,
        date: dayOf(row.createdAt),
        editedAt: edited.get(release.id)?.before ? release.at.toISOString() : null,
      };
      return { release, patientId: row.patientId, at: release.at, head };
    });
  }

  /** The mouth of each chart, by whoever sent it last (B-01-06). */
  async #mouths(tx: Tx, releases: ReleaseRow[], base: Base): Promise<AppPaper[]> {
    const of = bySubject(releases, 'patientId');
    if (of.size === 0) return [];
    const sent = await mouthsOf(tx, [...of.values()]);
    return [...of].map(([patientId, release]) => {
      const mouth = sent.get(release.id);
      if (!mouth) throw new Error('a mouth without its copy');
      const head: Head = {
        ...base(release),
        kind: 'teeth',
        doctorName: mouth.copy.doctorName,
        date: mouth.copy.takenOn,
        editedAt: mouth.isAgain ? release.at.toISOString() : null,
      };
      return { release, patientId, at: release.at, head };
    });
  }

  /** The plan of treatment its dentist sent, as one of its offers (B-02-04). */
  async #plans(tx: Tx, releases: ReleaseRow[], base: Base): Promise<AppPaper[]> {
    const of = releases.filter((r) => r.planId !== null);
    if (of.length === 0) return [];
    const papers = await this.plans.papers(tx, of);
    return of.map((release) => {
      const paper = papers.get(release.id);
      if (!paper) throw new Error('a plan that was sent and not found');
      const { patientId, doctorName, date, mark } = paper;
      const own = base(release);
      const head: Head = {
        ...{ ...own, kind: 'plan', doctorName, date },
        // The app keeps what it opened until this says that another offer took its place.
        editedAt: release.version > 1 ? release.at.toISOString() : null,
        mark: mark ?? (own.isNew ? 'new' : null),
      };
      return { release, patientId, at: release.at, head };
    });
  }

  /**
   * The rest of one paper. A document whose copy is not made yet says so by its file's null hash, and
   * its copy is asked for again; so does a marked copy that could not be made now.
   */
  async body(
    scope: RequestScope,
    run: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T>,
    { release }: AppPaper,
    /** `reader`: why they may not answer a plan, if so. */
    { at, reader }: { at: Date; reader: ReaderWhyNot },
  ): Promise<PaperBody> {
    const none: PaperBody = {
      ...{ number: null, lines: [], summary: null, mouth: null, plan: null, file: null },
    };
    if (release.planId !== null) {
      return { ...none, plan: await run((tx) => this.plans.copy(tx, release, reader)) };
    }
    if (release.patientId !== null) {
      const sent = (await run((tx) => mouthsOf(tx, [release]))).get(release.id);
      if (!sent) throw new Error('a mouth without its copy');
      return { ...none, mouth: sent.copy };
    }
    if (release.visitId !== null) {
      const words = (await run((tx) => sentBefore(tx, [release]))).get(release.id);
      if (!words) throw new Error('a summary without its words');
      return { ...none, summary: { ...words.now, changed: changesOf(words) } };
    }
    if (release.attachmentId !== null) {
      const { attachmentId } = release;
      const about = await run(async (tx) => {
        const fileId = await fileOfAttachment(tx, attachmentId);
        return (await this.files.heads(tx, [fileId])).get(fileId);
      });
      if (!about) throw new Error('an attachment without its file');
      return { ...none, file: { ...about, canShare: true } };
    }
    const { row, mark, about } = await run(async (tx) => {
      const row = await documentOf(tx, release);
      const mark = await endedMark(tx, this, row);
      if (mark) return { row, mark, about: undefined };
      const fileId = (await pdfsOf(tx, [row.id])).get(row.id);
      const about =
        fileId === undefined ? undefined : (await this.files.heads(tx, [fileId])).get(fileId);
      if (!about) await owePdf(tx, { tenantId: scope.tenantId, documentId: row.id, at });
      return { row, mark, about };
    });
    const { lines } = Frozen.parse(row.content).content;
    const body = { ...none, number: numberOf(row), lines: lines.map(lineOf) };
    const pending = { mime: 'application/pdf', sha256: null, bytes: null } as const;
    if (mark) {
      const bytes = await this.#tryMarked(scope, run, row, mark);
      const made = bytes && { sha256: hashOf(bytes), bytes: bytes.length };
      return { ...body, file: { ...pending, ...made, canShare: false } };
    }
    if (!about) this.pdfs.nudge(scope);
    return { ...body, file: { ...(about ?? pending), canShare: true } };
  }

  /** The bytes of one paper; null while the clinic's server still makes them, or of a summary. */
  async bytes(
    scope: RequestScope,
    run: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T>,
    { release }: AppPaper,
  ): Promise<{ bytes: Buffer; mime: string } | null> {
    const { attachmentId } = release;
    if (attachmentId !== null) {
      return this.files.attached(scope, await run((tx) => fileOfAttachment(tx, attachmentId)));
    }
    if (release.documentId === null) return null;
    const { row, mark, fileId } = await run(async (tx) => {
      const row = await documentOf(tx, release);
      const mark = await endedMark(tx, this, row);
      return { row, mark, fileId: (await pdfsOf(tx, [row.id])).get(row.id) };
    });
    if (mark) {
      return { bytes: await this.#markedCopy(scope, run, row, mark), mime: 'application/pdf' };
    }
    if (fileId === undefined) {
      this.pdfs.nudge(scope);
      return null;
    }
    return this.files.kept(scope, fileId);
  }

  async #tryMarked(
    scope: RequestScope,
    run: Run,
    row: DocumentRow,
    mark: Mark,
  ): Promise<Buffer | null> {
    try {
      return await this.#markedCopy(scope, run, row, mark);
    } catch (err) {
      const { tenantId } = scope;
      this.#log.warn(
        { err: describeError(err), tenantId, documentId: row.id },
        'no marked copy made',
      );
      return null;
    }
  }

  #markedCopy(scope: RequestScope, run: Run, row: DocumentRow, mark: Mark): Promise<Buffer> {
    const now = Date.now();
    for (const [key, { until }] of this.#marked) if (until <= now) this.#marked.delete(key);
    const key = `${scope.tenantId}/${row.id}/${mark.kind}`;
    const kept = this.#marked.get(key);
    if (kept) return kept.bytes;
    const [oldest] = this.#marked.keys();
    if (this.#marked.size >= KEPT_MAX && oldest !== undefined) this.#marked.delete(oldest);
    const bytes = this.#mark(scope, run, row, mark);
    this.#marked.set(key, { bytes, until: now + KEPT_MS });
    // One that failed is made again at the next read.
    bytes.catch(() => this.#marked.delete(key));
    return bytes;
  }

  async #mark(scope: RequestScope, run: Run, row: DocumentRow, mark: Mark): Promise<Buffer> {
    const page = await run((tx) => pageOf(tx, row, mark));
    const images = await this.pictures.forPaper(scope, picturesOf(row, page));
    return this.renderer.render(page, images);
  }
}

type Mark = NonNullable<PageData['mark']>;
type Run = <T>(fn: (tx: Tx) => Promise<T>) => Promise<T>;
type Base = (release: ReleaseRow) => Omit<Head, 'kind' | 'doctorName' | 'date'>;
const hashOf = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex');

const bySubject = (
  releases: readonly ReleaseRow[],
  subject: 'documentId' | 'attachmentId' | 'visitId' | 'patientId',
): Map<string, ReleaseRow> =>
  new Map(releases.flatMap((r) => (r[subject] === null ? [] : [[r[subject], r] as const])));

function releaseIn(of: ReadonlyMap<string, ReleaseRow>, id: string): ReleaseRow {
  const release = of.get(id);
  if (!release) throw new Error('a paper without its release');
  return release;
}

/** Those the account opened in the version they have now. */
async function openedBy(
  tx: Tx,
  accountId: string,
  releases: readonly ReleaseRow[],
): Promise<Set<string>> {
  if (releases.length === 0) return new Set();
  const rows = await tx
    .select({ id: releaseOpening.releaseId, version: releaseOpening.version })
    .from(releaseOpening)
    .where(
      and(
        eq(releaseOpening.accountId, accountId),
        inArray(
          releaseOpening.releaseId,
          releases.map((r) => r.id),
        ),
      ),
    );
  return new Set(
    releases
      .filter((r) => rows.some((o) => o.id === r.id && o.version === r.version))
      .map((r) => r.id),
  );
}

/** The members' own names; with `doctors`, only of those who are doctors in the clinic. */
async function doctorsOf(
  tx: Tx,
  memberIds: readonly string[],
  only?: 'doctors',
): Promise<Map<string, string>> {
  if (memberIds.length === 0) return new Map();
  const ids = [...new Set(memberIds)];
  const members = await tx
    .select({ id: membership.id, name: membership.displayName })
    .from(membership)
    .where(inArray(membership.id, ids));
  if (only === undefined) return new Map(members.map((m) => [m.id, m.name]));
  const doctors = await tx
    .selectDistinct({ id: roleAssignment.membershipId })
    .from(roleAssignment)
    .where(and(inArray(roleAssignment.membershipId, ids), eq(roleAssignment.role, 'doctor')));
  return new Map(
    members.filter((m) => doctors.some((d) => d.id === m.id)).map((m) => [m.id, m.name]),
  );
}

async function documentOf(tx: Tx, { documentId }: ReleaseRow): Promise<DocumentRow> {
  const row = documentId === null ? undefined : await findDocument(tx, documentId);
  if (!row) throw new Error('a release without its document');
  return row;
}

async function fileOfAttachment(tx: Tx, id: string): Promise<string> {
  const [row] = await tx
    .select({ fileId: attachment.fileId })
    .from(attachment)
    .where(eq(attachment.id, id));
  if (!row) throw new Error('a release without its file');
  return row.fileId;
}

/** As the paper says it: the pharmacist reads the same words. */
function lineOf({ drug, freeText, quantity, note, instruction }: RxLineContent) {
  const form = drug === null ? '' : FORM_TEXT[drug.form];
  return {
    name: drug === null ? (freeText?.name ?? '') : (drug.nameLatin ?? drug.nameAr ?? ''),
    strength: drug?.strength ?? null,
    form: form === '' ? null : form,
    directions: [instruction, note].filter((t) => t !== null && t !== '').join('\n'),
    quantity: quantity?.value ?? null,
  };
}
