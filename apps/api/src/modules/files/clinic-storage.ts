// The clinic's place in Garage (ADR-0035, ADR-0054): made on its first upload, and opened for one
// file at a time with that file's key. Without the STORAGE_* keys every use answers 503, and the rest
// of the API runs.
import { Inject, Injectable } from '@nestjs/common';
import { type FileStorage, ObjectMissingError, type StoredFileParts } from '@shifa/storage';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { type FileRow, recordStorage, refOf, storageOf, type UploadRow } from './upload-store.ts';

/** `FileStorage | null` (null: no file storage configured). */
export const FILE_STORAGE = Symbol('FILE_STORAGE');

@Injectable()
export class ClinicStorage {
  constructor(
    @Inject(FILE_STORAGE) private readonly configured: FileStorage | null,
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  get available(): boolean {
    return this.configured !== null;
  }

  get storage(): FileStorage {
    if (!this.configured) throw new ApiError(503, 'service_unavailable');
    return this.configured;
  }

  /** The clinic's bucket is there and its key is under the current root key. */
  async ensure(scope: RequestScope): Promise<void> {
    const { storage } = this;
    const known = await this.tenants.run(scope, storageOf);
    if (known?.keyId === storage.currentKeyId) return;
    const made = await storage.provision(scope.tenantId);
    await this.tenants.run(scope, (tx) =>
      recordStorage(tx, scope.tenantId, made, this.clock.now()),
    );
  }

  /** The stored parts of a file or of an upload on its way. */
  parts(scope: RequestScope, row: UploadRow | FileRow): Promise<StoredFileParts> {
    return this.keyed(scope, row);
  }

  /** What is stored for `id` of the clinic of `scope`, under the key beside it. */
  async keyed(
    scope: RequestScope,
    { id, keyId, wrappedKey }: { id: string; keyId: string; wrappedKey: Buffer },
  ): Promise<StoredFileParts> {
    const { storage } = this;
    const known = await this.tenants.run(scope, storageOf);
    if (!known) throw new ObjectMissingError('the clinic has no bucket');
    const file = refOf({ tenantId: scope.tenantId, id });
    return storage.file(file, { keyId, wrapped: wrappedKey }, known.keyId);
  }
}
