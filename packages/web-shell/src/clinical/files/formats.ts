// What a chosen file is, by its first bytes and not its name (slice A-07-14; spec A-07 criteria 22,
// 23; OD-231): JPEG, PNG, WebP or PDF, up to 20 MB after resizing. HEIC is named so that the refusal
// can say how to send it. The server checks the content again. Sizes read as the drawing's «1.2 MB».
import { FILE_RULES } from '@shifa/contracts';

export type Mime = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
export type Sniffed = Mime | 'heic' | null;

export const MAX_BYTES = FILE_RULES.maxBytes;
export const MAX_FILES = 10;

/** For the file field; a HEIC may be chosen, to be converted or refused in words. */
export const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf,.heic';

const starts = (bytes: Uint8Array, at: number, word: string) =>
  bytes.length >= at + word.length &&
  Array.from(word, (letter) => letter.charCodeAt(0)).every((code, i) => bytes[at + i] === code);

const HEIC_BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'];

/** The type its first bytes say; null for anything else. */
export function sniff(head: Uint8Array): Sniffed {
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'image/jpeg';
  if (head[0] === 0x89 && starts(head, 1, 'PNG\r\n')) return 'image/png';
  if (starts(head, 0, 'RIFF') && starts(head, 8, 'WEBP')) return 'image/webp';
  if (starts(head, 4, 'ftyp') && HEIC_BRANDS.some((b) => starts(head, 8, b))) return 'heic';
  if (starts(head, 0, '%PDF-')) return 'application/pdf';
  return null;
}

export async function typeOf(file: Blob): Promise<Sniffed> {
  return sniff(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
}

const MB = 1024 * 1024;

/** «1.2», in megabytes; at least 0.1. */
export const megabytes = (bytes: number) => Math.max(0.1, bytes / MB).toFixed(1);

export const sizeText = (bytes: number) => `${megabytes(bytes)} MB`;

/** «2560×1920 · 1.2 MB». */
export const pictureText = (width: number, height: number, bytes: number) =>
  `${String(width)}×${String(height)} · ${sizeText(bytes)}`;

/** The name as the server keeps it: the picture became a JPEG. */
export function sentName(name: string, mime: Mime, changed: boolean): string {
  const cut = name.trim().slice(-FILE_RULES.nameMax);
  if (!changed || mime !== 'image/jpeg' || /\.jpe?g$/i.test(cut)) return cut;
  return `${cut.replace(/\.[^.]{1,5}$/, '').slice(0, FILE_RULES.nameMax - 4)}.jpg`;
}

/** SHA-256 of the whole file, lower-case hex: the server compares it at the end. */
export async function sha256Of(bytes: BufferSource): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...digest].map((b) => b.toString(16).padStart(2, '0')).join('');
}
