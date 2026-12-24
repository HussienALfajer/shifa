// What the clinic's full export needs of the storage (spec A-12 criteria 36–39; A-12-04): the clinic's
// files to copy into the archive, and the archive's own parts. A part is stored as pieces of 4 MiB,
// each sealed as every object is (ADR-0054) under the part's own key, so it is made without a disk or
// a whole part in memory, and a range of it is read without the rest.
// The exports module decides who; nothing here is reached by a link of `/files/content`.
import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { Inject, Injectable } from '@nestjs/common';
import type { StoredPurposeName, Tx } from '@shifa/db';
import type { RequestScope } from '../../access/index.ts';
import { ClinicStorage } from './clinic-storage.ts';
import { Openings } from './openings.ts';
import { type FileRow, keyOf, refOf, usedFiles } from './upload-store.ts';

export const EXPORT_PIECE = {
  bytes: 4 * 1024 * 1024,
  /** Of a part: 197,132,288 bytes, under the 200 MB an archive's part may have. */
  perPart: 47,
} as const;

/** What a part's row keeps of its key. */
export interface ExportPartKey {
  readonly id: string;
  readonly keyId: string;
  readonly wrappedKey: Buffer;
}

export type UsedFile = FileRow;

const pieceOf = (n: number): `export/${number}` => `export/${String(n) as `${number}`}`;

@Injectable()
export class ExportStorage {
  // A download manager opens a few ranges at once.
  readonly #openings = new Openings({ ofMember: 4, ofProcess: 40, idleMs: 180_000 });

  constructor(@Inject(ClinicStorage) private readonly clinics: ClinicStorage) {}

  get available(): boolean {
    return this.clinics.available;
  }

  /** The clinic's place is there and answers. */
  ready(scope: RequestScope): Promise<void> {
    return this.clinics.ensure(scope).then(() => this.#answers(scope));
  }

  async #answers(scope: RequestScope): Promise<void> {
    // Deleting what is not there asks the storage and changes nothing.
    await this.remove(scope, { id: randomUUID(), keyId: this.clinics.storage.currentKeyId }, 1);
  }

  /** The clinic's files in use of these purposes after `after`, by id: up to `batch`. */
  used(
    tx: Tx,
    purposes: readonly StoredPurposeName[],
    after: string | null,
    batch: number,
  ): Promise<UsedFile[]> {
    return usedFiles(tx, purposes, after, batch);
  }

  /** The name a file was sent with, which is personal data. */
  nameOf(row: UsedFile): string | null {
    return row.nameSealed && this.clinics.storage.openName(refOf(row), keyOf(row), row.nameSealed);
  }

  async read(scope: RequestScope, row: UsedFile): Promise<Buffer> {
    const parts = await this.clinics.parts(scope, row);
    return parts.read('original');
  }

  newPart(scope: RequestScope): ExportPartKey {
    const id = randomUUID();
    const { keyId, wrapped } = this.clinics.storage.newKey({
      tenantId: scope.tenantId,
      fileId: id,
    });
    return { id, keyId, wrappedKey: wrapped };
  }

  async write(scope: RequestScope, part: ExportPartKey, n: number, bytes: Buffer): Promise<void> {
    const parts = await this.clinics.keyed(scope, part);
    await parts.write(pieceOf(n), bytes);
  }

  /** A token for the person of `scope`, for five minutes. The caller has checked and audited. */
  sign(scope: RequestScope, partId: string, now: Date): { token: string; expiresAt: Date } {
    const claims = { tenantId: scope.tenantId, fileId: partId, userId: scope.userId };
    return this.clinics.storage.signLink(claims, now);
  }

  /** The part a token names, when it was made for the person of `scope` and is not over. */
  signedPart(scope: RequestScope, token: string, now: Date): string | null {
    const claims = this.clinics.storage.readLink(token, now);
    if (claims?.tenantId !== scope.tenantId || claims.userId !== scope.userId) return null;
    return claims.fileId;
  }

  /** The bytes `from` to `to` (both in it) of a part, as a stream. */
  open(
    scope: RequestScope,
    part: ExportPartKey,
    { from, to }: { from: number; to: number },
  ): Promise<Readable> {
    const { clinics } = this;
    async function* pieces(signal: AbortSignal): AsyncGenerator<Buffer> {
      const parts = await clinics.keyed(scope, part);
      let at = from;
      while (at <= to) {
        const n = Math.floor(at / EXPORT_PIECE.bytes);
        let start = n * EXPORT_PIECE.bytes;
        for await (const bytes of parts.stream(pieceOf(n), signal)) {
          const end = start + bytes.length;
          if (end > at && start <= to) {
            yield bytes.subarray(at - start, Math.min(bytes.length, to + 1 - start));
            at = Math.min(end, to + 1);
            if (at > to) return;
          }
          start = end;
        }
        if (at < (n + 1) * EXPORT_PIECE.bytes) throw new Error('a piece of an export is short');
      }
    }
    return this.#openings.open(`${scope.tenantId}/${scope.userId}`, pieces);
  }

  /** Removes the pieces of a part; those never written are no error. */
  async remove(
    scope: RequestScope,
    part: Pick<ExportPartKey, 'id' | 'keyId'>,
    pieces: number = EXPORT_PIECE.perPart,
  ): Promise<void> {
    // The key opens nothing here: removing needs only the clinic's access.
    const parts = await this.clinics.keyed(scope, { ...part, wrappedKey: Buffer.alloc(0) });
    for (let n = 0; n < pieces; n += 1) await parts.remove(pieceOf(n));
  }
}
