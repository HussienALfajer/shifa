// Where the archive goes as it is made (spec A-12 criterion 37): into parts of 200 MB at most, each
// written to the storage in sealed pieces, a few at a time. Nothing touches a disk. A part's row, with
// its key, is written before its first piece: a process that dies leaves nothing the clean-up cannot
// find.
import { createHash, type Hash } from 'node:crypto';
import type { RequestScope } from '../../access/index.ts';
import { EXPORT_PIECE, type ExportPartKey, type ExportStorage } from '../files/index.ts';

const AT_ONCE = 3;

export interface PartStore {
  begin(part: ExportPartKey, n: number): Promise<void>;
  /** The part is whole. */
  end(id: string, done: { bytes: number; sha256: string }): Promise<void>;
}

export class PartSink {
  readonly #onWay = new Set<Promise<void>>();
  readonly #failed: unknown[] = [];
  #held: Buffer[] = [];
  #size = 0;
  #part: { key: ExportPartKey; hash: Hash; bytes: number; pieces: number } | null = null;
  #n = 0;

  constructor(
    private readonly tools: {
      readonly scope: RequestScope;
      readonly storage: ExportStorage;
      readonly store: PartStore;
      readonly thrice: <T>(work: () => Promise<T>) => Promise<T>;
      readonly signal: AbortSignal;
    },
  ) {}

  /** How many parts were begun. */
  get count(): number {
    return this.#n;
  }

  async write(bytes: Buffer): Promise<void> {
    let rest = bytes;
    while (rest.length > 0) {
      const taken = rest.subarray(0, EXPORT_PIECE.bytes - this.#size);
      this.#held.push(taken);
      this.#size += taken.length;
      rest = rest.subarray(taken.length);
      if (this.#size === EXPORT_PIECE.bytes) await this.#flush();
    }
  }

  /** The last piece is written and the last part closed. */
  async finish(): Promise<void> {
    if (this.#size > 0) await this.#flush();
    await this.#close();
  }

  /** Nothing is being written any more, whatever became of it. */
  async settled(): Promise<void> {
    await Promise.allSettled([...this.#onWay]);
  }

  async #flush(): Promise<void> {
    const { scope, storage, thrice, signal } = this.tools;
    signal.throwIfAborted();
    const piece = Buffer.concat(this.#held, this.#size);
    this.#held = [];
    this.#size = 0;
    const part = this.#part ?? (await this.#open());
    const n = part.pieces;
    part.hash.update(piece);
    part.bytes += piece.length;
    part.pieces += 1;
    const sent = thrice(() => storage.write(scope, part.key, n, piece))
      .catch((err: unknown) => {
        this.#failed.push(err);
      })
      .finally(() => this.#onWay.delete(sent));
    this.#onWay.add(sent);
    if (this.#onWay.size >= AT_ONCE) await Promise.race(this.#onWay);
    this.#check();
    if (part.pieces === EXPORT_PIECE.perPart) await this.#close();
  }

  async #open() {
    this.#n += 1;
    const key = this.tools.storage.newPart(this.tools.scope);
    await this.tools.store.begin(key, this.#n);
    this.#part = { key, hash: createHash('sha256'), bytes: 0, pieces: 0 };
    return this.#part;
  }

  async #close(): Promise<void> {
    const part = this.#part;
    if (!part) return;
    await Promise.all(this.#onWay);
    this.#check();
    await this.tools.store.end(part.key.id, {
      bytes: part.bytes,
      sha256: part.hash.digest('hex'),
    });
    this.#part = null;
  }

  #check(): void {
    if (this.#failed.length > 0) throw this.#failed[0];
  }
}
