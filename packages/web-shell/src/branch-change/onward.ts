// A change of branch that goes on to a page of the new branch (slice A-13-03; spec A-13 criteria 27, 28):
// an item of the home page switches first and then opens its list. The router asks here once the old
// branch's answers are gone, so the page is never drawn in the old branch, nor home drawn twice.
import type { AnyRouter } from '@tanstack/react-router';

export interface Onward {
  /** The branch it waits for: a change to another one is not this one. */
  branchId: string;
  go: (router: AnyRouter) => Promise<unknown>;
}

let onward: Onward | null = null;

/** Said before the switch is asked for; null when it was refused or the page was left. */
export function setOnward(next: Onward | null): void {
  onward = next;
}

/** What to do now that `branchId` is worked in, once. */
export function takeOnward(branchId: string | null): Onward | null {
  const next = onward;
  onward = null;
  return next?.branchId === branchId ? next : null;
}
