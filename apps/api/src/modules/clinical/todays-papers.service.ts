// «أوراق اليوم» and «ورقة وصفة فارغة» (spec A-08 criteria 26, 27, 55, 56; OD-261; slice A-08-04): the
// papers issued today in the active branch, and those of earlier days still to be taken back, for
// members with `clinical.documents.print`. The list
// says who, what kind, which number and when: the content of a document is never read for it, only
// the name and the file number printed. «مرضاي فقط» narrows it for a doctor, as it does the queue.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type BlankSheet,
  DOCUMENT_PRINT_RULES,
  DocumentKind,
  normaliseName,
  type TodayDocument,
  type TodayDocuments,
  type TodayDocumentsRequest,
  type TodayState,
} from '@shifa/contracts';
import { clinicalDocument, type Tx } from '@shifa/db';
import { and, desc, eq, gte, inArray, isNull, lt, type SQL, sql } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByMember } from '../appointments/index.ts';
import { StoredFiles } from '../files/index.ts';
import { MemberLimit } from '../patients/index.ts';
import { layoutNow, letterheadOf, signerOf } from '../print/index.ts';
import { signal } from '../realtime/index.ts';
import { branchDoctors, dayBounds, memberOfUser, todayIn } from '../scheduling/index.ts';
import { lockDocument, type Printed, printedOf, recoverDocument } from './document-copies-store.ts';
import { branchZone, DocumentPictures, logoOn } from './document-paper.ts';
import { numberOf } from './documents-store.ts';
import { opensOffers, seesPaper } from './offer-papers.ts';
import { auditRx, type RxActor } from './prescription-writes.ts';
import { recoverable, seen, takeBackFrom } from './print-access.ts';
import { type ClinicalWho, mayPrintIn, mayWrite } from './visit-access.ts';
import { heldCommand, keepCommand } from './visit-store.ts';

/** How old a paper asked back may be: it bounds the read, nobody holds an older one to use it. */
const OLDEST_MS = 365 * 24 * 3_600_000;

const LISTED_KINDS = DocumentKind.options.filter((k) => k !== 'dental_consent');

/** What the list reads of a document: nothing of what it says. */
const LISTED = {
  id: clinicalDocument.id,
  /** For «مرضاي فقط» alone: never in an answer. */
  patientId: clinicalDocument.patientId,
  kind: clinicalDocument.kind,
  year: clinicalDocument.year,
  sequence: clinicalDocument.sequence,
  doctorMemberId: clinicalDocument.doctorMemberId,
  issuedAt: clinicalDocument.issuedAt,
  cancelledAt: clinicalDocument.cancelledAt,
  recoveredAt: clinicalDocument.recoveredAt,
  name: sql<string>`${clinicalDocument.content} #>> '{patient,name}'`,
  fileNumber: sql<number>`(${clinicalDocument.content} #>> '{patient,fileNumber}')::int`,
};
type Listed = Awaited<ReturnType<typeof listed>>[number];

const listed = (tx: Tx, where: SQL | undefined) =>
  tx
    .select(LISTED)
    .from(clinicalDocument)
    .where(where)
    .orderBy(
      desc(clinicalDocument.issuedAt),
      desc(clinicalDocument.sequence),
      desc(clinicalDocument.id),
    )
    .limit(DOCUMENT_PRINT_RULES.todayMax);

function itemOf(row: Listed, doctorName: string, printed: Printed | undefined): TodayDocument {
  return {
    id: row.id,
    kind: row.kind,
    number: numberOf(row),
    patient: { displayName: row.name, fileNumber: row.fileNumber },
    doctorName,
    issuedAt: row.issuedAt.toISOString(),
    printed: printed !== undefined,
    cancelledAt: row.cancelledAt?.toISOString() ?? null,
    cancelledAfterPrint: row.cancelledAt !== null && printed?.unmarked === true,
    recoveredAt: row.recoveredAt?.toISOString() ?? null,
  };
}

