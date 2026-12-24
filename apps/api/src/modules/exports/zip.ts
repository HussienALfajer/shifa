// An encrypted ZIP, written as it goes (spec A-12 criterion 37; ADR-0062). Each entry is under the
// owner's password with WinZip AES-256 (AE-2), which 7-Zip and WinRAR open: PBKDF2 of the password
// with the entry's own salt gives its key, AES in counter mode hides it and HMAC-SHA1 seals it. The
// names of entries are not hidden by any ZIP: callers give names that say nothing of a person.
// Sizes are known only after an entry was written, so each is followed by its descriptor, in the
// 64-bit form: neither an entry nor the archive has a limit.
import {
  type Cipheriv,
  createCipheriv,
  createHash,
  createHmac,
  pbkdf2,
  randomBytes,
} from 'node:crypto';
import { pipeline } from 'node:stream';
import { promisify } from 'node:util';
import { createDeflateRaw } from 'node:zlib';

const derive = promisify(pbkdf2);
type Hmac = ReturnType<typeof createHmac>;

const KEY_BYTES = 32;
const SALT_BYTES = 16;
const VERIFIER_BYTES = 2;
const MAC_BYTES = 10;
/** The format's own number of rounds. */
const ROUNDS = 1000;
const BLOCK = 16;

/** Encrypted, sizes after the content, names in UTF-8. */
const FLAGS = 0x0001 | 0x0008 | 0x0800;
const METHOD_AES = 99;
const VERSION = 51;
const STORED = 0;
const DEFLATED = 8;
const FULL = 0xffff_ffff;

export interface EntryDone {
  /** Of the content, before it was compressed and encrypted. */
  readonly bytes: number;
  readonly sha256: string;
}

interface Written {
  name: Buffer;
  method: number;
  packed: bigint;
  size: bigint;
  at: bigint;
}

/** AES in counter mode as WinZip counts: from one, the lowest byte first. */
class Keystream {
  readonly #cipher: Cipheriv;
  #counter = 1;
  #left = Buffer.alloc(0);

  constructor(key: Buffer) {
    this.#cipher = createCipheriv('aes-256-ecb', key, null).setAutoPadding(false);
  }

