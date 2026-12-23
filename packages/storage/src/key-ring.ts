// The platform's root keys and what is derived from them (ADR-0054): the clinic's key, its Garage
// credentials and the key of file links. Nothing derived is ever stored; the only secret is the
// list in STORAGE_ROOT_KEYS. No error of this file carries a key or a value.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

const KEY_BYTES = 32;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const KEY_ID = /^[a-z0-9][a-z0-9-]{0,31}$/;

export class KeyRingError extends Error {
  override name = 'KeyRingError';
}

/** A file's data key as its row keeps it: which root key it is under, and the key wrapped. */
export interface WrappedKey {
  readonly keyId: string;
  /** Nonce, sealed key, tag. */
  readonly wrapped: Buffer;
}

export interface BucketCredentials {
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
}

/** The file a key belongs to; both ids are bound into everything sealed for it. */
export interface FileRef {
  readonly tenantId: string;
  readonly fileId: string;
}

const derive = (secret: Uint8Array, salt: string | Uint8Array, info: string, bytes = KEY_BYTES) =>
  Buffer.from(hkdfSync('sha256', secret, salt, info, bytes));

export class KeyRing {
  readonly #roots: ReadonlyMap<string, Buffer>;
  /** The root key new files and buckets use. */
  readonly currentId: string;

  private constructor(roots: ReadonlyMap<string, Buffer>, currentId: string) {
    this.#roots = roots;
    this.currentId = currentId;
  }

  /** `id:base64,id:base64`: 256-bit keys, the current one first. */
  static parse(text: string): KeyRing {
    const roots = new Map<string, Buffer>();
    for (const entry of text.split(',')) {
      const [id = '', encoded = '', ...rest] = entry.trim().split(':');
      const key = Buffer.from(encoded, 'base64');
      const exact = key.toString('base64') === encoded;
      if (!KEY_ID.test(id) || rest.length > 0 || !exact || key.length !== KEY_BYTES) {
        throw new KeyRingError('a root key must be id:base64 of 32 bytes');
      }
      if (roots.has(id)) throw new KeyRingError('a root key id is used twice');
      if ([...roots.values()].some((k) => k.equals(key))) {
        throw new KeyRingError('a root key is listed twice');
      }
      roots.set(id, key);
    }
    const [currentId = ''] = roots.keys();
    return new KeyRing(roots, currentId);
  }

  get ids(): readonly string[] {
    return [...this.#roots.keys()];
  }

  #root(id: string): Buffer {
    const key = this.#roots.get(id);
    if (!key) throw new KeyRingError('the root key of this file is not in the list');
    return key;
  }

  #tenantKey(id: string, tenantId: string): Buffer {
    return derive(this.#root(id), tenantId, 'shifa/storage/v1/tenant-key');
  }

  /** The clinic's Garage key: the id is no secret, the secret is derived again when needed. */
  bucketCredentials(tenantId: string, keyId: string): BucketCredentials {
    const root = this.#root(keyId);
    const id = derive(root, tenantId, 'shifa/storage/v1/s3-key-id', 12);
    const secret = derive(root, tenantId, 'shifa/storage/v1/s3-secret');
    return { accessKeyId: `GK${id.toString('hex')}`, secretAccessKey: secret.toString('hex') };
  }

  /** The key that signs file links under this root key. */
  linkKey(keyId: string): Buffer {
    return derive(this.#root(keyId), '', 'shifa/storage/v1/link');
  }

  /** A new random data key for `file`, wrapped by the clinic's current key. */
  newDataKey(file: FileRef): { key: Buffer; wrapped: WrappedKey } {
    const key = randomBytes(KEY_BYTES);
    return { key, wrapped: this.#wrap(file, key) };
  }

  unwrap(file: FileRef, { keyId, wrapped }: WrappedKey): Buffer {
    if (wrapped.length !== NONCE_BYTES + KEY_BYTES + TAG_BYTES) {
      throw new KeyRingError('a wrapped key has another length');
    }
    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.#tenantKey(keyId, file.tenantId),
      wrapped.subarray(0, NONCE_BYTES),
      { authTagLength: TAG_BYTES },
    );
    decipher.setAAD(wrapContext(file, keyId));
    decipher.setAuthTag(wrapped.subarray(-TAG_BYTES));
    try {
      return Buffer.concat([
        decipher.update(wrapped.subarray(NONCE_BYTES, -TAG_BYTES)),
        decipher.final(),
      ]);
    } catch {
      throw new KeyRingError('a wrapped key does not open for this clinic and file');
    }
  }

  /** The same data key under the current root key (rotation); the object stays as it is. */
  rewrapKey(file: FileRef, old: WrappedKey): WrappedKey {
    return old.keyId === this.currentId ? old : this.#wrap(file, this.unwrap(file, old));
  }

  #wrap(file: FileRef, key: Buffer): WrappedKey {
    const keyId = this.currentId;
    const nonce = randomBytes(NONCE_BYTES);
    const cipher = createCipheriv('aes-256-gcm', this.#tenantKey(keyId, file.tenantId), nonce, {
      authTagLength: TAG_BYTES,
    });
    cipher.setAAD(wrapContext(file, keyId));
    const sealed = Buffer.concat([cipher.update(key), cipher.final()]);
    return { keyId, wrapped: Buffer.concat([nonce, sealed, cipher.getAuthTag()]) };
  }
}

const wrapContext = ({ tenantId, fileId }: FileRef, keyId: string) =>
  Buffer.from(`shifa/storage/v1/wrap|${tenantId}|${fileId}|${keyId}`);
