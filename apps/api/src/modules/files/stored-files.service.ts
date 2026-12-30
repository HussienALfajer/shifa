// Stored files for the modules that use them (attachments in A-07-09, an expense's photo), and the
// link that opens one (spec A-07 criterion 24; ADR-0054).
// The using module decides who may open a file and writes its audit row, then asks for `link()`: it
// names the file and the person, lasts five minutes, and opens only in that person's session of the
// same clinic. `take()` runs in the using module's transaction, so a file belongs to exactly one use.
import { createHash, randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { FileLink, FileType, UploadedFile } from '@shifa/contracts';
import type { StoredPurposeName, StoredTypeName, Tx } from '@shifa/db';
import {
  PermissionCheck,
  type PermissionKey,
  type Principal,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ClinicStorage } from './clinic-storage.ts';
import { type Inspected, inspect } from './inspect.ts';
import { Openings } from './openings.ts';
import { pageImage, screenImage } from './print-image.ts';
import {
  attachmentsToday,
  dropUnclaimed,
  type FileRow,
  type FileUse,
  fileView,
  findFile,
  findFiles,
  insertFile,
  keyOf,
  refOf,
  takeFile,
} from './upload-store.ts';

export interface FileBytes {
  bytes: Buffer;
  mime: StoredTypeName;
}

/** A file with the name it was sent with, which is personal data: into an answer's body only. */
export interface NamedFile extends UploadedFile {
  fileName: string | null;
}

export interface FileHead {
  mime: FileType;
  sha256: string;
  bytes: number;
}

/** A file on its way to its reader. */
export interface OpenFile {
  stream: Readable;
  size: number;
  mime: StoredTypeName;
}

/** A thumbnail is always a JPEG (inspect.ts). */
const THUMBNAIL_TYPE: FileType = 'image/jpeg';

/** What a printed page shows of a file: 300 dots an inch at its size on paper (A-08-04). */
const PAGE_PX = { logo: 360, signature: 710, stamp: 360 } as const;
export type PrintPurpose = keyof typeof PAGE_PX;
/** On a screen, a third of that: enough to see which it is, too little to print another with. */
const SCREEN_PX = { signature: 240, stamp: 120 } as const;
/** Logos kept ready in memory: every receipt prints one. */
const LOGOS_READY = 200;

/** A PDF the API made of an issued document, to be kept with it (A-08-04). */
export interface MadePdf {
  readonly bytes: Buffer;
  /** Who issued the document. */
  readonly createdBy: string;
}

/** Of an accepted plan, or of a signed consent. */
export type SignaturePurpose = 'plan_signature' | 'consent_signature';

/** A report made into a file (A-12-03): never claimed, so that `discard` can remove it. */
export interface MadeReport extends MadePdf {
  readonly mime: StoredTypeName;
}

/** What opens a file of a purpose at all (any one); the using module decides about each file. */
const READERS: Readonly<Record<StoredPurposeName, readonly PermissionKey[]>> = {
  attachment: ['clinical.notes.view'],
  expense_photo: ['billing.cash.session', 'billing.cash.approve'],
  // Read by the routes of the print module alone (`printed`), never by a link.
  logo: [],
  signature: [],
  stamp: [],
  // The proof of an accepted plan (B-02-02): kept, and nothing reads it yet.
  plan_signature: [],
  // The same of a consent, printed on its own document alone (B-02-09).
  consent_signature: [],
  // Read by the clinical module's own route alone (`kept`), never by a link.
  document: [],
  // The reports module gives a link to its maker alone (A-12-03).
  report: ['reports.export'],
};

/** Rolls the row of a file nothing took back. */
class NotClaimed extends Error {}

@Injectable()
export class StoredFiles {
  readonly #openings = new Openings();
  readonly #logos = new Map<string, string>();

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
    @Inject(ClinicStorage) private readonly clinics: ClinicStorage,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Takes a file its own sender committed for `use` (that chart's), once; null otherwise. */
  async take(tx: Tx, scope: RequestScope, id: string, use: FileUse): Promise<UploadedFile | null> {
    const row = await takeFile(tx, { id, userId: scope.userId, use, at: this.clock.now() });
    return row && fileView(row);
  }

  /** These files with their names (null: none was sent), for a caller that has checked who asks. */
  async named(tx: Tx, ids: readonly string[]): Promise<Map<string, NamedFile>> {
    const out = new Map<string, NamedFile>();
    for (const row of await findFiles(tx, ids)) {
      const fileName =
        row.nameSealed && this.clinics.storage.openName(refOf(row), keyOf(row), row.nameSealed);
      out.set(row.id, { ...fileView(row), fileName });
    }
    return out;
  }

  /** What a reader checks the bytes of these files by, for a caller that has checked who asks. */
  async heads(tx: Tx, ids: readonly string[]): Promise<Map<string, FileHead>> {
    const rows = await findFiles(tx, ids);
    return new Map(
      rows.map((row) => {
        const { mime } = fileView(row);
        return [row.id, { mime, sha256: row.sha256, bytes: row.size }];
      }),
    );
  }

  /** The files sent to a chart in the last 24 hours, against `FILE_RULES.dailyLimit`. */
  sentToday(tx: Tx, patientId: string): Promise<number> {
    return attachmentsToday(tx, patientId, this.clock.now());
  }

  /** A link for the person of `scope`, relative to the API. The caller has checked and audited. */
  link(scope: RequestScope, fileId: string): FileLink {
    const claims = { tenantId: scope.tenantId, fileId, userId: scope.userId };
    const { token, expiresAt } = this.clinics.storage.signLink(claims, this.clock.now());
    return { url: `/files/content/${token}`, expiresAt: expiresAt.toISOString() };
  }

  /** The file of a link; the same 404 whatever is wrong with it, a role lost since included. */
  async content(scope: RequestScope, principal: Principal, token: string): Promise<OpenFile> {
    const claims = this.clinics.storage.readLink(token, this.clock.now());
    if (claims?.tenantId !== scope.tenantId || claims.userId !== scope.userId) {
      throw new NotFoundException();
    }
    const row = await this.#file(scope, claims.fileId);
    if (!READERS[row.purpose].some((key) => this.permissions.holds(principal, key))) {
      throw new NotFoundException();
    }
    const parts = await this.clinics.parts(scope, row);
    const stream = await this.#openings.open(`${scope.tenantId}/${scope.userId}`, (signal) =>
      parts.stream('original', signal),
    );
    return { stream, size: row.size, mime: row.mime };
  }

  /** An image's thumbnail, for a caller that has checked who asks; 404 for a PDF. */
  async thumbnail(scope: RequestScope, fileId: string): Promise<FileBytes> {
    const row = await this.#file(scope, fileId);
    if (!row.thumbnail) throw new NotFoundException();
    const parts = await this.clinics.parts(scope, row);
    return { bytes: await parts.read('thumbnail'), mime: THUMBNAIL_TYPE };
  }

  /**
   * A logo, a signature or a stamp, for a caller that has checked whose it is; `clean`: without its
   * paper. 404 when the file is of another purpose.
   */
  async printed(
    scope: RequestScope,
    fileId: string,
    purpose: PrintPurpose,
    { clean }: { clean: boolean },
  ): Promise<FileBytes> {
    const row = await this.#file(scope, fileId);
    // What signs a consent is the patient's hand, drawn here: it has no cleaned copy.
    const drawn = purpose === 'signature' && !clean && row.purpose === 'consent_signature';
    if (row.purpose !== purpose && !drawn) throw new NotFoundException();
    const parts = await this.clinics.parts(scope, row);
    const part = clean && purpose !== 'logo' ? 'cleaned' : 'original';
    return { bytes: await parts.read(part), mime: row.mime };
  }

  /** The same as a page prints it, inside the page's answer: a small PNG as a `data:` URL. */
  async onPage(
    scope: RequestScope,
    fileId: string,
    purpose: PrintPurpose,
    how: { clean: boolean; screen?: boolean },
  ): Promise<string> {
    const key = `${scope.tenantId}/${fileId}`;
    const ready = purpose === 'logo' ? this.#logos.get(key) : undefined;
    if (ready !== undefined) return ready;
    const { bytes } = await this.printed(scope, fileId, purpose, how);
    if (how.screen === true && purpose !== 'logo') return screenImage(bytes, SCREEN_PX[purpose]);
    const image = await pageImage(bytes, PAGE_PX[purpose]);
    if (purpose === 'logo') {
      const [oldest] = this.#logos.keys();
      if (this.#logos.size >= LOGOS_READY && oldest !== undefined) this.#logos.delete(oldest);
      this.#logos.set(key, image);
    }
    return image;
  }

  /**
   * Stores a PDF the API made, encrypted as every file, and gives it to `claim` in the transaction
   * that writes its row; false from `claim` (another process was first) leaves neither.
   */
  keep(
    scope: RequestScope,
    { bytes, createdBy }: MadePdf,
    claim: (tx: Tx, fileId: string) => Promise<boolean>,
  ): Promise<boolean> {
    const mime = 'application/pdf';
    const claimedAt = this.clock.now();
    return this.#keep(scope, { bytes, createdBy, mime, purpose: 'document', claimedAt }, claim);
  }

  /** The same of a report, which lasts until `discard`. */
  keepReport(
    scope: RequestScope,
    made: MadeReport,
    claim: (tx: Tx, fileId: string) => Promise<boolean>,
  ): Promise<boolean> {
    return this.#keep(scope, { ...made, purpose: 'report', claimedAt: null }, claim);
  }

  /** The same of a patient's signature the API drew (a PNG), the proof of what they accepted or signed. */
  async keepSignature(
    scope: RequestScope,
    { bytes, createdBy }: MadePdf,
    claim: (tx: Tx, fileId: string) => Promise<boolean>,
    purpose: SignaturePurpose = 'plan_signature',
  ): Promise<boolean> {
    const image = await inspect(bytes);
    if (image?.mime !== 'image/png') throw new Error('a signature that is no PNG');
    const claimedAt = this.clock.now();
    const kept = {
      bytes,
      createdBy,
      mime: image.mime,
      purpose,
      claimedAt,
    };
    return this.#keep(scope, kept, claim, image);
  }

  /** Whether files can be stored at all: false without the STORAGE_* keys. */
  get available(): boolean {
    return this.clinics.available;
  }

  /**
   * Removes a report's bytes, then its row, once `release` let go of it in the same transaction.
   * The bytes go first: a run that Garage stops finds the row again.
   */
  async discard(
    scope: RequestScope,
    fileId: string,
    release: (tx: Tx) => Promise<void>,
  ): Promise<void> {
    const row = await this.tenants.run(scope, (tx) => findFile(tx, fileId));
    if (row?.purpose === 'report') {
      const parts = await this.clinics.parts(scope, row);
      await parts.remove('original');
    }
    await this.tenants.run(scope, async (tx) => {
      await release(tx);
      if (row?.purpose === 'report') await dropUnclaimed(tx, fileId);
    });
  }

  async #keep(
    scope: RequestScope,
    {
      bytes,
      createdBy,
      mime,
      purpose,
      claimedAt,
    }: MadeReport & {
      purpose: 'document' | 'report' | SignaturePurpose;
      claimedAt: Date | null;
    },
    claim: (tx: Tx, fileId: string) => Promise<boolean>,
    image: Pick<Inspected, 'width' | 'height' | 'thumbnail'> | null = null,
  ): Promise<boolean> {
    await this.clinics.ensure(scope);
    const id = randomUUID();
    const { keyId, wrapped } = this.clinics.storage.newKey({
      tenantId: scope.tenantId,
      fileId: id,
    });
    const row: FileRow = {
      tenantId: scope.tenantId,
      id,
      purpose,
      createdBy,
      mime,
      size: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      pages: null,
      width: image?.width ?? null,
      height: image?.height ?? null,
      thumbnail: image !== null,
      nameSealed: null,
      keyId,
      wrappedKey: wrapped,
      createdAt: this.clock.now(),
      claimedAt,
    };
    const parts = await this.clinics.parts(scope, row);
    await parts.write('original', bytes);
    if (image?.thumbnail) await parts.write('thumbnail', image.thumbnail);
    try {
      await this.tenants.run(scope, async (tx) => {
        await insertFile(tx, row);
        if (!(await claim(tx, id))) throw new NotClaimed();
      });
      return true;
    } catch (err) {
      // On any other error the row may be there, its commit's answer lost: the object stays (without
      // its row nobody can read it).
      if (!(err instanceof NotClaimed)) throw err;
      await parts.remove('original', ...(image ? (['thumbnail'] as const) : []));
      return false;
    }
  }

  /** A PDF kept by `keep`, for a caller that has checked and audited who opens it. */
  kept(scope: RequestScope, fileId: string): Promise<FileBytes> {
    return this.#whole(scope, fileId, 'document');
  }

  /** An attachment for its own patient, for the same caller. */
  attached(scope: RequestScope, fileId: string): Promise<FileBytes> {
    return this.#whole(scope, fileId, 'attachment');
  }

  async #whole(
    scope: RequestScope,
    fileId: string,
    purpose: 'document' | 'attachment',
  ): Promise<FileBytes> {
    const row = await this.#file(scope, fileId);
    if (row.purpose !== purpose) throw new NotFoundException();
    const parts = await this.clinics.parts(scope, row);
    return { bytes: await parts.read('original'), mime: row.mime };
  }

  async #file(scope: RequestScope, id: string): Promise<FileRow> {
    const row = await this.tenants.run(scope, (tx) => findFile(tx, id));
    if (!row) throw new NotFoundException();
    return row;
  }
}
