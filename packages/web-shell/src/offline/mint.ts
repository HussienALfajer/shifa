// Numbers and tokens minted on the device offline (slice A-05-13; spec A-05 criterion 41; backlog
// A-05-07 security L2). A ticket number per occurrence after the server's next number and the
// device's own earlier ones (shown «م17»); a file number from a per-device counter («م-0012»); the
// public token `p` + the branch date + 22 base64url characters of 16 bytes from
// `crypto.getRandomValues` (128 bits). Two offline devices can mint the same «م17»: the server
// remaps them in upload order (A-05-09).
import type { OfflineDb } from './store.ts';

/** The next provisional ticket number of an occurrence, kept as minted. */
export async function mintTicket(db: OfflineDb, queueId: string): Promise<number> {
  const tx = db.transaction(['counters', 'provisional'], 'readwrite');
  const counter = await tx.objectStore('counters').get(queueId);
  const key = `ticket:${queueId}`;
  const last = (await tx.objectStore('provisional').get(key)) ?? 0;
  const next = Math.max(counter?.nextTicketNumber ?? 1, last + 1);
  await tx.objectStore('provisional').put(next, key);
  await tx.done;
  return next;
}

/** The next provisional file number of this device. */
export async function mintFile(db: OfflineDb): Promise<number> {
  const tx = db.transaction('provisional', 'readwrite');
  const next = ((await tx.store.get('file')) ?? 0) + 1;
  await tx.store.put(next, 'file');
  await tx.done;
  return next;
}

function base64url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** The ticket's public token minted offline for the branch's `date` (YYYY-MM-DD). */
export function mintToken(date: string): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return `p${date.replaceAll('-', '')}${base64url(bytes)}`;
}

/** «م17». */
export const ticketLabel = (n: number) => `م${String(n)}`;

/** «م-0012». */
export const fileLabel = (n: number) => `م-${String(n).padStart(4, '0')}`;
