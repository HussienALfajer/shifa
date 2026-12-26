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

export function forgetReturn(): void {
  link = null;
  try {
    sessionStorage.removeItem(RETURN_KEY);
  } catch {
    // Storage blocked: nothing was kept.
  }
}
