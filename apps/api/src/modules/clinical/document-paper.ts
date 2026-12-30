// An issued document as a page to print (spec A-08 criteria 22, 24, 25, 30; slice A-08-04): what was
// frozen, the mark at its head and its pictures, which are read outside any transaction. A document
// that prints no picture never asks the file store for one.
import { Inject, Injectable, Logger } from '@nestjs/common';
import { Frozen, type PageData, type PageImages } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { RequestScope } from '../../access/index.ts';
import { describeError } from '../../platform/errors.ts';
import { type PrintPurpose, StoredFiles } from '../files/index.ts';
import type { Signer } from '../print/index.ts';
import { appointmentBranch } from '../scheduling/index.ts';
import { type DocumentRow, numberOf, numberOfDocument } from './documents-store.ts';

export async function branchZone(tx: Tx, branchId: string): Promise<string> {
  const branch = await appointmentBranch(tx, branchId);
  if (!branch) throw new Error('a document without its branch');
  return branch.timeZone;
}

/** What a mark leaves out. */
export const NO_MARK = { printedAt: null, cancelledAt: null, withdrawnOn: null } as const;

/** «ملغاة» with its time, on every page of a cancelled document; null while it stands. */
export const cancelledMark = ({ cancelledAt }: DocumentRow): PageData['mark'] =>
  cancelledAt === null
    ? null
    : { ...NO_MARK, kind: 'cancelled', cancelledAt: cancelledAt.toISOString() };

export const copyMark = (printedAt: Date): PageData['mark'] => ({
  ...NO_MARK,
  kind: 'copy',
  printedAt: printedAt.toISOString(),
});

export async function pageOf(tx: Tx, row: DocumentRow, mark: PageData['mark']): Promise<PageData> {
  return {
    ...Frozen.parse(row.content),
    number: numberOf(row),
    replacesNumber:
      row.replacesDocumentId === null ? null : await numberOfDocument(tx, row.replacesDocumentId),
    mark,
    timeZone: await branchZone(tx, row.branchId),
  };
}

interface Picture {
  readonly fileId: string;
  readonly clean: boolean;
}
/** The files a page prints; null where it prints none. */
export type Pictures = Readonly<Record<PrintPurpose, Picture | null>>;

type Head = Pick<Frozen, 'clinic' | 'layout'>;

/** The logo of a page: none on paper printed beforehand, or where the layout has none. */
export const logoOn = ({ clinic, layout }: Head): Picture | null =>
  clinic.logo === null || layout.header !== 'system' || layout.logo === 'none'
    ? null
    : { fileId: clinic.logo.fileId, clean: false };

/** As issued. */
export const picturesOf = (row: DocumentRow, page: Head): Pictures => ({
  logo: logoOn(page),
  signature:
    row.signatureFileId === null
      ? null
      : { fileId: row.signatureFileId, clean: row.signatureClean ?? true },
  stamp:
    row.stampFileId === null ? null : { fileId: row.stampFileId, clean: row.stampClean ?? true },
});

/** As they would be issued now by `signer`. */
export const picturesNow = (
  page: Head & Pick<Frozen, 'signing' | 'stamped'>,
  signer: Signer,
): Pictures => ({
  logo: logoOn(page),
  signature: page.signing === 'image' ? signer.signature : null,
  stamp: page.stamped ? signer.stamp : null,
});

@Injectable()
export class DocumentPictures {
  readonly #log = new Logger('Documents');

  constructor(@Inject(StoredFiles) private readonly files: StoredFiles) {}

  /** For a paper: every picture it prints, or 503. */
  forPaper(scope: RequestScope, pictures: Pictures): Promise<PageImages> {
    return this.#read(scope, pictures, false);
  }

  async #read(
    scope: RequestScope,
    { logo, signature, stamp }: Pictures,
    screen: boolean,
  ): Promise<PageImages> {
    const read = (purpose: PrintPurpose, picture: Picture | null) =>
      picture === null
        ? null
        : this.files.onPage(scope, picture.fileId, purpose, { clean: picture.clean, screen });
    const [l, s, t] = await Promise.all([
      read('logo', logo),
      read('signature', signature),
      read('stamp', stamp),
    ]);
    return { logo: l, signature: s, stamp: t };
  }

  /**
   * For a screen: null when they cannot be read. The signature and the stamp are small and on white:
   * who reads a document may not have the right to print it. A support session is sent neither.
   */
  async forScreen(scope: RequestScope, pictures: Pictures): Promise<PageImages | null> {
    const sent =
      scope.readOnly === true ? { logo: pictures.logo, signature: null, stamp: null } : pictures;
    try {
      return await this.#read(scope, sent, true);
    } catch (err) {
      this.#log.warn({ err: describeError(err), tenantId: scope.tenantId }, 'no pictures');
      return null;
    }
  }
}
