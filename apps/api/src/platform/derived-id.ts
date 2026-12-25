import { createHash } from 'node:crypto';

/** The same id for the same `seed`, always: what a command makes is there when it is repeated. */
export function derivedId(seed: string): string {
  const hex = createHash('sha256').update(seed).digest('hex');
  // Shaped as a version 8 UUID (RFC 9562: made by the application).
  const variant = ((Number.parseInt(hex.slice(16, 17), 16) & 0x3) | 0x8).toString(16);
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `8${hex.slice(13, 16)}`,
    `${variant}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}