/**
 * The kinds the member's list has: every paper for who prints them, an offer for who sees prices, and
 * never a consent: not even that there is one (spec B-02c criterion 15).
 */
const kindsFor = (who: ClinicalWho, branchId: string): DocumentKind[] => {
  const every = who.principal.support === undefined && mayPrintIn(who, branchId);
  return LISTED_KINDS.filter((kind) =>
    kind === 'dental_offer'
      ? opensOffers(who, branchId) || (every && seesPaper(who, { kind, branchId }))
      : every,
  );
};

const stateOf = ({ cancelledAt, printed }: TodayDocument): TodayState =>
  cancelledAt !== null ? 'cancelled' : printed ? 'printed' : 'waiting';

const toTakeBack = ({ cancelledAfterPrint, recoveredAt }: TodayDocument): boolean =>
  cancelledAfterPrint && recoveredAt === null;

/** Whether the words asked for are in the name, or the number is the file's. */
function matcher(query: string | null): (row: Listed) => boolean {
  const words = normaliseName(query ?? '')
    .split(' ')
    .filter((w) => w !== '');
  if (words.length === 0) return () => true;
  return ({ name, fileNumber }) => {
    if (words.length === 1 && words[0] === String(fileNumber)) return true;
    const key = normaliseName(name);
    return words.every((w) => key.includes(w));
  };
}

