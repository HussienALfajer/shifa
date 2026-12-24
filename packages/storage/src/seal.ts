// The format of everything stored for a file (ADR-0054): magic, a random salt, then AES-256-GCM
// segments. The key of an object is HKDF(data key, salt, place), so no two objects, and no two
// writings of one, share a key; the nonce is the segment's number and whether it is the last
// (STREAM), so a segment moved, repeated, cut off or taken from elsewhere does not open.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import type { FileRef } from './key-ring.ts';

/** What of the file an object holds; part of what it is sealed with. */
export type FilePart =
  | 'original'
  | 'thumbnail'
  | 'cleaned'
  | 'previews'
  | 'name'
  | `chunk/${number}`
  | `export/${number}`;

const MAGIC = Buffer.from('SHF1');
const SALT_BYTES = 32;
const TAG_BYTES = 16;
export const SEGMENT_BYTES = 1024 * 1024;
const HEAD_BYTES = MAGIC.length + SALT_BYTES;
const SEALED_SEGMENT = SEGMENT_BYTES + TAG_BYTES;

export class SealError extends Error {
  override name = 'SealError';
}

const placeOf = ({ tenantId, fileId }: FileRef, part: FilePart) =>
  `shifa/storage/v1/object|${tenantId}|${fileId}|${part}`;

const objectKey = (key: Buffer, salt: Buffer, place: string) =>
  Buffer.from(hkdfSync('sha256', key, salt, place, 32));

function nonceOf(index: number, last: boolean): Buffer {
  const nonce = Buffer.alloc(12);
  nonce.writeUInt32BE(index, 7);
  nonce.writeUInt8(last ? 1 : 0, 11);
  return nonce;
}

/** Whether these bytes claim the format (the check that a stored object is not plaintext). */
export const isSealed = (bytes: Uint8Array): boolean =>
  MAGIC.equals(Buffer.from(bytes.buffer, bytes.byteOffset, Math.min(MAGIC.length, bytes.length)));

export function seal(file: FileRef, part: FilePart, dataKey: Buffer, content: Uint8Array): Buffer {
  const salt = randomBytes(SALT_BYTES);
  const key = objectKey(dataKey, salt, placeOf(file, part));
  const segments = Math.max(1, Math.ceil(content.length / SEGMENT_BYTES));
  const out: Buffer[] = [MAGIC, salt];
  for (let i = 0; i < segments; i += 1) {
    const cipher = createCipheriv('aes-256-gcm', key, nonceOf(i, i === segments - 1), {
      authTagLength: TAG_BYTES,
    });
    const segment = content.subarray(i * SEGMENT_BYTES, (i + 1) * SEGMENT_BYTES);
    out.push(cipher.update(segment), cipher.final(), cipher.getAuthTag());
  }
  return Buffer.concat(out);
}

/** The key of the object that begins with `head` (HEAD_BYTES of it). */
function headKey(file: FileRef, part: FilePart, dataKey: Buffer, head: Buffer): Buffer {
  if (!isSealed(head) || head.length < HEAD_BYTES) {
    throw new SealError('a stored object is not in the sealed format');
  }
  return objectKey(dataKey, head.subarray(MAGIC.length, HEAD_BYTES), placeOf(file, part));
}

function openSegment(key: Buffer, index: number, last: boolean, segment: Buffer): Buffer {
  if (segment.length < TAG_BYTES) throw new SealError('a stored object is cut off');
  const decipher = createDecipheriv('aes-256-gcm', key, nonceOf(index, last), {
    authTagLength: TAG_BYTES,
  });
  decipher.setAuthTag(segment.subarray(-TAG_BYTES));
  try {
    return Buffer.concat([decipher.update(segment.subarray(0, -TAG_BYTES)), decipher.final()]);
  } catch {
    throw new SealError('a stored object does not open with this file’s key and place');
  }
}

/** The content, whole or not at all: throws SealError when any byte or its place is not as sealed. */
export function open(file: FileRef, part: FilePart, dataKey: Buffer, sealed: Buffer): Buffer {
  const key = headKey(file, part, dataKey, sealed.subarray(0, HEAD_BYTES));
  const body = sealed.subarray(HEAD_BYTES);
  const segments = Math.max(1, Math.ceil(body.length / SEALED_SEGMENT));
  const out: Buffer[] = [];
  for (let i = 0; i < segments; i += 1) {
    const segment = body.subarray(i * SEALED_SEGMENT, (i + 1) * SEALED_SEGMENT);
    out.push(openSegment(key, i, i === segments - 1, segment));
  }
  return Buffer.concat(out);
}

/**
 * The content of `sealed` as it arrives, a segment at a time. Each segment given is as it was
 * sealed; one cut off or changed later throws, so the reader must not take what came for the whole.
 */
export async function* openStream(
  file: FileRef,
  part: FilePart,
  dataKey: Buffer,
  sealed: AsyncIterable<Uint8Array>,
): AsyncGenerator<Buffer> {
  let held: Uint8Array[] = [];
  let size = 0;
  const take = (length: number): Buffer => {
    const all = Buffer.concat(held, size);
    held = [all.subarray(length)];
    size = Math.max(0, size - length);
    return all.subarray(0, length);
  };
  let key: Buffer | null = null;
  let index = 0;
  for await (const bytes of sealed) {
    held.push(bytes);
    size += bytes.length;
    if (key === null && size >= HEAD_BYTES) key = headKey(file, part, dataKey, take(HEAD_BYTES));
    // One is the last only when nothing follows it.
    while (key !== null && size > SEALED_SEGMENT) {
      yield openSegment(key, index, false, take(SEALED_SEGMENT));
      index += 1;
    }
  }
  key ??= headKey(file, part, dataKey, take(HEAD_BYTES));
  yield openSegment(key, index, true, take(size));
}
