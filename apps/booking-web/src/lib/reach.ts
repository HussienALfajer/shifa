// How the site reaches the API. A connection is kept for the next request, and the API may close it
// at the very moment it is used again (a slow machine, a restart): the request breaks with no answer.
// A read is asked once more, within the same patience; one that changes something never is, because
// nobody knows whether it arrived (`call()` in the browser holds to the same rule).
const PAUSE = 100;

interface Reach extends Omit<RequestInit, 'signal'> {
  /** Milliseconds until the site gives up, both tries together. */
  patience: number;
}

export async function reach(url: string, { patience, ...asked }: Reach): Promise<Response> {
  const signal = AbortSignal.timeout(patience);
  const init: RequestInit = { ...asked, redirect: 'manual', cache: 'no-store', signal };
  try {
    return await fetch(url, init);
  } catch (broken) {
    if ((asked.method ?? 'GET') !== 'GET' || signal.aborted) throw broken;
    // Other kept connections were closed with it: a moment to notice.
    await new Promise((resolve) => setTimeout(resolve, PAUSE));
    return fetch(url, init);
  }
}
