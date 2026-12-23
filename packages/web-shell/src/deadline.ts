// How long the browser waits for the API, and how it spreads its retries. A link that hangs without
// closing (common on a weak line, or a stalled server) never fails on its own: without a limit
// reception would wait on it for minutes and never turn offline (OD-242). A request past its limit
// is aborted and throws, exactly as one the network refused.

/** The longest wait for an answer to begin (its status and headers). */
export const ANSWER_MS = 15_000;
/** The same for an outbox chunk: the server applies up to 50 commands before it answers. */
export const UPLOAD_MS = 30_000;
/** The longest wait for the whole answer: a day's snapshot may be slow to arrive on a weak line. */
export const WHOLE_MS = 60_000;
/**
 * A file's chunk (1 MiB, A-07-14): the answer begins only once the whole chunk is sent, which takes
 * over a minute on a weak line. Its last check and storing (commit) get the same.
 */
export const CHUNK_MS = 120_000;
/** The whole of a file of up to 20 MB coming down. */
export const FILE_MS = 300_000;

/** The statuses that mean the server is not there for now; a 500 is its own error, shown as one. */
const OUTAGE: ReadonlySet<number> = new Set([502, 503, 504]);

/** Whether an answer with this status counts as no answer at all: the device turns offline. */
export const isOutage = (status: number): boolean => OUTAGE.has(status);

/** Between half of `ms` and all of it, so devices cut off together do not come back together. */
export const jittered = (ms: number, random: () => number = Math.random): number =>
  Math.round(ms / 2 + (ms / 2) * random());

export class DeadlineError extends Error {
  override name = 'DeadlineError';
  constructor() {
    super('the server did not answer in time');
  }
}

/**
 * Runs `send` with a signal aborted when no answer began within `answerMs`, or when its body is
 * still arriving after `wholeMs`. `outer` is the caller's own signal, kept working.
 */
export async function withDeadline(
  send: (signal: AbortSignal) => Promise<Response>,
  answerMs: number = ANSWER_MS,
  outer?: AbortSignal,
  wholeMs: number = WHOLE_MS,
): Promise<Response> {
  const controller = new AbortController();
  const follow = () => {
    controller.abort(outer?.reason);
  };
  if (outer?.aborted) follow();
  else outer?.addEventListener('abort', follow, { once: true });
  // Left to run once the answer began: aborting a body already read does nothing.
  const whole = setTimeout(() => {
    controller.abort(new DeadlineError());
  }, wholeMs);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new DeadlineError();
      controller.abort(error);
      reject(error);
    }, answerMs);
  });
  try {
    return await Promise.race([send(controller.signal), late]);
  } catch (err) {
    clearTimeout(whole);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
