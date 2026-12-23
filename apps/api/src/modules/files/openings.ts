// Files on their way to a reader: decrypted and sent a segment at a time, so a slow reader holds
// about two segments of memory and not the file. A member has a few open at once and the process
// some more (503 beyond); a reader that takes nothing for a while is cut off, as is an answer whose
// file turns out damaged, so a part of a file never looks whole.
import { Readable } from 'node:stream';
import { ServiceUnavailableException } from '@nestjs/common';

export const OPENINGS = {
  ofMember: 8,
  ofProcess: 80,
  /** A segment is 1 MiB: enough for 64 kbit/s. */
  idleMs: 180_000,
} as const;

type Limits = { readonly [K in keyof typeof OPENINGS]: number };

export class Openings {
  readonly #open = new Map<string, number>();
  #all = 0;

  constructor(private readonly limits: Limits = OPENINGS) {}

  /**
   * What `source` gives, as a stream. The first segment is read before this answers, so a file that
   * is missing or unreadable is an error of the request; `source` stops when its signal aborts.
   */
  async open(
    member: string,
    source: (signal: AbortSignal) => AsyncGenerator<Buffer>,
  ): Promise<Readable> {
    if (this.#all >= this.limits.ofProcess || this.#of(member) >= this.limits.ofMember) {
      throw new ServiceUnavailableException();
    }
    this.#count(member, 1);
    const stop = new AbortController();
    const segments = source(stop.signal);
    let first: IteratorResult<Buffer, unknown>;
    try {
      first = await segments.next();
    } catch (err) {
      this.#count(member, -1);
      throw err;
    }
    const idle = setTimeout(() => {
      stream.destroy(new Error('the reader of a file stopped'));
    }, this.limits.idleMs);
    async function* rest(): AsyncGenerator<Buffer> {
      let next = first;
      while (!next.done) {
        yield next.value;
        idle.refresh();
        next = await segments.next();
      }
    }
    const stream = Readable.from(rest(), { objectMode: false });
    stream.once('close', () => {
      clearTimeout(idle);
      stop.abort();
      this.#count(member, -1);
    });
    return stream;
  }

  #of(member: string): number {
    return this.#open.get(member) ?? 0;
  }

  #count(member: string, by: 1 | -1): void {
    this.#all += by;
    const mine = this.#of(member) + by;
    if (mine > 0) this.#open.set(member, mine);
    else this.#open.delete(member);
  }
}
