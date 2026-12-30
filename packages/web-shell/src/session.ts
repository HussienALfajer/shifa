// The session as the shell knows it (slice A-01-06): one TanStack Query entry, `['session']`,
// filled by GET /auth/session. A 401 is an answer (signed out, with the code), not an error, so
// it is never retried; other failures retry twice. Refetched whenever the window regains focus.
import type { Schemas } from '@shifa/api-client-ts';
import { type QueryClient, queryOptions, useQuery } from '@tanstack/react-query';
import { forgetRememberedPhone } from './auth/remembered-phone.ts';
import { forgetReturn, setLeaving } from './branch-change/return-kept.ts';
import { errorFacts, type ShellClient } from './client.ts';
import { clearHeldMark, heldMark, noteHeld } from './clinical/consents/held-mark.ts';
import { closeOutside } from './clinical/files/outside.ts';
import { isSupport, isWithPatient, type SignInReason } from './guard.ts';
import { anyOwed, forgetOwed, isOwed, rememberOwed } from './owed-sign-out.ts';
import { rememberSupportEnd } from './support/state.ts';
import { announceSignOut } from './tabs.ts';

export type SessionView = Schemas['SessionView'];

export type SessionState =
  | { kind: 'signed-in'; session: SessionView }
  | { kind: 'signed-out'; code: string; reason?: string };

export const sessionQueryKey = ['session'] as const;

export class SessionLoadError extends Error {
  override name = 'SessionLoadError';
}

/** The read that may finish a sign-out the server did not hear; one at a time. */
let finishing: Promise<SessionState> | null = null;

export function fetchSession(shell: ShellClient): Promise<SessionState> {
  if (!anyOwed()) return readSession(shell);
  finishing ??= readSession(shell).finally(() => {
    finishing = null;
  });
  return finishing;
}

/** Before a sign-in: a sign-out still on its way would end the new session instead. */
export async function owedSettled(): Promise<void> {
  await finishing?.catch(() => undefined);
}

/**
 * The server's own word of who holds the device (B-02-10), for every tab: what it says of a moment before
 * a hand-over, or before the device came back, moves no mark.
 */
function holding(): (session: SessionView) => void {
  const [mark, reading] = [heldMark(), readingSession()];
  return (session) => {
    if (isSupport(session)) return;
    if (!isWithPatient(session)) {
      clearHeldMark(mark);
      return;
    }
    // This may be the first this tab hears of it.
    closeOutside();
    if (reading() === 'current') noteHeld(session.sessionId);
  };
}

async function readSession(shell: ShellClient): Promise<SessionState> {
  const noteHolding = holding();
  const { data, error, response } = await shell.api.GET('/auth/session');
  if (data && isOwed(data.sessionId)) {
    // Left without a connection: ended now, and never shown to whoever opened the browser.
    const { response: left } = await shell.api.POST('/auth/sign-out');
    if (!left.ok && left.status !== 401)
      throw new SessionLoadError(`POST /auth/sign-out answered ${String(left.status)}`);
    forgetOwed();
    // Asked again: the 401 takes a page still open on that session to sign-in.
    return readSession(shell);
  }
  // A support session answers before the clinic's own, which may still be there after it.
  if (data) {
    if (data.support === null) forgetOwed();
    noteHolding(data);
    return { kind: 'signed-in', session: data };
  }
  if (response.status === 401) {
    const { code, reason } = errorFacts(error);
    if (reason !== 'support_ended') forgetOwed();
    return reason === undefined
      ? { kind: 'signed-out', code }
      : { kind: 'signed-out', code, reason };
  }
  throw new SessionLoadError(`GET /auth/session answered ${String(response.status)}`);
}

export function sessionQuery(shell: ShellClient) {
  return queryOptions({
    queryKey: sessionQueryKey,
    queryFn: () => fetchSession(shell),
    retry: (failures) => failures < 2,
    // Focus is watched by watchFocus(), which asks again on every focus, not only after a blur.
    refetchOnWindowFocus: false,
    // Every request is activity to the server: no background refetch keeps an unattended
    // session alive (the idle limit counts the person's activity only).
    refetchOnReconnect: false,
    staleTime: 30_000,
  });
}

