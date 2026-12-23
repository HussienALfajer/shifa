// Signed links to one file (spec A-07 criterion 24): who may open which file of which clinic until
// when. The token holds ids and a time only, never a name, and is signed with a key derived from
// the root key, so it cannot be made or stretched. The route that serves it also needs the
// session of the person it was made for.
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { FileRef, KeyRing } from './key-ring.ts';

/** The longest a link lives (criterion 24). */
export const LINK_SECONDS = 300;

export interface LinkClaims extends FileRef {
  readonly userId: string;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/**
 * Three UUIDs (16 bytes each), the expiry in seconds (4) and the MAC, HMAC-SHA-256 cut to 128 bits
 * (RFC 2104 §5): 91 characters, under the router's 100 for one path parameter.
 */
const CLAIM_BYTES = 52;
const MAC_BYTES = 16;
const TOKEN_BYTES = CLAIM_BYTES + MAC_BYTES;

const pack = (uuid: string) => {
  if (!UUID.test(uuid)) throw new TypeError('a link names ids only');
  return Buffer.from(uuid.replaceAll('-', ''), 'hex');
};
const unpack = (bytes: Buffer) =>
  bytes.toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');

const mac = (keys: KeyRing, keyId: string, claims: Buffer) =>
  createHmac('sha256', keys.linkKey(keyId)).update(claims).digest().subarray(0, MAC_BYTES);

export function signLink(
  keys: KeyRing,
  claims: LinkClaims,
  now: Date,
): { token: string; expiresAt: Date } {
  const until = Math.floor(now.getTime() / 1000) + LINK_SECONDS;
  const expiry = Buffer.alloc(4);
  expiry.writeUInt32BE(until);
  const body = Buffer.concat([
    pack(claims.tenantId),
    pack(claims.fileId),
    pack(claims.userId),
    expiry,
  ]);
  const token = Buffer.concat([body, mac(keys, keys.currentId, body)]).toString('base64url');
  return { token, expiresAt: new Date(until * 1000) };
}

/** What a link says while it is genuine and not over; null otherwise. */
export function readLink(keys: KeyRing, token: string, now: Date): LinkClaims | null {
  const bytes = Buffer.from(token, 'base64url');
  if (bytes.length !== TOKEN_BYTES || bytes.toString('base64url') !== token) return null;
  const claims = bytes.subarray(0, CLAIM_BYTES);
  const signature = bytes.subarray(CLAIM_BYTES);
  // Under any root key still in the list, so a rotation breaks no link just made.
  if (!keys.ids.some((id) => timingSafeEqual(mac(keys, id, claims), signature))) return null;
  if (claims.readUInt32BE(48) * 1000 <= now.getTime()) return null;
  return {
    tenantId: unpack(claims.subarray(0, 16)),
    fileId: unpack(claims.subarray(16, 32)),
    userId: unpack(claims.subarray(32, 48)),
  };
}
