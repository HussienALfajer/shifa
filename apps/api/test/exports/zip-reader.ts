// Opens an encrypted ZIP for the tests of A-12-04, written from the format's description (APPNOTE and
// WinZip AE-2) and not from the writer: the list at the end, each entry's local header, the key from
// the password, the seal checked before anything is read, the descriptor's sizes.
import { createCipheriv, createHmac, pbkdf2Sync } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';

export interface OpenEntry {
  readonly name: string;
  /** 0 stored, 8 compressed. */
  readonly method: number;
  readonly content: Buffer;
}

const same = (what: string, got: number | bigint, want: number | bigint) => {
  if (BigInt(got) !== BigInt(want)) throw new Error(`${what}: ${String(got)}, not ${String(want)}`);
};

/** The fields of an extra block by their id. */
function extrasOf(extra: Buffer): Map<number, Buffer> {
  const found = new Map<number, Buffer>();
  for (let at = 0; at < extra.length; ) {
    const size = extra.readUInt16LE(at + 2);
    found.set(extra.readUInt16LE(at), extra.subarray(at + 4, at + 4 + size));
    at += 4 + size;
  }
  return found;
}

function opened(sealed: Buffer, password: string): Buffer {
  const salt = sealed.subarray(0, 16);
  const keys = pbkdf2Sync(password, salt, 1000, 66, 'sha1');
  if (!keys.subarray(64).equals(sealed.subarray(16, 18))) throw new Error('wrong password');
  const hidden = sealed.subarray(18, -10);
  const mac = createHmac('sha1', keys.subarray(32, 64)).update(hidden).digest().subarray(0, 10);
  if (!mac.equals(sealed.subarray(-10))) throw new Error('the content was changed');
  const counters = Buffer.alloc(Math.ceil(hidden.length / 16) * 16);
  for (let i = 0; i * 16 < counters.length; i += 1) counters.writeUInt32LE(i + 1, i * 16);
  const cipher = createCipheriv('aes-256-ecb', keys.subarray(0, 32), null).setAutoPadding(false);
  const stream = Buffer.concat([cipher.update(counters), cipher.final()]);
  return Buffer.from(hidden.map((byte, i) => byte ^ (stream[i] ?? 0)));
}

/** Every entry of `file`, opened with `password`. */
export function openZip(file: Buffer, password: string): Map<string, OpenEntry> {
  const end = file.length - 22;
  same('end', file.readUInt32LE(end), 0x06054b50);
  same('locator', file.readUInt32LE(end - 20), 0x07064b50);
  const end64 = Number(file.readBigUInt64LE(end - 12));
  same('end64', file.readUInt32LE(end64), 0x06064b50);
  const count = Number(file.readBigUInt64LE(end64 + 32));
  let at = Number(file.readBigUInt64LE(end64 + 48));
  const entries = new Map<string, OpenEntry>();
  for (let i = 0; i < count; i += 1) {
    same('list', file.readUInt32LE(at), 0x02014b50);
    same('aes', file.readUInt16LE(at + 10), 99);
    const nameLength = file.readUInt16LE(at + 28);
    const extraLength = file.readUInt16LE(at + 30);
    const name = file.toString('utf8', at + 46, at + 46 + nameLength);
    const extras = extrasOf(
      file.subarray(at + 46 + nameLength, at + 46 + nameLength + extraLength),
    );
    const [big, aes] = [extras.get(0x0001), extras.get(0x9901)];
    if (!big || !aes) throw new Error(`${name}: an extra field is missing`);
    const [size, packed, local] = [0, 8, 16].map((n) => Number(big.readBigUInt64LE(n)));
    if (size === undefined || packed === undefined || local === undefined) throw new Error(name);
    same('ae-2', aes.readUInt16LE(0), 2);
    same('256', aes[4] ?? 0, 3);
    same('local', file.readUInt32LE(local), 0x04034b50);
    const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28);
    same('descriptor', file.readUInt32LE(start + packed), 0x08074b50);
    same('packed', file.readBigUInt64LE(start + packed + 8), packed);
    const plain = opened(file.subarray(start, start + packed), password);
    const method = aes.readUInt16LE(5);
    const content = method === 0 ? plain : inflateRawSync(plain);
    same(`${name} size`, content.length, size);
    if (entries.has(name)) throw new Error(`${name} twice`);
    entries.set(name, { name, method, content });
    at += 46 + nameLength + extraLength + file.readUInt16LE(at + 32);
  }
  same('list ends', at, end64);
  return entries;
}

/** The lines of a CSV file (RFC 4180, with the mark Excel wants): null for no value. */
export function csvOf(bytes: Buffer): Record<string, string | null>[] {
  const text = bytes.toString('utf8');
  if (!text.startsWith('\ufeff')) throw new Error('no byte order mark');
  const lines: (string | null)[][] = [[]];
  const field = /("(?:[^"]|"")*"|[^",\r\n]*)(,|\r\n|$)/gy;
  field.lastIndex = 1;
  while (field.lastIndex < text.length) {
    const found = field.exec(text);
    if (!found) throw new Error('not a CSV line');
    const [, raw = '', next] = found;
    const value = raw.startsWith('"') ? raw.slice(1, -1).replaceAll('""', '"') : raw || null;
    lines.at(-1)?.push(value);
    if (next === '\r\n') lines.push([]);
  }
  if (lines.at(-1)?.length !== 0) throw new Error('the last line has no end');
  const [head = [], ...rows] = lines.slice(0, -1);
  return rows.map((row) => {
    if (row.length !== head.length) throw new Error('a line of another length');
    return Object.fromEntries(head.map((name, i) => [name ?? '', row[i] ?? null]));
  });
}
