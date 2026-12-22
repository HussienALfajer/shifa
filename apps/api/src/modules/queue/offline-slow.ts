// A queued command that met the statement limit (57014, OD-243): a slow database clears, and the
// command may be a payment, so the device keeps it and sends it again. One that is slow every
// time would hold the outbox for ever, so after `TRIES` it is refused like any failing command.
// Counted in this process's memory: a restart only gives it more tries.

/** Each try waits out the limit (8 s) and the device's back-off: a few minutes in all. */
export const TRIES = 5;
/** Commands remembered at once; the oldest is forgotten first. */
const REMEMBERED = 1_000;

export class SlowCommands {
  readonly #tries = new Map<string, number>();

  /** Whether the command may be sent again; false once it has had its tries. */
  again(commandId: string): boolean {
    const tries = (this.#tries.get(commandId) ?? 0) + 1;
    this.#tries.delete(commandId);
    if (tries >= TRIES) return false;
    this.#tries.set(commandId, tries);
    if (this.#tries.size > REMEMBERED) {
      const oldest = this.#tries.keys().next();
      if (!oldest.done) this.#tries.delete(oldest.value);
    }
    return true;
  }
}
