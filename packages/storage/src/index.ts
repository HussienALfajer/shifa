// @shifa/storage: the clinics' files in Garage, encrypted before they leave the API (ADR-0054).
// `FileStorage` is what the API uses: a clinic's bucket, and one file's parts sealed under that
// file's data key. Callers keep the wrapped key in the file's row and hand it back to read.
import { Bucket, GarageAdmin } from './garage.ts';
import { type FileRef, KeyRing, type WrappedKey } from './key-ring.ts';
import { type LinkClaims, readLink, signLink } from './link.ts';
import { type FilePart, open, openStream, seal } from './seal.ts';

export { ObjectMissingError, StorageUnavailableError } from './garage.ts';
export {
  type BucketCredentials,
  type FileRef,
  KeyRing,
  KeyRingError,
  type WrappedKey,
} from './key-ring.ts';
export { LINK_SECONDS, type LinkClaims } from './link.ts';
export { type FilePart, isSealed, SealError } from './seal.ts';

export interface StorageConfig {
  /** Garage's S3 API (internal). */
  s3Url: string;
  /** Garage's admin API v2 (internal) and a token for the four calls of `GarageAdmin`. */
  adminUrl: string;
  adminToken: string;
  /** `id:base64,…`: 256-bit root keys, the current one first. */
  rootKeys: string;
}

/** What `tenant_storage` records of a clinic's bucket: no secret. */
export interface TenantBucket {
  readonly bucket: string;
  readonly accessKeyId: string;
  /** The root key its Garage key is derived from. */
  readonly keyId: string;
}

/** Names of a clinic's buckets and objects: ids only. */
const bucketName = (tenantId: string) => `shifa-${tenantId}`;
function objectName(fileId: string, part: FilePart): string {
  if (part.startsWith('chunk/')) return `staging/${fileId}/${part.slice(6)}`;
  // A piece of a part of the clinic's full export (A-12-04), apart from the clinic's own files.
  if (part.startsWith('export/')) return `exports/${fileId}/${part.slice(7)}`;
  return `files/${fileId}/${part}`;
}

export class FileStorage {
  readonly #keys: KeyRing;
  readonly #admin: GarageAdmin;
  readonly #s3Url: string;

  constructor({ s3Url, adminUrl, adminToken, rootKeys }: StorageConfig) {
    this.#keys = KeyRing.parse(rootKeys);
    this.#admin = new GarageAdmin({ url: adminUrl, token: adminToken });
    this.#s3Url = s3Url;
  }

  /** The root key new files and buckets use. */
  get currentKeyId(): string {
    return this.#keys.currentId;
  }

  /** Makes the clinic's bucket and key where they are missing. */
  async provision(tenantId: string): Promise<TenantBucket> {
    const keyId = this.#keys.currentId;
    const bucket = bucketName(tenantId);
    const credentials = this.#keys.bucketCredentials(tenantId, keyId);
    await this.#admin.ensureBucket(bucket, credentials);
    return { bucket, accessKeyId: credentials.accessKeyId, keyId };
  }

  newKey(file: FileRef): WrappedKey {
    return this.#keys.newDataKey(file).wrapped;
  }

  rewrapKey(file: FileRef, old: WrappedKey): WrappedKey {
    return this.#keys.rewrapKey(file, old);
  }

  /** The parts of one file; `bucketKeyId` is `TenantBucket.keyId` of its clinic. */
  file(file: FileRef, key: WrappedKey, bucketKeyId: string): StoredFileParts {
    const credentials = this.#keys.bucketCredentials(file.tenantId, bucketKeyId);
    return new StoredFileParts(
      file,
      () => this.#keys.unwrap(file, key),
      new Bucket(this.#s3Url, bucketName(file.tenantId), credentials),
    );
  }

  /** The file's name for its row (never in Garage, a URL or a log). */
  sealName(file: FileRef, key: WrappedKey, name: string): Buffer {
    return seal(file, 'name', this.#keys.unwrap(file, key), Buffer.from(name, 'utf8'));
  }

  openName(file: FileRef, key: WrappedKey, sealed: Buffer): string {
    return open(file, 'name', this.#keys.unwrap(file, key), sealed).toString('utf8');
  }

  signLink(claims: LinkClaims, now: Date): { token: string; expiresAt: Date } {
    return signLink(this.#keys, claims, now);
  }

  readLink(token: string, now: Date): LinkClaims | null {
    return readLink(this.#keys, token, now);
  }
}

type BucketPart = Exclude<FilePart, 'name'>;

export class StoredFileParts {
  readonly #file: FileRef;
  readonly #dataKey: () => Buffer;
  readonly #bucket: Bucket;

  /** `dataKey` is asked for to write and read only: a file whose root key is gone can be removed. */
  constructor(file: FileRef, dataKey: () => Buffer, bucket: Bucket) {
    this.#file = file;
    this.#dataKey = dataKey;
    this.#bucket = bucket;
  }

  async write(part: BucketPart, content: Uint8Array): Promise<void> {
    const sealed = seal(this.#file, part, this.#dataKey(), content);
    await this.#bucket.put(objectName(this.#file.fileId, part), new Uint8Array(sealed));
  }

  async read(part: BucketPart): Promise<Buffer> {
    const sealed = await this.#bucket.get(objectName(this.#file.fileId, part));
    return open(this.#file, part, this.#dataKey(), sealed);
  }

  /** The content a segment at a time; it throws before the last one when anything is not as sealed. */
  stream(part: BucketPart, signal: AbortSignal): AsyncGenerator<Buffer> {
    const sealed = this.#bucket.stream(objectName(this.#file.fileId, part), signal);
    return openStream(this.#file, part, this.#dataKey(), sealed);
  }

  async remove(...parts: readonly BucketPart[]): Promise<void> {
    for (const part of parts) await this.#bucket.delete(objectName(this.#file.fileId, part));
  }
}
