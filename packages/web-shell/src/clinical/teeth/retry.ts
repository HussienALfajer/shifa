// When what got no answer is tried again (slice B-01-05): later each time, until something answers.
export const TEETH_TIMES = { retryMs: 2000, retryMaxMs: 60_000 } as const;

export class Retry {
  readonly #again: () => void;
  #wait: number = TEETH_TIMES.retryMs;
  #timer: ReturnType<typeof setTimeout> | null = null;

  constructor(again: () => void) {
    this.#again = again;
  }
  later(): void {
    this.stop();
    const wait = this.#wait;
    this.#wait = Math.min(wait * 2, TEETH_TIMES.retryMaxMs);
    this.#timer = setTimeout(() => {
      this.#timer = null;
      this.#again();
    }, wait);
  }
  stop(): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
  }
  /** Something answered, or the connection is back. */
  reset(): void {
    this.#wait = TEETH_TIMES.retryMs;
  }
}
