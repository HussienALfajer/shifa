// The pack's archive: a plain, uncompressed ustar holding regular files with short names. Nothing
// is unpacked to disk and nothing can grow, so a hostile archive has no path to escape by and no
// bomb to set off: its bytes are its content. Anything else tar can hold is refused.

export class ArchiveError extends Error {
  override name = 'ArchiveError';
}

const BLOCK = 512;
const NAME = /^[a-z0-9_.]+(\/[a-z0-9_.]+)?$/;

function text(header: Buffer, at: number, length: number): string {
  const field = header.subarray(at, at + length);
  const end = field.indexOf(0);
  return field.subarray(0, end < 0 ? length : end).toString('latin1');
}

function octal(header: Buffer, at: number, length: number): number {
  const digits = text(header, at, length).trim();
  if (!/^[0-7]{1,11}$/.test(digits)) throw new ArchiveError('a header is damaged');
  return Number.parseInt(digits, 8);
}

/** The sum of the header's bytes with its own field as spaces. */
function checksum(header: Buffer): number {
  let sum = 8 * 0x20;
  for (let i = 0; i < BLOCK; i += 1) if (i < 148 || i >= 156) sum += header[i] ?? 0;
  return sum;
}

/** The files of `archive` by name, as views of its bytes; throws ArchiveError on anything unusual. */
export function readTar(archive: Buffer, { maxFiles }: { maxFiles: number }): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  let at = 0;
  for (;;) {
    const header = archive.subarray(at, at + BLOCK);
    if (header.length < BLOCK) throw new ArchiveError('the archive is cut off');
    if (header.every((byte) => byte === 0)) return files;
    if (octal(header, 148, 8) !== checksum(header)) throw new ArchiveError('a header is damaged');
    const name = text(header, 0, 100);
    const kind = text(header, 156, 1);
    // A long name's prefix, a link, a directory or an extended header: none of ours.
    if ((kind !== '0' && kind !== '') || text(header, 345, 155) !== '') {
      throw new ArchiveError('the archive holds something other than files');
    }
    if (!NAME.test(name) || name.includes('..')) throw new ArchiveError('a file has a bad name');
    if (files.has(name)) throw new ArchiveError('a file is there twice');
    if (files.size >= maxFiles) throw new ArchiveError('the archive holds too many files');
    const size = octal(header, 124, 12);
    const start = at + BLOCK;
    if (start + size > archive.length) throw new ArchiveError('the archive is cut off');
    files.set(name, archive.subarray(start, start + size));
    at = start + Math.ceil(size / BLOCK) * BLOCK;
  }
}

/** The same files always make the same bytes: no owner, no time. */
export function writeTar(files: Iterable<readonly [name: string, content: Uint8Array]>): Buffer {
  const out: Buffer[] = [];
  for (const [name, content] of files) {
    if (!NAME.test(name) || name.length > 99) throw new ArchiveError('a file has a bad name');
    const header = Buffer.alloc(BLOCK);
    const field = (value: number, at: number, length: number) =>
      header.write(`${value.toString(8).padStart(length - 1, '0')}\0`, at, 'latin1');
    header.write(name, 0, 'latin1');
    field(0o644, 100, 8);
    field(0, 108, 8);
    field(0, 116, 8);
    field(content.length, 124, 12);
    field(0, 136, 12);
    header.write('0', 156, 'latin1');
    header.write('ustar\u000000', 257, 'latin1');
    header.write(`${checksum(header).toString(8).padStart(6, '0')}\0 `, 148, 'latin1');
    out.push(
      header,
      Buffer.from(content),
      Buffer.alloc((BLOCK - (content.length % BLOCK)) % BLOCK),
    );
  }
  return Buffer.concat([...out, Buffer.alloc(2 * BLOCK)]);
}
