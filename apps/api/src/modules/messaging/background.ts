// Work that goes on after its answer (A-09-02): a gateway call must not hold a webhook, nor a page.
// One queue per key, so a clinic's messages leave one after another; awaited at shutdown.
import { Injectable, Logger } from '@nestjs/common';
import { describeError } from '../../platform/errors.ts';

@Injectable()
export class Background {
  readonly #log = new Logger('Messaging');
  readonly #tails = new Map<string, Promise<void>>();

  run(key: string, work: () => Promise<unknown>): void {
    const tail = (this.#tails.get(key) ?? Promise.resolve())
      .then(work)
      .then(
        () => undefined,
        (err: unknown) => {
          this.#log.error({ err: describeError(err) }, 'messaging work failed');
        },
      )
      .finally(() => {
        if (this.#tails.get(key) === tail) this.#tails.delete(key);
      });
    this.#tails.set(key, tail);
  }

  /** Resolves once nothing is running or waiting. */
  async settled(): Promise<void> {
    while (this.#tails.size > 0) await Promise.all(this.#tails.values());
  }
}
