// Where the way back is kept (slice A-13-04; spec A-13 criteria 16 to 18), and how it is erased. Apart from
// `return.ts` and importing nothing, because `session.ts` erases it at every sign-out.

export const RETURN_KEY = 'shifa:return';

/** The television's pairing link, opened signed out: its code, in memory only. */
export interface PairingLink {
  code: string | number;
  at: number;
}
let link: PairingLink | null = null;

export const linkHeld = (): PairingLink | null => link;
export function holdLink(next: PairingLink | null): void {
  link = next;
}

/** Why this tab is signing out, while the server is asked. */
let leaving: string | undefined;
export function setLeaving(reason: string | undefined): void {
  leaving = reason;
}

/**
 * What ended the session, for the way back only: a sign-out this tab chose wins; when the server names no
 * reason, or «ended» because another request of the same idle limit came first, it is this tab's own
 * sign-out or the one another tab told of.
 */
export function causeOfEnd(said: string | undefined, otherTab: string | undefined): string {
  if (leaving !== undefined && leaving !== 'idle') return leaving;
  if (said !== undefined && said !== 'ended') return said;
  return leaving ?? otherTab ?? 'ended';
}

export function forgetReturn(): void {
  link = null;
  try {
    sessionStorage.removeItem(RETURN_KEY);
  } catch {
    // Storage blocked: nothing was kept.
  }
}
