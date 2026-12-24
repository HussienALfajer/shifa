// Reads an Excel file back for the tests of A-12-03, by hand and only here: the parts of its zip, the
// sheets in their order and each cell as it is stored (`s` a text, `n` a number), so a test sees
// what a spreadsheet would, not what the writer meant.
import { inflateRawSync } from 'node:zlib';

export interface SheetCell {
  /** `s`: a text; `n`: a number (a date is the number of its day). */
  type: 's' | 'n';
  value: string;
}

export interface Sheet {
  name: string;
  rightToLeft: boolean;
  /** Null for an empty cell. */
  rows: (SheetCell | null)[][];
}

/** Every part of the zip by its path. */
export function partsOf(file: Buffer): Map<string, string> {
  const end = file.lastIndexOf(Buffer.from('504b0506', 'hex'));
  if (end < 0) throw new Error('not a zip');
  const parts = new Map<string, string>();
  let at = file.readUInt32LE(end + 16);
  for (let i = 0; i < file.readUInt16LE(end + 10); i += 1) {
    const method = file.readUInt16LE(at + 10);
    const size = file.readUInt32LE(at + 20);
    const nameLength = file.readUInt16LE(at + 28);
    const local = file.readUInt32LE(at + 42);
    const name = file.toString('utf8', at + 46, at + 46 + nameLength);
    const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28);
    const bytes = file.subarray(start, start + size);
    parts.set(name, (method === 0 ? bytes : inflateRawSync(bytes)).toString('utf8'));
    at += 46 + nameLength + file.readUInt16LE(at + 30) + file.readUInt16LE(at + 32);
  }
  return parts;
}

const ENTITIES: Readonly<Record<string, string>> = {
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
  '&amp;': '&',
};
const plain = (xml: string): string =>
  xml
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&(?:lt|gt|quot|apos|amp);/g, (e) => ENTITIES[e] ?? e);

const columnOf = (ref: string): number =>
  Array.from(ref.replace(/\d+$/, '')).reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

export function sheetsOf(file: Buffer): Sheet[] {
  const parts = partsOf(file);
  const shared = [...(parts.get('xl/sharedStrings.xml') ?? '').matchAll(/<si>(.*?)<\/si>/gs)].map(
    ([, si = '']) => plain([...si.matchAll(/<t[^>]*>(.*?)<\/t>/gs)].map(([, t]) => t).join('')),
  );
  const names = [...(parts.get('xl/workbook.xml') ?? '').matchAll(/<sheet [^>]*name="([^"]*)"/g)];
  return names.map(([, name = ''], i) => {
    const xml = parts.get(`xl/worksheets/sheet${String(i + 1)}.xml`) ?? '';
    if (/<f[\s>]/.test(xml)) throw new Error('a sheet with a formula');
    const rows = [...xml.matchAll(/<row [^>]*?(?:\/>|>(.*?)<\/row>)/gs)].map(([, row = '']) => {
      const cells: (SheetCell | null)[] = [];
      for (const [, attributes = '', inside = ''] of row.matchAll(
        /<c ([^>]*?)(?:\/>|>(.*?)<\/c>)/gs,
      )) {
        const ref = /r="([A-Z]+\d+)"/.exec(attributes)?.[1] ?? 'A1';
        const value = /<v>(.*?)<\/v>/s.exec(inside)?.[1];
        while (cells.length < columnOf(ref)) cells.push(null);
        const isText = attributes.includes('t="s"');
        cells.push(
          value === undefined
            ? null
            : { type: isText ? 's' : 'n', value: isText ? (shared[Number(value)] ?? '') : value },
        );
      }
      return cells;
    });
    return { name: plain(name), rightToLeft: /rightToLeft="(?:1|true)"/.test(xml), rows };
  });
}

/** The values of a sheet, each as it is stored; '' for an empty cell. */
export const valuesOf = (sheet: Sheet | undefined): string[][] =>
  (sheet?.rows ?? []).map((row) => row.map((c) => c?.value ?? ''));
