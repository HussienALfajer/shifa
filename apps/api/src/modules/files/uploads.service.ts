// Sending a file (spec A-07 criterion 23; OD-231, OD-237; the screen contract's upload protocol).
// * Only the member who started an upload reaches it (404 to everyone else), and only for a purpose
//   their roles send files for.
// * A chunk is stored first and counted after, only at the offset the server is at: a chunk lost or
//   sent twice changes nothing, and after a cut the client goes on from `received`.
// * A commit joins the chunks, compares the hash, finds the type by content and stores the file. It
//   may be repeated or run twice at once: every run writes the same file, one writes the row.
// * No transaction is open while Garage is called.
import { createHash, randomUUID } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  FILE_RULES,
  type FilePurpose,
  FileType,
  PRINT_IMAGE_PURPOSES,
  SigningPreviews,
  type StartUploadRequest,
  type Upload,
  type UploadedFile,
  type UploadOffset,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { ObjectMissingError, type StoredFileParts } from '@shifa/storage';
import {
  PermissionCheck,
  type PermissionKey,
  type Principal,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { clinicRoles } from '../appointments/index.ts';
import { clinicalChart, holdChart } from '../patients/index.ts';
import { ClinicStorage } from './clinic-storage.ts';
import { type Inspected, inspect, sniff } from './inspect.ts';
import { printImage, signingImage } from './print-image.ts';
import { Turns } from './turns.ts';
import { chunkPart, chunkParts, FILE_PARTS, UploadCleaner } from './upload-cleaner.ts';
import {
  advance,
  attachmentsToday,
  dropUnclaimed,
  endUpload,
  fileView,
  findFile,
  insertFile,
  insertUpload,
  lockStarts,
  ownUpload,
  startsBlocked,
  type UploadRow,
} from './upload-store.ts';

/** Which of the member's permissions lets them send a file for a purpose (any one of them). */
const SENDERS: Readonly<Record<FilePurpose, readonly PermissionKey[]>> = {
  attachment: ['clinical.attachments.upload'],
  // An expense is entered in one's own session, or in another's by who approves them (A-06-05).
  expense_photo: ['billing.cash.session', 'billing.cash.approve'],
  // A-08-02: the letterhead is the owner's; a doctor signs for themselves alone.
  logo: ['clinic.settings.manage'],
  signature: ['clinical.notes.write'],
  stamp: ['clinical.notes.write'],
};

const isPrinted = (purpose: FilePurpose) => PRINT_IMAGE_PURPOSES.includes(purpose);
/** Cleaned of its paper, and shown both ways to the doctor who sends it. */
const signs = (purpose: FilePurpose) => purpose === 'signature' || purpose === 'stamp';

/** A commit holds the whole file in memory and decodes it: this many at once, the rest wait. */
const COMMITS_AT_ONCE = 2;
/** Of one clinic. */
const COMMITS_WAITING = 12;
/** Chunks read at once for a commit. */
const READS_AT_ONCE = 5;

const refuse = (status: number, code: ApiError['code'], figures?: ApiError['figures']) => {
  const error = new ApiError(status, code);
  if (figures) error.figures = figures;
  return error;
};

@Injectable()
export class UploadsService {
  readonly #commits = new Turns(COMMITS_AT_ONCE, COMMITS_WAITING);
  readonly #committing = new Map<string, Promise<UploadedFile>>();

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
    @Inject(ClinicStorage) private readonly clinics: ClinicStorage,
    @Inject(UploadCleaner) private readonly cleaner: UploadCleaner,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async start(
    scope: RequestScope,
    principal: Principal,
    request: StartUploadRequest,
  ): Promise<Upload> {
    const { purpose, patientId = null, size, sha256, fileName } = request;
    if (!SENDERS[purpose].some((key) => this.permissions.holds(principal, key))) {
      throw new ApiError(403, 'forbidden');
    }
    const printed = isPrinted(purpose);
    const maxBytes = printed ? FILE_RULES.printImageMaxBytes : FILE_RULES.maxBytes;
    if (size > maxBytes) throw refuse(400, 'file_too_large', { maxBytes });
    const declared = FileType.safeParse(request.declaredMime.toLowerCase());
    if (!declared.success || (printed && declared.data === 'application/pdf'))
      throw new ApiError(400, 'unsupported_type');
    const { storage } = this.clinics;
    // Asked first, so a chart the member may not name makes no bucket.
    if (patientId)
      await this.tenants.run(scope, (tx) => openChart(tx, scope, principal, patientId));
    await this.clinics.ensure(scope);

    const now = this.clock.now();
    const id = randomUUID();
    const file = { tenantId: scope.tenantId, fileId: id };
    const key = storage.newKey(file);
    const row = {
      tenantId: scope.tenantId,
      id,
      purpose,
      patientId,
      createdBy: scope.userId,
      declaredMime: declared.data,
      size,
      sha256,
      received: 0,
      nameSealed: fileName === undefined ? null : storage.sealName(file, key, fileName),
      keyId: key.keyId,
      wrappedKey: key.wrapped,
      createdAt: now,
      expiresAt: new Date(now.getTime() + FILE_RULES.uploadHours * 3_600_000),
    };
    await this.tenants.run(scope, async (tx) => {
      if (patientId) await openChart(tx, scope, principal, patientId);
      await lockStarts(tx, scope.tenantId);
      const wait = await startsBlocked(tx, scope.userId, size, now);
      if (wait !== null) {
        const error = new ApiError(429, 'upload_rate_limited');
        error.retryAfterSeconds = wait;
        throw error;
      }
      if (patientId && (await attachmentsToday(tx, patientId, now)) >= FILE_RULES.dailyLimit) {
        throw refuse(429, 'attachments_daily_limit', { dailyLimit: FILE_RULES.dailyLimit });
      }
      await insertUpload(tx, row);
    });
    this.cleaner.nudge(scope);
    return uploadView(row);
  }

  async status(scope: RequestScope, id: string): Promise<Upload> {
    return uploadView(await this.tenants.run(scope, (tx) => this.#live(tx, scope, id)));
  }

  async chunk(
    scope: RequestScope,
    id: string,
    offset: number,
    bytes: Buffer,
  ): Promise<UploadOffset> {
    const row = await this.tenants.run(scope, (tx) => this.#live(tx, scope, id));
    if (offset !== row.received) throw mismatch(row);
    if (bytes.length !== Math.min(FILE_RULES.chunkBytes, row.size - offset)) {
      throw new RequestValidationError([{ path: 'body', code: 'custom', reason: 'chunk_size' }]);
    }
    const parts = await this.clinics.parts(scope, row);
    const part = chunkPart(offset / FILE_RULES.chunkBytes);
    await parts.write(part, bytes);
    const counted = await this.tenants.run(scope, (tx) => advance(tx, id, offset, bytes.length));
    if (!counted) {
      // Another request was first, or the upload ended meanwhile and its chunks went before this one.
      const now = await this.tenants.run(scope, (tx) => ownUpload(tx, scope.userId, id));
      if (now?.state !== 'open') await parts.remove(part);
      throw mismatch(await this.tenants.run(scope, (tx) => this.#live(tx, scope, id)));
    }
    return { offset: offset + bytes.length };
  }

  /** A commit asked for again while it runs is the same one: it costs no second place. */
  commit(scope: RequestScope, id: string): Promise<UploadedFile> {
    const which = `${scope.tenantId}/${scope.userId}/${id}`;
    const same = this.#committing.get(which);
    if (same) return same;
    const run = this.#commits
      .take(scope.tenantId, () => this.#commit(scope, id))
      .finally(() => {
        this.#committing.delete(which);
      });
    this.#committing.set(which, run);
    return run;
  }

  async #commit(scope: RequestScope, id: string): Promise<UploadedFile> {
    const row = await this.tenants.run(scope, async (tx) => {
      const live = await this.#live(tx, scope, id);
      if (live.received < live.size) throw mismatch(live);
      return live;
    });
    if (row.state === 'committed') return this.#stored(scope, id);
    const parts = await this.clinics.parts(scope, row);
    let bytes: Buffer;
    try {
      bytes = await joined(parts, row);
    } catch (err) {
      // Its chunks are gone: a commit beside this one stored the file, or the upload was given up.
      if (err instanceof ObjectMissingError) return this.#stored(scope, id);
      throw err;
    }
    if (createHash('sha256').update(bytes).digest('hex') !== row.sha256) {
      return this.#giveUp(scope, row, parts, 'checksum_mismatch');
    }
    const found = await inspect(bytes);
    if (found?.mime !== row.declaredMime) {
      // The type is one of ours, and only the picture is broken: said apart where it is printed.
      const broken = isPrinted(row.purpose) && sniff(bytes) === row.declaredMime;
      return this.#giveUp(scope, row, parts, broken ? 'file_unreadable' : 'unsupported_type');
    }
    const kept = isPrinted(row.purpose) ? await reencoded(bytes, found) : { ...found, bytes };
    if (!kept) return this.#giveUp(scope, row, parts, 'file_unreadable');
    await parts.write('original', kept.bytes);
    if (kept.thumbnail) await parts.write('thumbnail', kept.thumbnail);
    if (signs(row.purpose)) {
      const signing = await signingImage(kept.bytes);
      await parts.write('cleaned', signing.cleaned);
      await parts.write('previews', Buffer.from(JSON.stringify(signing.previews)));
    }
    const stored = await this.tenants.run(scope, (tx) => this.#record(tx, scope, row, kept));
    if (!stored) {
      // Given up while it was stored.
      await parts.remove(...FILE_PARTS, ...chunkParts(row));
      throw new NotFoundException();
    }
    await parts.remove(...chunkParts(row));
    return this.#shown(row, parts, stored);
  }

  /** The answer of a commit; of a signature or a stamp with what it looks like both ways. */
  async #shown(
    { purpose }: UploadRow,
    parts: StoredFileParts,
    file: UploadedFile,
  ): Promise<UploadedFile> {
    if (!signs(purpose)) return file;
    const previews = JSON.parse((await parts.read('previews')).toString()) as unknown;
    return { ...file, previews: SigningPreviews.parse(previews) };
  }

  /** Gives an upload up. A file something uses stays, and the upload with it. */
  async cancel(scope: RequestScope, id: string): Promise<void> {
    const { row, file } = await this.tenants.run(scope, async (tx) => {
      const held = await ownUpload(tx, scope.userId, id, { lock: true });
      if (!held || held.state === 'expired') throw new NotFoundException();
      // Again: whatever of it a removal cut short left behind.
      if (held.state === 'cancelled') return { row: held, file: true };
      const dropped = held.state === 'committed' && (await dropUnclaimed(tx, id));
      if (held.state === 'committed' && !dropped) return { row: null, file: false };
      await endUpload(tx, id, 'cancelled');
      return { row: held, file: dropped };
    });
    if (!row) return;
    const parts = await this.clinics.parts(scope, row);
    await parts.remove(...chunkParts(row), ...(file ? FILE_PARTS : []));
  }

  /** The member's upload while it may go on: 404 when it is not theirs or over, 410 past its time. */
  async #live(tx: Tx, scope: RequestScope, id: string): Promise<UploadRow> {
    const row = await ownUpload(tx, scope.userId, id);
    if (!row || row.state === 'cancelled') throw new NotFoundException();
    if (row.state === 'expired' || row.expiresAt <= this.clock.now()) {
      throw new ApiError(410, 'upload_expired');
    }
    return row;
  }

  async #stored(scope: RequestScope, id: string): Promise<UploadedFile> {
    const { row, file } = await this.tenants.run(scope, async (tx) => {
      const live = await this.#live(tx, scope, id);
      const held = live.state === 'committed' ? await findFile(tx, id) : null;
      if (!held) throw new NotFoundException();
      return { row: live, file: fileView(held) };
    });
    return signs(row.purpose) ? this.#shown(row, await this.clinics.parts(scope, row), file) : file;
  }

  /** The file's row, by whichever commit comes first; null when the upload is over. */
  async #record(
    tx: Tx,
    scope: RequestScope,
    { id, purpose, nameSealed, keyId, wrappedKey }: UploadRow,
    { bytes, mime, pages, width, height, thumbnail }: Kept,
  ): Promise<UploadedFile | null> {
    const held = await ownUpload(tx, scope.userId, id, { lock: true });
    // Asked whatever the upload's state, so a file already in use is never taken for one given up.
    const known = await findFile(tx, id);
    if (known) return fileView(known);
    if (held?.state !== 'open') return null;
    const file = await insertFile(tx, {
      tenantId: scope.tenantId,
      id,
      purpose,
      createdBy: scope.userId,
      mime,
      size: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      pages,
      width,
      height,
      thumbnail: thumbnail !== null,
      nameSealed,
      keyId,
      wrappedKey,
      createdAt: this.clock.now(),
    });
    await endUpload(tx, id, 'committed');
    return fileView(file);
  }

  /** What arrived is not a file the platform keeps: the upload is over and its chunks go. */
  async #giveUp(
    scope: RequestScope,
    row: UploadRow,
    parts: StoredFileParts,
    code: 'checksum_mismatch' | 'unsupported_type' | 'file_unreadable',
  ): Promise<never> {
    await this.tenants.run(scope, async (tx) => {
      const held = await ownUpload(tx, scope.userId, row.id, { lock: true });
      if (held?.state === 'open') await endUpload(tx, row.id, 'cancelled');
    });
    await parts.remove(...chunkParts(row));
    throw new ApiError(400, code);
  }
}

/** What is stored: the bytes as they came, or a printed picture's own. */
interface Kept extends Inspected {
  readonly bytes: Buffer;
}

async function reencoded(bytes: Buffer, { thumbnail }: Inspected): Promise<Kept | null> {
  const image = await printImage(bytes);
  return image && { ...image, mime: 'image/png', pages: null, thumbnail };
}

/** The chart an attachment is for: one the member sees, neither archived nor merged. */
async function openChart(
  tx: Tx,
  scope: RequestScope,
  principal: Principal,
  id: string,
): Promise<void> {
  await holdChart(tx, id);
  const chart = await clinicalChart(tx, scope, clinicRoles(principal), id);
  if (!chart) throw new NotFoundException();
  if (chart.state === 'merged') throw new ApiError(409, 'patient_merged');
  if (chart.state === 'archived') throw new ApiError(409, 'patient_archived');
}

const mismatch = (row: UploadRow) => refuse(409, 'offset_mismatch', { offset: row.received });

async function joined(parts: StoredFileParts, row: UploadRow): Promise<Buffer> {
  const names = chunkParts(row);
  const chunks: Buffer[] = [];
  for (let i = 0; i < names.length; i += READS_AT_ONCE) {
    const some = names.slice(i, i + READS_AT_ONCE);
    chunks.push(...(await Promise.all(some.map((name) => parts.read(name)))));
  }
  return Buffer.concat(chunks);
}

const uploadView = (row: Pick<UploadRow, 'id' | 'size' | 'received' | 'expiresAt'>): Upload => ({
  uploadId: row.id,
  size: row.size,
  chunkSize: FILE_RULES.chunkBytes,
  offset: row.received,
  expiresAt: row.expiresAt.toISOString(),
});
