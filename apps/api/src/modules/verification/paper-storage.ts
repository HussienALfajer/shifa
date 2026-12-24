// The platform's own place for doctors' papers (spec A-11a criteria 1, 5; ADR-0063): one bucket
// under the platform's key, reached by no clinic's module and in no clinic's export. Each paper has
// its own data key, wrapped on its row: without the row's key, what is left in Garage is unreadable.
// Without the STORAGE_* keys every use answers 503, and the rest of the API runs.
import { Inject, Injectable } from '@nestjs/common';
import type { FileStorage, StoredFileParts } from '@shifa/storage';
import { ApiError } from '../../platform/errors.ts';
import type { PaperRow } from './paper-store.ts';

/** `FileStorage | null` (null: no file storage configured). */
export const PAPER_FILE_STORAGE = Symbol('PAPER_FILE_STORAGE');
/** The name papers are kept and keyed under; no clinic has it, since a clinic's is a UUID. */
const PLATFORM = 'platform-papers';

@Injectable()
export class PaperStorage {
  #ready: Promise<unknown> | undefined;

  constructor(@Inject(PAPER_FILE_STORAGE) private readonly storage: FileStorage | null) {}

  get configured(): boolean {
    return this.storage !== null;
  }

  get #storage(): FileStorage {
    if (!this.storage) throw new ApiError(503, 'service_unavailable');
    return this.storage;
  }

  /** The bucket is there, once per process; a failed attempt is made again by the next use. */
  async ensure(): Promise<void> {
    this.#ready ??= this.#storage.provision(PLATFORM).catch((err: unknown) => {
      this.#ready = undefined;
      throw err;
    });
    await this.#ready;
  }

  newKey(id: string): { keyId: string; wrapped: Buffer } {
    return this.#storage.newKey({ tenantId: PLATFORM, fileId: id });
  }

  async parts(row: Pick<PaperRow, 'id' | 'keyId' | 'wrappedKey'>): Promise<StoredFileParts> {
    const storage = this.#storage;
    await this.ensure();
    // A deleted paper has no key left: its parts can be removed and never read.
    const wrapped = row.wrappedKey ?? Buffer.alloc(60);
    const file = { tenantId: PLATFORM, fileId: row.id };
    return storage.file(file, { keyId: row.keyId, wrapped }, storage.currentKeyId);
  }
}
