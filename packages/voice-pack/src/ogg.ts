// Ogg Opus as our encoder writes it (RFC 3533, RFC 7845): one mono stream, whole, with every page's
// checksum right. Its length is read from the packets themselves before anything is decoded, so a
// small file cannot ask for hours of sound.

export class OggError extends Error {
  override name = 'OggError';
}

/** One of ours, but longer than a clip may be. */
export class TooLongError extends OggError {
  override name = 'TooLongError';
}

/** The longest packet the decoder takes; ours hold one frame of 1,275 bytes at most. */
const PACKET_MAX_BYTES = 3840;

export interface OpusStream {
  readonly packets: readonly Uint8Array[];
  /** Samples at 48 kHz to drop at the start, then to keep. */
  readonly preSkip: number;
  readonly samples: number;
}

const CRC = Uint32Array.from({ length: 256 }, (_, i) => {
  let r = i << 24;
  for (let bit = 0; bit < 8; bit += 1) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
  return r >>> 0;
});

/** The page's checksum, its own field read as zero. */
export function pageCrc(page: Uint8Array): number {
  let crc = 0;
  for (let i = 0; i < page.length; i += 1) {
    const byte = i >= 22 && i < 26 ? 0 : (page[i] ?? 0);
    crc = ((crc << 8) ^ (CRC[((crc >>> 24) ^ byte) & 0xff] ?? 0)) >>> 0;
  }
  return crc;
}

/** Samples at 48 kHz an Opus packet holds, from its first bytes (RFC 6716 §3.1). */
function packetSamples(packet: Uint8Array): number {
  const toc = packet[0];
  if (toc === undefined) throw new OggError('an empty packet');
  if (packet.length > PACKET_MAX_BYTES) throw new OggError('a packet too large');
  if (toc & 4) throw new OggError('a stereo packet');
  const config = toc >> 3;
  const frame =
    config < 12
      ? [480, 960, 1920, 2880][config & 3]
      : config < 16
        ? [480, 960][config & 1]
        : [120, 240, 480, 960][config & 3];
  const code = toc & 3;
  const frames = code === 0 ? 1 : code < 3 ? 2 : (packet[1] ?? 0) & 63;
  const samples = (frame ?? 0) * frames;
  if (samples === 0 || samples > 5760) throw new OggError('a packet of no valid length');
  return samples;
}

function head(packet: Buffer | undefined): number {
  if (packet?.length !== 19 || packet.toString('latin1', 0, 8) !== 'OpusHead') {
    throw new OggError('not an Opus stream');
  }
  // Version 1, one channel, no gain, the plain channel mapping.
  if (packet[8] !== 1 || packet[9] !== 1 || packet.readInt16LE(16) !== 0 || packet[18] !== 0) {
    throw new OggError('not one mono stream');
  }
  return packet.readUInt16LE(10);
}

/** The stream of `bytes`; throws OggError unless it is exactly one of ours, at most `maxSamples`. */
export function readOpus(bytes: Uint8Array, maxSamples: number): OpusStream {
  const file = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const packets: Buffer[] = [];
  let parts: Buffer[] = [];
  let serial: number | null = null;
  let granule = 0n;
  let ended = false;
  let at = 0;
  for (let page = 0; at < file.length; page += 1) {
    if (ended || file.length - at < 27 || file.toString('latin1', at, at + 5) !== 'OggS\0') {
      throw new OggError('not an Ogg page');
    }
    const flags = file[at + 5] ?? 0;
    const lacing = file.subarray(at + 27, at + 27 + (file[at + 26] ?? 0));
    const start = at + 27 + lacing.length;
    const end = start + lacing.reduce((sum, n) => sum + n, 0);
    if (end > file.length) throw new OggError('a page is cut off');
    if (pageCrc(file.subarray(at, end)) !== file.readUInt32LE(at + 22)) {
      throw new OggError('a page is damaged');
    }
    serial ??= file.readUInt32LE(at + 14);
    const first = page === 0;
    const orderly =
      file.readUInt32LE(at + 14) === serial &&
      file.readUInt32LE(at + 18) === page &&
      ((flags & 2) !== 0) === first &&
      ((flags & 1) !== 0) === parts.length > 0;
    if (!orderly) throw new OggError('pages out of order');
    granule = file.readBigInt64LE(at + 6);
    ended = (flags & 4) !== 0;
    let from = start;
    for (const length of lacing) {
      parts.push(file.subarray(from, from + length));
      from += length;
      if (length === 255) continue;
      packets.push(Buffer.concat(parts));
      parts = [];
    }
    at = end;
  }
  if (!ended || parts.length > 0) throw new OggError('the stream is cut off');
  const preSkip = head(packets[0]);
  if (packets[1]?.toString('latin1', 0, 8) !== 'OpusTags') throw new OggError('no tags');
  const audio = packets.slice(2);
  let held = 0;
  for (const packet of audio) {
    held += packetSamples(packet);
    if (held > maxSamples + preSkip + 5760) throw new TooLongError('its packets go on');
  }
  const samples = Number(granule) - preSkip;
  if (samples <= 0 || samples > held - preSkip) {
    throw new OggError('a length its packets do not hold');
  }
  if (samples > maxSamples) throw new TooLongError('longer than a clip may be');
  return { packets: audio, preSkip, samples };
}
