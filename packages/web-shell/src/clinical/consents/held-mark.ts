// That the device is with a patient, kept in this browser beside the server's lock (slice B-02-10; spec
// B-02c criterion 6): a tab that was open before hides the clinic by it at once, also without a network, and
// the sign-in page fills nothing in for whoever holds the device. The tabs share one session, so a mark
// counts for a tab of whatever session. It holds the id of the session and nothing else. It never opens
// anything: only the server's answer does, and takes it away. Imports nothing.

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
/** The hand-over was taken: a mark of its own, whatever stood before. */
export function markHeld(sessionId: string): void {
  try {
    localStorage.setItem(KEY, `${sessionId} ${crypto.randomUUID()}`);
  } catch {
    // As above.
  }
}
/** Learned of the server, where the answer of the hand-over itself never came. */
export function noteHeld(sessionId: string): void {
  if (heldMark() === null) markHeld(sessionId);
}
/** `mark`: only while it is still this one; a hand-over since stays. */
export function clearHeldMark(mark: string | null = heldMark()): void {
  if (mark === null || heldMark() !== mark) return;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // As above.
  }
}

/** Calls `listener` whenever this tab may find the mark: another tab wrote it, or this one woke up. */
export function onMayBeHeld(listener: () => void): () => void {
  const onStorage = ({ key }: StorageEvent) => {
    if (key === KEY) listener();
  };
  globalThis.addEventListener('storage', onStorage);
  // A tab the browser had put to sleep hears nothing until it is brought to the front.
  globalThis.addEventListener('pageshow', listener);
  globalThis.addEventListener('focus', listener);
  document.addEventListener('visibilitychange', listener);
  return () => {
    globalThis.removeEventListener('storage', onStorage);
    globalThis.removeEventListener('pageshow', listener);
    globalThis.removeEventListener('focus', listener);
    document.removeEventListener('visibilitychange', listener);
  };
}
