// Whose X-Forwarded-For is believed (docs/process/edge.md): the reverse proxy and booking-web,
// named by address or range in API_TRUSTED_PROXIES. The edge writes the header anew with the one
// address it sees, and booking-web hands it on as it came, so on both ways in the visitor is the
// last entry and one hop away. Everything before it is whatever the visitor wrote.
import { BlockList, isIP } from 'node:net';

/** A wider range would take in visitors: private networks at most. */
const WIDEST = { 4: 8, 6: 32 } as const;

interface Range {
  address: string;
  family: 'ipv4' | 'ipv6';
  prefix: number;
}

function parseRange(entry: string): Range | undefined {
  const [address = '', bits, ...rest] = entry.split('/');
  const version = isIP(address);
  if (rest.length > 0 || (version !== 4 && version !== 6)) return undefined;
  const longest = version === 4 ? 32 : 128;
  if (bits !== undefined && !/^\d{1,3}$/.test(bits)) return undefined;
  const prefix = bits === undefined ? longest : Number(bits);
  if (prefix < WIDEST[version] || prefix > longest) return undefined;
  return { address, family: version === 4 ? 'ipv4' : 'ipv6', prefix };
}

/** The entries of a comma-separated list, or undefined when one of them is not a narrow range. */
export function parseTrustedProxies(list: string): string[] | undefined {
  const entries = list.split(',').map((entry) => entry.trim());
  return entries.every((entry) => parseRange(entry) !== undefined) ? entries : undefined;
}

/**
 * Fastify's `trustProxy`. A function, never a number of hops: Fastify 5 trusts nobody for a number,
 * and a count could not say who the neighbour is. Only the neighbour itself is asked about (hop 0),
 * so an address it passes on is an answer and never a proxy to look behind.
 */
export function trustNeighbours(
  proxies: readonly string[],
): false | ((address: string, hop: number) => boolean) {
  if (proxies.length === 0) return false;
  const trusted = new BlockList();
  for (const entry of proxies) {
    const range = parseRange(entry);
    if (range === undefined) throw new Error('not the address or range of a proxy');
    trusted.addSubnet(range.address, range.prefix, range.family);
  }
  return (address, hop) =>
    hop === 0 &&
    isIP(address) !== 0 &&
    trusted.check(address, isIP(address) === 4 ? 'ipv4' : 'ipv6');
}