export function useSession(shell: ShellClient): SessionState | undefined {
  return useQuery(sessionQuery(shell)).data;
}

/**
 * Asks for the session again whenever the page is shown or focused, so a session ended elsewhere
 * shows at once (A-01a criterion 9); the 401 then goes through the client's session-ended rule.
 * Returns the unsubscribe.
 */
export function watchFocus(queryClient: QueryClient): () => void {
  const ask = () => {
    if (document.visibilityState === 'hidden') return;
    void queryClient.invalidateQueries({ queryKey: sessionQueryKey });
  };
  globalThis.addEventListener('focus', ask);
  document.addEventListener('visibilitychange', ask);
  return () => {
    globalThis.removeEventListener('focus', ask);
    document.removeEventListener('visibilitychange', ask);
  };
}

const ownRotations = new Set<string>();

/**
 * This tab is about to put a rotated session of the same person into the cache: a change of
 * password (OD-92) or a TOTP enrolment from My account. The router keeps the page and what is
 * cached through that one change (A-01-10); any other new session id still clears it.
 */
export function expectOwnRotation(fromSessionId: string): void {
  ownRotations.add(fromSessionId);
}

/** True once for a session id this tab said it would rotate. */
export function takeOwnRotation(fromSessionId: string): boolean {
  return ownRotations.delete(fromSessionId);
}

let signOuts = 0;

/**
 * How many sign-outs this page started. A session read that began before one must not write its
 * answer into the cache: the press on «خروج» also fires the activity refresh (review finding 2).
 */
export function signOutCount(): number {
  return signOuts;
}

let switches = 0;

/** This tab's switch of clinic or branch was taken by the server. */
export function noteSwitch(): void {
  switches += 1;
}

/** Whether a read that begins now is still the newest word when it ends: no sign-out, no switch since. */
export function readingSession(): () => 'current' | 'signed-out' | 'switched' {
  const [outs, moves] = [signOuts, switches];
  return () => (signOuts !== outs ? 'signed-out' : switches !== moves ? 'switched' : 'current');
}

/**
 * Asks the server whose session this tab holds now, because another tab said that it changed: the
 * answer goes into the cache, where the router drops what was the previous session's; a 401 goes
 * through the client's session-ended rule. Rejects when no answer came.
 */
export async function askSessionAgain(shell: ShellClient, queryClient: QueryClient): Promise<void> {
  const reading = readingSession();
  const state = await fetchSession(shell);
  if (state.kind === 'signed-in' && reading() === 'current') {
    queryClient.setQueryData(sessionQueryKey, state);
  }
}

const ASK_AGAIN_MS = 500;
const ASK_AGAIN_MAX_MS = 30_000;

/**
 * The same until an answer comes: the server may work in another place than the page shows, and a write
 * would land there. Ends with a sign-out or a later switch, which ask for themselves.
 */
export async function askUntilAnswered(
  shell: ShellClient,
  queryClient: QueryClient,
): Promise<void> {
  const reading = readingSession();
  for (let wait = ASK_AGAIN_MS; ; wait = Math.min(ASK_AGAIN_MAX_MS, wait * 2)) {
    await new Promise((resolve) => setTimeout(resolve, wait));
    const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
    if (reading() !== 'current' || known?.kind !== 'signed-in') return;
    try {
      await askSessionAgain(shell, queryClient);
      return;
    } catch {
      // No answer yet.
    }
  }
}

/** True when the cached session is a support session (its sign-out ends the grant). */
export function cachedSupport(queryClient: QueryClient): boolean {
  const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
  return known?.kind === 'signed-in' && isSupport(known.session);
}

/**
 * Deletes a person's offline stores with nothing pending (A-05-13), for whoever's session it was:
 * the one signed in, or the one another person's sign-in replaced. Loaded on demand: admin web
 * never holds one. Never throws.
 */
