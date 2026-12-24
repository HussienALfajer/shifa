// Sending a paper (spec A-11a criterion 1; the upload protocol of A-07, `files/uploads.service.ts`,
// in routes of its own because a paper is no clinic's file). A chunk is stored first and counted
// after, at the server's offset only; a commit joins the chunks, compares the hash, finds the type
// by content and opens a PDF once, and may be repeated. No transaction is open while Garage is
// called. No route gives the bytes back to the doctor.
import { createHash, randomUUID } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  FILE_RULES,
  FileType,
  type StartPaperRequest,
  type Upload,
  type UploadOffset,
  VERIFICATION_RULES,
  type VerificationState,
} from '@shifa/contracts';
import { auditEvent, type Tx, verificationPaper } from '@shifa/db';
import { ObjectMissingError, type StoredFileParts } from '@shifa/storage';
import { and, eq } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { chunkPart, Turns } from '../files/index.ts';
import { assertOpen, MyVerificationService } from './my-verification.service.ts';
import { paperOf } from './paper-image.ts';
import { PaperStorage } from './paper-storage.ts';
import {
  advance,
  heldOf,
  lockVerification,
  ofKind,
  ownPaper,
  type PaperRow,
  replacePapers,
  startsSince,
} from './paper-store.ts';

const HOUR = 3_600_000;
/** An upload not finished goes after a day; one never sent, after a month. */
const UPLOAD_MS = FILE_RULES.uploadHours * HOUR;
const READY_MS = 30 * 24 * HOUR;
/** Papers one doctor may start in an hour. */
const STARTS = 30;
/** A commit holds the whole file in memory. */
const COMMITS_AT_ONCE = 2;
const COMMITS_WAITING = 6;

const mismatch = (row: PaperRow) => {
  const error = new ApiError(409, 'offset_mismatch');
  error.figures = { offset: row.received };
  return error;
};

/** The names of a paper's chunks, whether or not each was sent. */
export const paperChunks = ({ size }: Pick<PaperRow, 'size'>) =>
  Array.from({ length: Math.ceil(size / FILE_RULES.chunkBytes) }, (_, i) => chunkPart(i));

@Injectable()
export class PapersService {
  readonly #commits = new Turns(COMMITS_AT_ONCE, COMMITS_WAITING);

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(PaperStorage) private readonly storage: PaperStorage,
    @Inject(MyVerificationService) private readonly mine: MyVerificationService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async start(scope: RequestScope, request: StartPaperRequest): Promise<Upload> {
    const { kind, size, sha256 } = request;
    if (size > VERIFICATION_RULES.paperMaxBytes) {
      const error = new ApiError(400, 'file_too_large');
      error.figures = { maxBytes: VERIFICATION_RULES.paperMaxBytes };
      throw error;
    }
    const mime = FileType.safeParse(request.type.toLowerCase());
    if (!mime.success) throw new ApiError(400, 'unsupported_type');
    const id = randomUUID();
    const key = this.storage.newKey(id);
    await this.storage.ensure();
    const now = this.clock.now();
    const row = {
      id,
      userId: scope.userId,
      kind,
      mime: mime.data,
      size,
      sha256,
      keyId: key.keyId,
      wrappedKey: key.wrapped,
      createdAt: now,
      deleteAfter: new Date(now.getTime() + UPLOAD_MS),
    };
    await this.tenants.run(scope, async (tx) => {
      await lockVerification(tx, scope.userId);
      const held = await heldOf(tx, scope.userId);
      assertOpen(held);
      const recent = await startsSince(tx, scope.userId, new Date(now.getTime() - HOUR));
      const [first] = recent;
      if (first && recent.length >= STARTS) {
        const error = new ApiError(429, 'upload_rate_limited');
        const wait = first.getTime() + HOUR - now.getTime();
        error.retryAfterSeconds = Math.max(1, Math.ceil(wait / 1000));
        throw error;
      }
      await replacePapers(tx, ofKind(held.papers, kind, 'uploading', 'ready'), now);
      await tx.insert(verificationPaper).values(row);
    });
    return {
      uploadId: id,
      size,
      chunkSize: FILE_RULES.chunkBytes,
      offset: 0,
      expiresAt: row.deleteAfter.toISOString(),
    };
  }