  hide(plain: Buffer): Buffer {
    const missing = plain.length - this.#left.length;
    if (missing > 0) {
      const blocks = Math.ceil(missing / BLOCK);
      const counters = Buffer.alloc(blocks * BLOCK);
      for (let i = 0; i < blocks; i += 1) {
        // Past 2^48 blocks (4 PiB) this would stop counting; no entry comes near.
        counters.writeUIntLE(this.#counter, i * BLOCK, 6);
        this.#counter += 1;
      }
      this.#left = Buffer.concat([this.#left, this.#cipher.update(counters)]);
    }
    const out = Buffer.allocUnsafe(plain.length);
    for (let i = 0; i < plain.length; i += 1) out[i] = (plain[i] ?? 0) ^ (this.#left[i] ?? 0);
    this.#left = this.#left.subarray(plain.length);
    return out;
  }
}

/** Date and time as DOS kept them; UTC, since the archive names its moments so. */
function dosTime(at: Date): { time: number; date: number } {
  return {
    time: (at.getUTCHours() << 11) | (at.getUTCMinutes() << 5) | (at.getUTCSeconds() >> 1),
    date: ((at.getUTCFullYear() - 1980) << 9) | ((at.getUTCMonth() + 1) << 5) | at.getUTCDate(),
  };
}

const u16 = (...values: number[]) => {
  const out = Buffer.alloc(values.length * 2);
  values.forEach((v, i) => out.writeUInt16LE(v, i * 2));
  return out;
};
const u32 = (...values: number[]) => {
  const out = Buffer.alloc(values.length * 4);
  values.forEach((v, i) => out.writeUInt32LE(v >>> 0, i * 4));
  return out;
};
const u64 = (...values: bigint[]) => {
  const out = Buffer.alloc(values.length * 8);
  values.forEach((v, i) => out.writeBigUInt64LE(v, i * 8));
  return out;
};

const least = (value: bigint, most: bigint): bigint => (value < most ? value : most);

/** The extra field of an AES entry: AE-2, 256 bits, and how the content was compressed. */
const aesExtra = (method: number) =>
  Buffer.concat([u16(0x9901, 7, 2), Buffer.from('AE'), Buffer.from([3]), u16(method)]);

export class ZipWriter {
  readonly #out: (bytes: Buffer) => Promise<void>;
  readonly #password: Buffer;
  readonly #stamp: { time: number; date: number };
  readonly #entries: Written[] = [];
  #at = 0n;

  constructor(out: (bytes: Buffer) => Promise<void>, password: string, now: Date) {
    this.#out = out;
    this.#password = Buffer.from(password, 'utf8');
    this.#stamp = dosTime(now);
  }

  async #write(bytes: Buffer): Promise<void> {
    this.#at += BigInt(bytes.length);
    await this.#out(bytes);
  }

  /** One file. `packed`: its content is compressed already (an image, a PDF, an Excel file). */
  async add(
    path: string,
    content: AsyncIterable<Buffer> | Iterable<Buffer>,
    { packed = false }: { packed?: boolean } = {},
  ): Promise<EntryDone> {
    const name = Buffer.from(path, 'utf8');
    const method = packed ? STORED : DEFLATED;
    const at = this.#at;
    const salt = randomBytes(SALT_BYTES);
    const keys = await derive(this.#password, salt, ROUNDS, 2 * KEY_BYTES + VERIFIER_BYTES, 'sha1');
    const stream = new Keystream(keys.subarray(0, KEY_BYTES));
    const mac = createHmac('sha1', keys.subarray(KEY_BYTES, 2 * KEY_BYTES));
    await this.#write(this.#localHeader(name, method));
    const start = this.#at;
    await this.#write(Buffer.concat([salt, keys.subarray(2 * KEY_BYTES)]));
    const hash = createHash('sha256');
    let size = 0;
    async function* counted(): AsyncGenerator<Buffer> {
      for await (const bytes of content) {
        hash.update(bytes);
        size += bytes.length;
        yield bytes;
      }
    }
    await this.#hidden(packed ? counted() : deflated(counted()), stream, mac);
    await this.#write(mac.digest().subarray(0, MAC_BYTES));
    const entry = { name, method, packed: this.#at - start, size: BigInt(size), at };
    this.#entries.push(entry);
    // The descriptor; AE-2 keeps no checksum of the plain content (it would tell of it).
    await this.#write(Buffer.concat([u32(0x0807_4b50, 0), u64(entry.packed, entry.size)]));
    return { bytes: size, sha256: hash.digest('hex') };
  }

  async #hidden(content: AsyncIterable<Buffer>, stream: Keystream, mac: Hmac): Promise<void> {
    for await (const bytes of content) {
      const hidden = stream.hide(bytes);
      mac.update(hidden);
      await this.#write(hidden);
    }
  }

  #localHeader(name: Buffer, method: number): Buffer {
    // Room for 64-bit sizes tells a reader that the descriptor holds such.
    const extra = Buffer.concat([u16(0x0001, 16), u64(0n, 0n), aesExtra(method)]);
    return Buffer.concat([
      u32(0x0403_4b50),
      u16(VERSION, FLAGS, METHOD_AES, this.#stamp.time, this.#stamp.date),
      u32(0, FULL, FULL),
      u16(name.length, extra.length),
      name,
      extra,
    ]);
  }

  /** The list of entries, which every reader starts from. */
  async close(): Promise<void> {
    const start = this.#at;
    for (const { name, method, packed, size, at } of this.#entries) {
      const extra = Buffer.concat([u16(0x0001, 24), u64(size, packed, at), aesExtra(method)]);
      await this.#write(
        Buffer.concat([
          u32(0x0201_4b50),
          u16(VERSION, VERSION, FLAGS, METHOD_AES, this.#stamp.time, this.#stamp.date),
          u32(0, FULL, FULL),
          u16(name.length, extra.length, 0, 0, 0),
          u32(0, FULL),
          name,
          extra,
        ]),
      );
    }
    const size = this.#at - start;
    const count = BigInt(this.#entries.length);
    const end64 = this.#at;
    await this.#write(
      Buffer.concat([
        u32(0x0606_4b50),
        u64(44n),
        u16(VERSION, VERSION),
        u32(0, 0),
        u64(count, count, size, start),
        u32(0x0706_4b50, 0),
        u64(end64),
        u32(1),
        // The older record beside it tells the same where it fits: p7zip 16 calls an archive that
        // counts only in the 64-bit one damaged.
        u32(0x0605_4b50),
        u16(0, 0, Number(least(count, 0xffffn)), Number(least(count, 0xffffn))),
        u32(Number(least(size, BigInt(FULL))), Number(least(start, BigInt(FULL)))),
        u16(0),
      ]),
    );
  }
}

/** `content` compressed; an error of it ends the reading, and the other way round. */
function deflated(content: AsyncIterable<Buffer>): AsyncIterable<Buffer> {
  const deflate = createDeflateRaw();
  // The error itself reaches whoever reads `deflate`, which the pipeline destroys with it.
  pipeline(content, deflate, () => undefined);
  return deflate as AsyncIterable<Buffer>;
}
