// Turns for the long reports (slice A-12-02, security review M2): a year read whole takes seconds of
// the database's processors and memory, so only a few run at once in this process and fewer of one
// clinic; the others wait their turn, first come first served, holding no connection meanwhile.

export interface TurnLimits {
  /** At once in the process. */
  all: number;
  /** At once for one clinic. */
  each: number;
  /** Waiting in the process, half of them of one clinic at most; one more is refused. */
  waiting: number;
}

interface Waiting {
  owner: string;
  start: () => void;
}

export class Turns {
  readonly #running = new Map<string, number>();
  #waiting: Waiting[] = [];

  constructor(
    private readonly limits: TurnLimits,
    private readonly refusal: () => Error,
  ) {}

  /** Runs `fn` when it is `owner`'s turn; throws the refusal when too many wait already. */
  async run<T>(owner: string, fn: () => Promise<T>): Promise<T> {
    if (this.#free(owner)) this.#take(owner);
    else {
      const own = this.#waiting.filter((w) => w.owner === owner).length;
      const { waiting } = this.limits;
      if (this.#waiting.length >= waiting || own >= Math.ceil(waiting / 2)) throw this.refusal();
      await new Promise<void>((start) => this.#waiting.push({ owner, start }));
    }
    try {
      return await fn();
    } finally {
      this.#leave(owner);
    }
  }

  #free(owner: string): boolean {
    const all = [...this.#running.values()].reduce((n, r) => n + r, 0);
    return all < this.limits.all && (this.#running.get(owner) ?? 0) < this.limits.each;
  }

  #take(owner: string): void {
    this.#running.set(owner, (this.#running.get(owner) ?? 0) + 1);
  }

  #leave(owner: string): void {
    const left = (this.#running.get(owner) ?? 1) - 1;
    if (left > 0) this.#running.set(owner, left);
    else this.#running.delete(owner);
    const next = this.#waiting.find((w) => this.#free(w.owner));
    if (!next) return;
    this.#waiting = this.#waiting.filter((w) => w !== next);
    // Taken here, before it starts, so that nobody slips in between.
    this.#take(next.owner);
    next.start();
  }
}