export async function closePersonStores(
  userId: string,
  discardIn?: { tenantId: string; branchId: string | null },
): Promise<void> {
  try {
    const { closeStoresOf } = await import('./offline/lifetime.ts');
    await closeStoresOf(userId, discardIn);
  } catch {
    // Storage blocked or the module unavailable: nothing to delete.
  }
}

/**
 * The first read of the session on this page: the day that a browser closed without «خروج» kept in
 * plain text goes, whosever it was when nobody is signed in, else everybody's but this person's.
 * What was not sent stays for its own member and, with nobody signed in, so do refusals they have not
 * seen, until the day ends. A support session says nothing of the clinic session
 * beside it. Never throws.
 */
export async function dropLeftBehind(state: SessionState): Promise<void> {
  if (state.kind === 'signed-in' ? isSupport(state.session) : state.reason === 'support_ended') {
    return;
  }
  try {
    const { dropLeftStores } = await import('./offline/lifetime.ts');
    await dropLeftStores(state.kind === 'signed-in' ? state.session.userId : null);
  } catch {
    // Storage blocked or the module unavailable: nothing to delete.
  }
}

/** The signed-in person's stores, as they leave. Never throws. */
export async function closeOfflineStores(queryClient: QueryClient, discard = false): Promise<void> {
  const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
  if (known?.kind !== 'signed-in') return;
  const { userId, tenantId, branchId } = known.session;
  await closePersonStores(
    userId,
    discard && tenantId ? { tenantId, branchId: branchId ?? null } : undefined,
  );
}

/**
 * Ends the session on the server and forgets everything cached for it. Never throws: true when
 * the server answered 204 or 401 (already ended), false when the request failed (network, 5xx,
 * another refusal), so the caller can say
 * the session may still be open on the server. With `announce`, the app's other tabs are told
 * (they check with the server before they leave, `tabs.ts`).
 */
export async function signOut(
  shell: ShellClient,
  queryClient: QueryClient,
  announce?: SignInReason,
  /** The person confirmed «الخروج وحذفها»: pending changes go too (A-05-16). */
  discard = false,
): Promise<boolean> {
  signOuts += 1;
  // The person is leaving this computer: the remembered phone goes before the request, whatever
  // the answer (checkpoint 5 security review L2).
  if (announce === 'signed_out') forgetRememberedPhone();
  // Only the idle limit keeps the page for a return (A-13 criterion 17).
  if (announce !== 'idle') forgetReturn();
  setLeaving(announce);
  // Every way a session ends here (the person, the idle or 12-hour limit, a refused session):
  // the person's offline stores go unless changes wait in them (A-05-13, security review M1).
  // A sign-out the person chose asks first when changes wait (A-05-16, `sign-out-guard.tsx`).
  await closeOfflineStores(queryClient, discard);
  // A support session's one write is the end of its own grant: «خروج» ends it (A-02-10).
  const support = cachedSupport(queryClient);
  const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
  // Until the server hears it, the session is ended the next time it answers (A-07-16).
  const owed = known?.kind === 'signed-in' && !support ? known.session.sessionId : null;
  if (owed !== null) rememberOwed(owed);
  try {
    const { response } = support
      ? await shell.api.POST('/auth/support/end')
      : await shell.api.POST('/auth/sign-out');
    if (support && response.ok) rememberSupportEnd({ kind: 'self', endedAt: Date.now() });
    // 401: the session had already ended on the server, which is what was asked.
    const ended = response.ok || response.status === 401;
    if (ended && owed !== null) forgetOwed();
    return ended;
  } catch {
    return false;
  } finally {
    setLeaving(undefined);
    if (announce !== 'idle') forgetReturn();
    queryClient.clear();
    // Whoever comes next to this computer is not to find a patient's file in another tab.
    closeOutside();
    if (announce !== undefined) announceSignOut(announce);
  }
}
