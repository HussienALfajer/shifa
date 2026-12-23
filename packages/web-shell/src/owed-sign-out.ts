// A sign-out the server did not hear (slice A-07-16, ADR-0057): the person left this browser without a
// connection, so their cookie still opens their session. Its id (no secret: the cookie is not
// readable) is remembered, and the first answer that names it ends it before anybody uses it.

const KEY = 'shifa:sign-out-owed';

export function rememberOwed(sessionId: string): void {
  try {
    localStorage.setItem(KEY, sessionId);
  } catch {
    // Storage refused: the notice on the sign-in page still says it.
  }
}

export function forgetOwed(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was remembered.
  }
}

const read = (): string | null => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export const isOwed = (sessionId: string): boolean => read() === sessionId;

/** The last person here left, and the server has not said yet whose session this browser has. */
export const anyOwed = (): boolean => read() !== null;
