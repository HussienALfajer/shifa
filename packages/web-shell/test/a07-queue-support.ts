// The queue of files on a device over the fake file server (slice A-07-14), and the key each member
// closes it with (A-07-16).
import { openUploadStore, type QueueOwner, queueName } from '../src/clinical/files/queue-store.ts';
import { UploadQueue } from '../src/clinical/files/upload-queue.ts';
import { apiOf, bytesOf, CHUNK, type FileServer } from './a07-files-support.ts';

/** A cut line: nothing comes back. */
export const cut = () => {
  throw new TypeError('Failed to fetch');
};

let member = 0;
/** Another member at each call: their store on the device is their own. */
export const owner = (): QueueOwner => {
  member += 1;
  return { tenantId: 'tenant', userId: `member-${String(member)}` };
};

/** The same member and clinic: the same key, as the server gives it. */
export async function keyOf({ tenantId, userId }: QueueOwner): Promise<CryptoKey> {
  const seed = new TextEncoder().encode(`${tenantId}|${userId}`);
  const raw = await crypto.subtle.digest('SHA-256', seed);
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export const bytes = (size = CHUNK) => bytesOf('application/pdf', size).buffer;

const open: UploadQueue[] = [];
export function closeQueues(): void {
  for (const queue of open.splice(0)) queue.close();
}

/** The queue of `who`, signed in on `server` from now. */
export async function queueOf(
  server: FileServer,
  who: QueueOwner,
  online = { on: true },
  now: () => number = Date.now,
): Promise<UploadQueue> {
  server.who = who;
  const queue = new UploadQueue({
    api: apiOf(server),
    store: await openUploadStore(who, await keyOf(who)),
    name: queueName(who),
    owner: who,
    online: () => online.on,
    random: () => 0,
    now,
  });
  open.push(queue);
  await queue.open();
  return queue;
}
