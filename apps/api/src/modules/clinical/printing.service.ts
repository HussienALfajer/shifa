// Printing an issued document and its stored PDF (spec A-08 criteria 22, 25, 35; slice A-08-04). The
// first print is the original, and so is the same member's next one within ten minutes of it (a
// paper jam); any other is «نسخة» with its time, and a cancelled document says «ملغاة» always. The
// pictures are read before the print is written down, so a page that cannot be printed is no print.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DOCUMENT_PRINT_RULES, type PageData, type PrintedDocument } from '@shifa/contracts';
import type { PrintMarkName, Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { StoredFiles } from '../files/index.ts';
import { MemberLimit } from '../patients/index.ts';
import { PdfRenderer } from '../print/index.ts';
import { signal } from '../realtime/index.ts';
import { auditedRead, documentOpenedRow } from './chart-access.ts';
import { CONSENTS_PORT, type ConsentsPort } from './consents-port.ts';
import {
  firstPrint,
  insertPrint,
  lockDocument,
  owePdf,
  type PrintRow,
  pdfsOf,
  printOfCommand,
} from './document-copies-store.ts';
import { copyMark, DocumentPictures, pageOf, picturesOf } from './document-paper.ts';
import { DocumentPdfs } from './document-pdfs.ts';
import { type DocumentRow, findDocument, numberOf } from './documents-store.ts';
import { endedMark, opensOffers } from './offer-papers.ts';
import { OFFERS_PORT, type OffersPort } from './offers-port.ts';
import { auditRx, type RxActor } from './prescription-writes.ts';
import { assertKind, printable, readsInChart } from './print-access.ts';
import { type ClinicalWho, mayPrintIn } from './visit-access.ts';
import { heldCommand } from './visit-store.ts';

const JAM_MS = DOCUMENT_PRINT_RULES.jamMinutes * 60_000;

export interface PdfFile {
  readonly bytes: Buffer;
  /** `prescription-2026-000123.pdf`: nothing of the patient. */
  readonly name: string;
}

@Injectable()
export class PrintingService {
  readonly #prints: MemberLimit;
  readonly #downloads: MemberLimit;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(StoredFiles) private readonly files: StoredFiles,
    @Inject(PdfRenderer) private readonly renderer: PdfRenderer,
    @Inject(DocumentPictures) private readonly pictures: DocumentPictures,
    @Inject(DocumentPdfs) private readonly pdfs: DocumentPdfs,
    @Inject(OFFERS_PORT) readonly offers: OffersPort,
    @Inject(CONSENTS_PORT) readonly consents: ConsentsPort,
  ) {
    const { printsPerMinute, downloadsPerMinute } = DOCUMENT_PRINT_RULES;
    this.#prints = new MemberLimit({ max: printsPerMinute, windowMs: 60_000 }, clock);
    this.#downloads = new MemberLimit({ max: downloadsPerMinute, windowMs: 60_000 }, clock);
  }

  async print(
    who: ClinicalWho,
    id: string,
    commandId: string,
    requestId: string,
  ): Promise<PrintedDocument> {
    const { scope } = who;
    if (!this.#prints.take(scope)) throw new ApiError(429, 'rate_limited');
    const wanted = await this.tenants.run(scope, async (tx) => {
      const row = await printable(tx, who, this.clock, await findDocument(tx, id));
      return picturesOf(row, await pageOf(tx, row, null));
    });
    const images = await this.pictures.forPaper(scope, wanted);
    const { page, print } = await this.tenants.run(scope, async (tx) => {
      const { tenantId, userId } = scope;
      const other = await heldCommand(tx, tenantId, commandId);
      const row = await printable(tx, who, this.clock, await lockDocument(tx, id));
      const said = await printOfCommand(tx, commandId);
      const actor: RxActor = { tenantId, userId, requestId, at: this.clock.now() };
      // Said again while the paper is awaited, never later: a page without «نسخة» is no archive.
      const mine =
        said?.documentId === id &&
        said.printedBy === userId &&
        actor.at.getTime() - said.printedAt.getTime() <= JAM_MS;
      if (other || (said && !mine)) throw new ApiError(409, 'command_id_taken');
      const print = said ?? (await this.#record(tx, actor, row, commandId));
      await owePdf(tx, { tenantId, documentId: id, at: actor.at });
      const mark = await this.#mark(tx, row, print);
      return { page: await pageOf(tx, row, mark), print };
    });
    this.pdfs.nudge(scope);
    return { page, images, printedAt: print.printedAt.toISOString() };
  }

  /** A print asked for again after the document was cancelled, or the offer ended, says so too. */
  async #mark(tx: Tx, row: DocumentRow, { mark, printedAt }: PrintRow): Promise<PageData['mark']> {
    const ended = await endedMark(tx, this, row);
    return ended ?? (mark === 'copy' ? copyMark(printedAt) : null);
  }

  async #record(tx: Tx, actor: RxActor, row: DocumentRow, commandId: string): Promise<PrintRow> {
    const { tenantId, userId, at } = actor;
    const mark = await this.#markNow(tx, actor, row);
    const print = await insertPrint(tx, {
      tenantId,
      documentId: row.id,
      commandId,
      mark,
      printedBy: userId,
      printedAt: at,
    });
    await auditRx(tx, actor, 'clinical.document_printed', row.id, {
      patientId: row.patientId,
      kind: row.kind,
      mark,
    });
    const { branchId } = row;
    // The desk hears of its own papers alone.
    if (row.kind !== 'dental_consent') {
      await signal(tx, tenantId, branchId, { kind: 'clinical.documents', branchId });
    }
    return print;
  }

  async #markNow(tx: Tx, { userId, at }: RxActor, row: DocumentRow): Promise<PrintMarkName> {
    if (row.state === 'cancelled') return 'cancelled';
    const first = await firstPrint(tx, row.id);
    if (!first) return 'original';
    const jammed = first.printedBy === userId && at.getTime() - first.printedAt.getTime() <= JAM_MS;
    return jammed ? 'original' : 'copy';
  }

  /** The PDF kept, opened from the chart; of a cancelled document or an ended offer one made now. */
  async file(who: ClinicalWho, id: string, requestId: string): Promise<PdfFile> {
    const { scope } = who;
    if (!this.#downloads.take(scope)) throw new ApiError(429, 'rate_limited');
    this.pdfs.nudge(scope);
    const { row, page, fileId } = await auditedRead(this.tenants, who, async (tx) => {
      const row = await findDocument(tx, id);
      assertKind(who, 'clinical.documents.print', row);
      if (!row || !(await readsInChart(tx, who, row))) throw new NotFoundException();
      const desk = row.kind === 'dental_offer' && opensOffers(who, row.branchId);
      if (!desk && !mayPrintIn(who, row.branchId)) throw new ApiError(403, 'forbidden');
      const mark = await endedMark(tx, this, row);
      const fileId = mark ? null : ((await pdfsOf(tx, [id])).get(id) ?? null);
      // Nothing was opened, so no row says so.
      if (!mark && fileId === null) throw new ApiError(409, 'copy_pending');
      const page = await pageOf(tx, row, mark);
      const opened = documentOpenedRow(who, row.patientId, id, requestId, 'file');
      return { answer: { row, page, fileId }, row: opened };
    });
    const name = `${row.kind.replaceAll('_', '-')}-${numberOf(row)}.pdf`;
    if (fileId !== null) return { name, bytes: (await this.files.kept(scope, fileId)).bytes };
    const images = await this.pictures.forPaper(scope, picturesOf(row, page));
    return { name, bytes: await this.renderer.render(page, images) };
  }
}
