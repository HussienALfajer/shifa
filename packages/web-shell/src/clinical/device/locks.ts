// One holder of a name at a time over the browser's tabs (slice A-07-16): Web Locks where there are
// any, else this page alone.

export type Release = () => void;

const held = new Map<string, Promise<void>>();

/** Waits for the name; null when `signal` ends the wait. The answer gives it back. */
export async function holdLock(name: string, signal: AbortSignal): Promise<Release | null> {
  const locks = (globalThis.navigator as Navigator | undefined)?.locks;
  if (locks?.request)
    return new Promise((resolve) => {
      locks
        .request(
          name,
          { signal },
          () =>
            new Promise<void>((release) => {
              resolve(release);
            }),
        )
        .catch(() => {
          resolve(null);
        });
    });
  while (held.has(name)) await held.get(name);
  if (signal.aborted) return null;
  return take(name);
}

/** Null when somebody has it now. */
export async function tryLock(name: string): Promise<Release | null> {
  const locks = (globalThis.navigator as Navigator | undefined)?.locks;
  if (locks?.request)
    return new Promise((resolve) => {
      locks
        .request(name, { ifAvailable: true }, (lock) => {
          if (lock !== null)
            return new Promise<void>((release) => {
              resolve(release);
            });
          resolve(null);
          return undefined;
        })
        .catch(() => {
          resolve(null);
        });
    });
  return held.has(name) ? null : take(name);
}

function take(name: string): Release {
  let done: Release = () => undefined;
  held.set(
    name,
    new Promise((resolve) => {
      done = resolve;
    }),
  );
  return () => {
    held.delete(name);
    done();
  };
}