@Injectable()
export class TodaysPapersService {
  readonly #reads: MemberLimit;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(StoredFiles) private readonly files: StoredFiles,
    @Inject(DocumentPictures) private readonly pictures: DocumentPictures,
  ) {
    this.#reads = new MemberLimit(
      { max: DOCUMENT_PRINT_RULES.readsPerMinute, windowMs: 60_000 },
      clock,
    );
  }

  async list(
    who: ClinicalWho,
    { query, doctorId, state }: TodayDocumentsRequest,
  ): Promise<TodayDocuments> {
    const { branchId } = who.scope;
    const kinds = branchId === null ? [] : kindsFor(who, branchId);
    if (branchId === null || kinds.length === 0) throw new ApiError(403, 'forbidden');
    if (!this.#reads.take(who.scope)) throw new ApiError(429, 'rate_limited');
    return this.tenants.run(who.scope, async (tx) => {
      const timeZone = await branchZone(tx, branchId);
      const { start, end } = dayBounds(todayIn(timeZone, this.clock), timeZone);
      const issued = await listed(
        tx,
        and(
          eq(clinicalDocument.branchId, branchId),
          gte(clinicalDocument.issuedAt, start),
          lt(clinicalDocument.issuedAt, end),
          inArray(clinicalDocument.kind, kinds),
        ),
      );
      const papers = await seen(tx, who, branchId, [
        ...issued,
        ...(mayPrintIn(who, branchId) ? await this.#stillOut(tx, branchId, start) : []),
      ]);
      const names = await namesByMember(
        tx,
        papers.map((r) => r.doctorMemberId),
      );
      const matches = matcher(query);
      const found = papers.filter(
        (r) => (doctorId === null || r.doctorMemberId === doctorId) && matches(r),
      );
      const printed = await printedOf(
        tx,
        found.map((r) => r.id),
      );
      const all = found.map((r) => itemOf(r, names.get(r.doctorMemberId) ?? '', printed.get(r.id)));
      const inState = (wanted: TodayState) => all.filter((i) => stateOf(i) === wanted);
      const items = state === null ? all : inState(state);
      const collator = new Intl.Collator('ar');
      return {
        items: [...items.filter(toTakeBack), ...items.filter((i) => !toTakeBack(i))],
        counts: {
          all: all.length,
          waiting: inState('waiting').length,
          printed: inState('printed').length,
          cancelled: inState('cancelled').length,
        },
        doctors: [...names]
          .map(([memberId, name]) => ({ memberId, name }))
          .sort((a, b) => collator.compare(a.name, b.name)),
        timeZone,
      };
    });
  }

  /**
   * Papers of earlier days that a cancel since left outside (criterion 56; audit PAT-06): printed,
   * cancelled in the last `takeBackDays` and not said to be back.
   */
  async #stillOut(tx: Tx, branchId: string, before: Date): Promise<Listed[]> {
    const cancelled = await listed(
      tx,
      and(
        eq(clinicalDocument.branchId, branchId),
        gte(clinicalDocument.issuedAt, new Date(before.getTime() - OLDEST_MS)),
        lt(clinicalDocument.issuedAt, before),
        gte(clinicalDocument.cancelledAt, takeBackFrom(this.clock)),
        isNull(clinicalDocument.recoveredAt),
        inArray(clinicalDocument.kind, LISTED_KINDS),
      ),
    );
    const printed = await printedOf(
      tx,
      cancelled.map((r) => r.id),
    );
    return cancelled.filter((r) => printed.get(r.id)?.unmarked === true);
  }

  /** «استُردّت»: the paper of a document cancelled after it was printed is back; said once. */
  recovered(
    who: ClinicalWho,
    id: string,
    commandId: string,
    requestId: string,
  ): Promise<TodayDocument> {
    const { tenantId, userId } = who.scope;
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      const held = await lockDocument(tx, id);
      if (held?.kind === 'dental_consent') throw new NotFoundException();
      const printed = (await printedOf(tx, [id])).get(id);
      const row = await recoverable(tx, who, this.clock, held, printed?.unmarked === true);
      if (command) {
        const same =
          command.kind === 'document_recover' &&
          command.targetId === id &&
          command.userId === userId;
        if (!same) throw new ApiError(409, 'command_id_taken');
      }
      if (row.state !== 'cancelled' || !printed?.unmarked) throw new ApiError(409, 'not_cancelled');
      if (row.recoveredAt === null) {
        const actor: RxActor = { tenantId, userId, requestId, at: this.clock.now() };
        const { version, branchId, patientId } = await recoverDocument(tx, actor, id);
        await auditRx(tx, actor, 'clinical.document_recovered', id, { patientId, version });
        await signal(tx, tenantId, branchId, { kind: 'clinical.documents', branchId });
        if (!command) {
          const kind = 'document_recover';
          await keepCommand(tx, { tenantId, id: commandId, kind, targetId: id, userId });
        }
      }
      const [now] = await listed(tx, eq(clinicalDocument.id, id));
      if (!now) throw new Error('a document recovered and not found');
      const names = await namesByMember(tx, [now.doctorMemberId]);
      return itemOf(now, names.get(now.doctorMemberId) ?? '', printed);
    });
  }

  /** The letterhead and a doctor's name, to be written on by hand: no signature, no stamp. */
  async blankSheet(who: ClinicalWho, doctorId: string): Promise<BlankSheet> {
    const { branchId, tenantId } = who.scope;
    if (branchId === null || !(mayPrintIn(who, branchId) || mayWrite(who, branchId))) {
      throw new ApiError(403, 'forbidden');
    }
    if (!this.#reads.take(who.scope)) throw new ApiError(429, 'rate_limited');
    const sheet = await this.tenants.run(who.scope, async (tx) => {
      // Without the print key a doctor's own sheet alone.
      if (!mayPrintIn(who, branchId) && (await memberOfUser(tx, who.scope.userId)) !== doctorId) {
        throw new ApiError(403, 'forbidden');
      }
      const doctors = await branchDoctors(tx, branchId);
      if (!doctors.some((d) => d.memberId === doctorId)) throw new NotFoundException();
      const { printed } = await signerOf(tx, doctorId);
      return {
        clinic: await letterheadOf(tx, { tenantId, branchId }, this.files),
        doctor: printed,
        layout: (await layoutNow(tx, 'prescription')).layout,
      };
    });
    const pictures = { logo: logoOn(sheet), signature: null, stamp: null };
    const images = await this.pictures.forScreen(who.scope, pictures);
    return { ...sheet, logo: images?.logo ?? null };
  }
}