  async chunk(
    scope: RequestScope,
    id: string,
    offset: number,
    bytes: Buffer,
  ): Promise<UploadOffset> {
    const row = await this.tenants.run(scope, (tx) => this.#live(tx, scope, id));
    if (row.state !== 'uploading' || offset !== row.received) throw mismatch(row);
    if (bytes.length !== Math.min(FILE_RULES.chunkBytes, row.size - offset)) {
      throw new RequestValidationError([{ path: 'body', code: 'custom', reason: 'chunk_size' }]);
    }
    const parts = await this.storage.parts(row);
    await parts.write(chunkPart(offset / FILE_RULES.chunkBytes), bytes);
    const counted = await this.tenants.run(scope, (tx) => advance(tx, id, offset, bytes.length));
    // Another request was first, or the paper was replaced meanwhile: its row still names the parts.
    if (!counted) throw mismatch(await this.tenants.run(scope, (tx) => this.#live(tx, scope, id)));
    return { offset: offset + bytes.length };
  }

  commit(scope: RequestScope, id: string, requestId: string): Promise<VerificationState> {
    return this.#commits.take(scope.userId, () => this.#commit(scope, id, requestId));
  }

  async #commit(scope: RequestScope, id: string, requestId: string): Promise<VerificationState> {
    const row = await this.tenants.run(scope, (tx) => this.#live(tx, scope, id));
    if (row.state !== 'uploading') return this.mine.read(scope);
    if (row.received < row.size) throw mismatch(row);
    const parts = await this.storage.parts(row);
    const bytes = await joined(parts, row);
    if (bytes === null) {
      // Its chunks are gone: a commit beside this one kept the paper, or it was replaced.
      const now = await this.tenants.run(scope, (tx) => this.#live(tx, scope, id));
      if (now.state === 'uploading') throw new NotFoundException();
      return this.mine.read(scope);
    }
    if (createHash('sha256').update(bytes).digest('hex') !== row.sha256) {
      return this.#giveUp(scope, row, 'checksum_mismatch');
    }
    const found = await paperOf(bytes);
    if (!found) return this.#giveUp(scope, row, 'unsupported_type');
    await parts.write('original', bytes);
    const kept = await this.tenants.run(scope, async (tx) => {
      const now = this.clock.now();
      const done = await tx
        .update(verificationPaper)
        .set({
          state: 'ready',
          mime: found.mime,
          pages: found.pages,
          uploadedAt: now,
          deleteAfter: new Date(now.getTime() + READY_MS),
        })
        .where(and(eq(verificationPaper.id, id), eq(verificationPaper.state, 'uploading')))
        .returning({ id: verificationPaper.id });
      if (done.length === 0) return false;
      await tx.insert(auditEvent).values({
        tenantId: scope.tenantId,
        actorId: scope.userId,
        targetId: id,
        event: 'verification.paper_added',
        requestId,
        data: { kind: row.kind },
      });
      return true;
    });
    if (kept) await parts.remove(...paperChunks(row));
    else await this.tenants.run(scope, (tx) => this.#live(tx, scope, id));
    return this.mine.read(scope);
  }

  /** The doctor's paper while it may go on: 404 when it is not theirs or replaced, 410 past its time. */
  async #live(tx: Tx, scope: RequestScope, id: string): Promise<PaperRow> {
    const row = await ownPaper(tx, scope.userId, id);
    if (!row) throw new NotFoundException();
    const over = row.deletedAt !== null || (row.deleteAfter && row.deleteAfter <= this.clock.now());
    if (row.state === 'uploading' && over) throw new ApiError(410, 'upload_expired');
    return row;
  }

  /** What arrived is no paper the platform can look at: it is over, and its bytes go. */
  async #giveUp(
    scope: RequestScope,
    row: PaperRow,
    code: 'checksum_mismatch' | 'unsupported_type',
  ): Promise<never> {
    await this.tenants.run(scope, async (tx) => {
      const held = await ownPaper(tx, scope.userId, row.id);
      if (held?.state === 'uploading') await replacePapers(tx, [held], this.clock.now());
    });
    throw new ApiError(400, code);
  }
}

/** The whole file, or null when a chunk is gone. */
async function joined(parts: StoredFileParts, row: PaperRow): Promise<Buffer | null> {
  try {
    return Buffer.concat(await Promise.all(paperChunks(row).map((name) => parts.read(name))));
  } catch (err) {
    if (err instanceof ObjectMissingError) return null;
    throw err;
  }
}
