// That the device is with a patient, kept in this browser beside the server's lock (slice B-02-10; spec
// B-02c criterion 6): a tab that was open before hides the clinic by it at once, also without a network, and
// the sign-in page fills nothing in for whoever holds the device. It holds the id of the session and
// nothing else. It never opens anything: only the server's answer does. Imports nothing.

const KEY = 'shifa:with-patient';

/** The mark as it stands; a later hand-over writes another one. */
export function heldMark(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    // Storage blocked: the other tabs are told by the server's answer alone.
    return null;
  }
}
export function markHeld(sessionId: string): void {
  try {
    localStorage.setItem(KEY, `${sessionId} ${crypto.randomUUID()}`);
  } catch {
    // As above.
  }
}
export const isMarkedHeld = (sessionId: string): boolean => heldMark()?.split(' ')[0] === sessionId;

/** `mark`: only while it is still this one; a hand-over since stays. */
export function clearHeldMark(mark: string | null = heldMark()): void {
  if (mark === null || heldMark() !== mark) return;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // As above.
  }
}
/** Another tab wrote it. */
export const isMarkOfHeld = (event: StorageEvent): boolean => event.key === KEY;
