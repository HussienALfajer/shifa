// The device in a patient's hands, as this browser knows it (slice B-02-10; spec B-02c criterion 6). The
// server is what locks the session; here what it shows is closed at once, in every tab, and the page the
// member was on is found again once they took the device back.
import type { QueryClient } from '@tanstack/react-query';
import type { ShellClient } from '../../client.ts';
import { isWithPatient } from '../../guard.ts';
import {
  askSessionAgain,
  askUntilAnswered,
  noteSwitch,
  type SessionState,
  type SessionView,
  sessionQueryKey,
} from '../../session.ts';
import { announceHanded } from '../../tabs.ts';
import { clearHeldMark, heldMark, isMarkedHeld, markHeld } from './held-mark.ts';

/** The session as `GET /auth/session` answers it once it is locked: nothing of a clinic. */
export const lockedOf = (session: SessionView): SessionView => ({
  ...session,
  withPatient: true,
  tenantId: null,
  branchId: null,
  roles: [],
  permissions: [],
});

const HANDED_KEY = 'shifa:handed';

/** This tab is the one the patient reads in; the others only say where the device is. */
export function isHandedHere(sessionId: string): boolean {
  try {
    return sessionStorage.getItem(HANDED_KEY) === sessionId;
  } catch {
    // Storage blocked: after a reload the device is taken back by its password.
    return false;
  }
}
function setHanded(sessionId: string | null): void {
  try {
    if (sessionId === null) sessionStorage.removeItem(HANDED_KEY);
    else sessionStorage.setItem(HANDED_KEY, sessionId);
  } catch {
    // As above.
  }
}

/** Before it is asked: should its answer be lost, the patient still reads in this tab. */
export function expectHanded(session: Pick<SessionView, 'sessionId'> | null): void {
  setHanded(session?.sessionId ?? null);
}

/** The session this tab shows as open; null: none, or it is locked here already. */
export function openHere(queryClient: QueryClient): SessionView | null {
  const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
  return known?.kind === 'signed-in' && !isWithPatient(known.session) ? known.session : null;
}

/** What this tab shows is closed now, whatever a read of the session that began before says. */
export async function closeHere(queryClient: QueryClient): Promise<void> {
  noteSwitch();
  await queryClient.cancelQueries({ queryKey: sessionQueryKey });
  const open = openHere(queryClient);
  if (open === null) return;
  const locked: SessionState = { kind: 'signed-in', session: lockedOf(open) };
  queryClient.setQueryData<SessionState>(sessionQueryKey, locked);
}

/**
 * The server took the hand-over: the chart leaves this screen before anything else is asked, so a network
 * that goes now does not leave it with the patient; nor does it in the other tabs, which find the mark.
 */
export async function lockHere(queryClient: QueryClient): Promise<void> {
  const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
  if (known?.kind !== 'signed-in') return;
  const { sessionId } = known.session;
  setHanded(sessionId);
  markHeld(sessionId);
  await closeHere(queryClient);
  announceHanded();
}

/** The session is open, as the server says: the patient who reads next does so where it is handed over, and
 * a mark of another session is over. */
export function noteOpen({ sessionId }: SessionView): void {
  setHanded(null);
  if (!isMarkedHeld(sessionId)) clearHeldMark();
}

/** The server may have locked or opened the session: its answer decides, however long it takes. */
export async function askWhoHolds(shell: ShellClient, queryClient: QueryClient): Promise<void> {
  const mark = heldMark();
  noteSwitch();
  await queryClient.cancelQueries({ queryKey: sessionQueryKey });
  await askSessionAgain(shell, queryClient).catch(() => askUntilAnswered(shell, queryClient));
  // It is with its member: a mark that a closed tab left behind says otherwise no more.
  if (openHere(queryClient) !== null) clearHeldMark(mark);
}

/** What the member took the device back from; both ids, or nothing. */
export interface Returned {
  readonly consentId: string;
  readonly patientId: string;
}
let returned: Returned | null = null;

/** Opened by the member's password: every tab goes back to where it was. */
export async function unlockHere(
  shell: ShellClient,
  queryClient: QueryClient,
  { consentId, patientId }: { consentId: string | null; patientId: string | null },
): Promise<void> {
  setHanded(null);
  clearHeldMark();
  returned = consentId === null || patientId === null ? null : { consentId, patientId };
  await askWhoHolds(shell, queryClient);
  announceHanded();
}

/** Whether the device came back just now from this patient: their consents are opened first. */
export const cameBackFrom = (patientId: string): boolean => returned?.patientId === patientId;
/** The consent it came back from, told once. */
export function takeReturned(patientId: string): string | null {
  if (returned?.patientId !== patientId) return null;
  const { consentId } = returned;
  returned = null;
  return consentId;
}
export function forgetReturned(): void {
  returned = null;
}
