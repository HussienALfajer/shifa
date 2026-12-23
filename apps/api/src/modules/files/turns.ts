// Work that needs much memory, a few at a time per process: the rest wait their turn, and beyond
// `waiting` a clinic's callers are told to come back (503). A place that comes free goes first to a
// clinic with nothing running, so one clinic's many files hold another's back by one file at most.
import { ServiceUnavailableException } from '@nestjs/common';

interface Waiting {
  clinic: string;
  start: () => void;
}

export class Turns {
  /** The clinic of each piece of work running. */
  readonly #running: string[] = [];
  readonly #queue: Waiting[] = [];

  constructor(
    private readonly atOnce: number,
    /** Of one clinic; all together four times that. */
    private readonly waiting: number,
  ) {}

  async take<T>(clinic: string, work: () => Promise<T>): Promise<T> {
    if (this.#running.length >= this.atOnce) {
      const mine = this.#queue.filter((w) => w.clinic === clinic).length;
      if (mine >= this.waiting || this.#queue.length >= 4 * this.waiting) {
        throw new ServiceUnavailableException();
      }
      await new Promise<void>((start) => this.#queue.push({ clinic, start }));
    } else {
      this.#running.push(clinic);
    }
    try {
      return await work();
    } finally {
      this.#running.splice(this.#running.indexOf(clinic), 1);
      this.#next();
    }
  }

  /** The place is taken before the waiting one runs, so nobody slips in between. */
  #next(): void {
    const idle = this.#queue.findIndex((w) => !this.#running.includes(w.clinic));
    const [next] = this.#queue.splice(Math.max(0, idle), 1);
    if (!next) return;
    this.#running.push(next.clinic);
    next.start();
  }
}
