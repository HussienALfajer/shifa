// The rows of uploads and stored files (slice A-07-08): every statement of the module, in the
// caller's transaction. Never holds one open across a call to Garage.
import { FILE_RULES, type UploadedFile } from '@shifa/contracts';
import {
  type StoredPurposeName,
  storedFile,
  type Tx,
  tenantStorage,
  uploadSession,
  XLSX_TYPE,
} from '@shifa/db';
import type { FileRef, TenantBucket, WrappedKey } from '@shifa/storage';
import { and, asc, eq, exists, gt, inArray, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';

export type UploadRow = typeof uploadSession.$inferSelect;
export type FileRow = typeof storedFile.$inferSelect;

/** How much may be on its way at once, beside the daily limit of a chart (FILE_RULES). */
export const UPLOAD_LIMITS = {
  /** Uploads a member starts in `windowMinutes`. */
  starts: 60,
  windowMinutes: 10,
  /** Bytes sent that nothing uses yet: a member's (ten files at once and more), and the clinic's. */
  memberOpenBytes: 15 * FILE_RULES.maxBytes,
  clinicOpenBytes: 60 * FILE_RULES.maxBytes,
} as const;

const HOUR_MS = 3_600_000;

export const refOf = (row: { tenantId: string; id: string }): FileRef => ({
  tenantId: row.tenantId,
  fileId: row.id,
});
export const keyOf = ({ keyId, wrappedKey }: UploadRow | FileRow): WrappedKey => ({
  keyId,
  wrapped: wrappedKey,
});
export const chunkCount = (row: UploadRow) => Math.ceil(row.size / FILE_RULES.chunkBytes);

/** The bucket's record; null until the clinic's first upload. */
export async function storageOf(tx: Tx) {
  const [row] = await tx.select().from(tenantStorage);
  return row ?? null;
}

export async function recordStorage(
  tx: Tx,
  tenantId: string,
  { bucket, accessKeyId, keyId }: TenantBucket,
  now: Date,
): Promise<void> {
  const state = { accessKeyId, keyId, provisionedAt: now };
  await tx
    .insert(tenantStorage)
    .values({ tenantId, bucket, ...state })
    .onConflictDoUpdate({ target: tenantStorage.tenantId, set: state });
}

/** Starts of the clinic run one at a time until commit, so the limits below hold. */
export async function lockStarts(tx: Tx, tenantId: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`uploads:${tenantId}`}, 0))`,
  );
}

const countsNow = (now: Date) =>
  or(
    eq(uploadSession.state, 'committed'),
    and(eq(uploadSession.state, 'open'), gt(uploadSession.expiresAt, now)),
  );

/** Attachments of the chart over the last 24 hours, those on their way too. */
export function attachmentsToday(tx: Tx, patientId: string, now: Date): Promise<number> {
  return tx.$count(
    uploadSession,
    and(
      eq(uploadSession.patientId, patientId),
      gt(uploadSession.createdAt, new Date(now.getTime() - 24 * HOUR_MS)),
      countsNow(now),
    ),
  );
}

/** Seconds until the member may start `size` more bytes, or null when they may now. */
export async function startsBlocked(
  tx: Tx,
  userId: string,
  size: number,
  now: Date,
): Promise<number | null> {
  const windowMs = UPLOAD_LIMITS.windowMinutes * 60_000;
  const recent = await tx
    .select({ at: uploadSession.createdAt })
    .from(uploadSession)
    .where(
      and(
        eq(uploadSession.createdBy, userId),
        gt(uploadSession.createdAt, new Date(now.getTime() - windowMs)),
      ),
    )
    .orderBy(asc(uploadSession.createdAt));
  const oldest = recent[0];
  if (oldest && recent.length >= UPLOAD_LIMITS.starts) {
    return Math.max(1, Math.ceil((oldest.at.getTime() + windowMs - now.getTime()) / 1000));
  }
  const unusedFile = tx
    .select({ id: storedFile.id })
    .from(storedFile)
    .where(and(eq(storedFile.id, uploadSession.id), isNull(storedFile.claimedAt)));
  const [open] = await tx
    .select({
      clinic: sql<string>`coalesce(sum(${uploadSession.size}), 0)`,
      mine: sql<string>`coalesce(sum(${uploadSession.size}) filter (where ${uploadSession.createdBy} = ${userId}), 0)`,
    })
    .from(uploadSession)
    .where(
      and(
        gt(uploadSession.expiresAt, now),
        or(
          eq(uploadSession.state, 'open'),
          and(eq(uploadSession.state, 'committed'), exists(unusedFile)),
        ),
      ),
    );
  const full =
    Number(open?.clinic) + size > UPLOAD_LIMITS.clinicOpenBytes ||
    Number(open?.mine) + size > UPLOAD_LIMITS.memberOpenBytes;
  // They end by their use, a cancel or their expiry: worth another try soon.
  return full ? 60 : null;
}

export async function insertUpload(tx: Tx, row: typeof uploadSession.$inferInsert): Promise<void> {
  await tx.insert(uploadSession).values(row);
}

/** The member's own upload; nobody else's is ever found. */
export async function ownUpload(
  tx: Tx,
  userId: string,
  id: string,
  { lock = false }: { lock?: boolean } = {},
): Promise<UploadRow | null> {
  const query = tx
    .select()
    .from(uploadSession)
    .where(and(eq(uploadSession.id, id), eq(uploadSession.createdBy, userId)));
  const [row] = await (lock ? query.for('update') : query);
  return row ?? null;
}

/** Whether the chunk at `offset` was the next one, and is now counted. */
export async function advance(
  tx: Tx,
  id: string,
  offset: number,
  length: number,
): Promise<boolean> {
  const done = await tx
    .update(uploadSession)
    .set({ received: offset + length })
    .where(
      and(
        eq(uploadSession.id, id),
        eq(uploadSession.state, 'open'),
        eq(uploadSession.received, offset),
      ),
    )
    .returning({ id: uploadSession.id });
  return done.length === 1;
}

export async function endUpload(
  tx: Tx,
  id: string,
  state: 'committed' | 'cancelled',
): Promise<void> {
  await tx.update(uploadSession).set({ state }).where(eq(uploadSession.id, id));
}

export async function insertFile(tx: Tx, row: typeof storedFile.$inferInsert): Promise<FileRow> {
  const [file] = await tx.insert(storedFile).values(row).returning();
  if (!file) throw new Error('the stored file was not written');
  return file;
}

export async function findFile(tx: Tx, id: string): Promise<FileRow | null> {
  const [row] = await tx.select().from(storedFile).where(eq(storedFile.id, id));
  return row ?? null;
}

export async function findFiles(tx: Tx, ids: readonly string[]): Promise<FileRow[]> {
  if (ids.length === 0) return [];
  return tx
    .select()
    .from(storedFile)
    .where(inArray(storedFile.id, [...ids]));
}

/** The files in use of these purposes after `after`, by id: up to `batch` (the full export). */
export function usedFiles(
  tx: Tx,
  purposes: readonly StoredPurposeName[],
  after: string | null,
  batch: number,
): Promise<FileRow[]> {
  return tx
    .select()
    .from(storedFile)
    .where(
      and(
        inArray(storedFile.purpose, [...purposes]),
        isNotNull(storedFile.claimedAt),
        after === null ? undefined : gt(storedFile.id, after),
      ),
    )
    .orderBy(asc(storedFile.id))
    .limit(batch);
}

/** Removes a file nothing uses: false when something does (or it is gone). */
export async function dropUnclaimed(tx: Tx, id: string): Promise<boolean> {
  const gone = await tx
    .delete(storedFile)
    .where(and(eq(storedFile.id, id), isNull(storedFile.claimedAt)))
    .returning({ id: storedFile.id });
  return gone.length === 1;
}

/** What a file is taken for: an attachment names the chart the upload was started for. */
export type FileUse =
  | { purpose: 'attachment'; patientId: string }
  | { purpose: 'expense_photo' | 'logo' | 'signature' | 'stamp' };

/** Takes the member's own file for `use`, once; null when there is none to take. */
export async function takeFile(
  tx: Tx,
  { id, userId, use, at }: { id: string; userId: string; use: FileUse; at: Date },
): Promise<FileRow | null> {
  // The upload stays as long as its file is not taken, and follows its chart into a merge.
  const itsUpload = tx
    .select({ id: uploadSession.id })
    .from(uploadSession)
    .where(
      and(
        eq(uploadSession.id, id),
        use.purpose === 'attachment'
          ? eq(uploadSession.patientId, use.patientId)
          : isNull(uploadSession.patientId),
      ),
    );
  const [row] = await tx
    .update(storedFile)
    .set({ claimedAt: at })
    .where(
      and(
        eq(storedFile.id, id),
        eq(storedFile.createdBy, userId),
        eq(storedFile.purpose, use.purpose),
        isNull(storedFile.claimedAt),
        exists(itsUpload),
      ),
    )
    .returning();
  return row ?? null;
}

/**
 * Marks up to `limit` uploads past their time as over, removing the row of a file nothing took, so
 * no key to it is left. Rows another process holds are skipped; those marked before (an earlier
 * run stopped by Garage) come again.
 */
export async function expireUploads(
  tx: Tx,
  now: Date,
  limit: number,
): Promise<{ row: UploadRow; fileKept: boolean }[]> {
  const rows = await tx
    .select()
    .from(uploadSession)
    .where(lte(uploadSession.expiresAt, now))
    .orderBy(asc(uploadSession.expiresAt))
    .limit(limit)
    .for('update', { skipLocked: true });
  const out: { row: UploadRow; fileKept: boolean }[] = [];
  for (const row of rows) {
    await dropUnclaimed(tx, row.id);
    const kept = await tx.$count(
      storedFile,
      and(eq(storedFile.id, row.id), isNotNull(storedFile.claimedAt)),
    );
    if (row.state !== 'expired') {
      await tx.update(uploadSession).set({ state: 'expired' }).where(eq(uploadSession.id, row.id));
    }
    out.push({ row, fileKept: kept === 1 });
  }
  return out;
}

export async function deleteUpload(tx: Tx, id: string): Promise<void> {
  await tx.delete(uploadSession).where(eq(uploadSession.id, id));
}

export function fileView(row: FileRow): UploadedFile {
  // A report is never an attachment, an expense's photo or a print's picture.
  if (row.mime === XLSX_TYPE) throw new Error('a report is not an uploaded file');
  return {
    fileId: row.id,
    mime: row.mime,
    size: row.size,
    pages: row.pages,
    width: row.width,
    height: row.height,
    hasThumbnail: row.thumbnail,
  };
}
