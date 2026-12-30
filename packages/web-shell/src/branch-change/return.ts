// Back to one's page after an automatic sign-out (slice A-13-04; spec A-13 criteria 16 to 18; OD-329).
// The tab keeps the route's name, its ids and the ids of the person, the clinic and the branch, never
// the rest of the address. It is followed once, for the same person in the same place, and only to a
// route of the app's own list; anything else is forgotten without a word.
import type { AnyRouter } from '@tanstack/react-router';
import { isWithPatient } from '../guard.ts';
import type { SessionState, SessionView } from '../session.ts';
import { type ClinicPath, isClinicPath, routeOf } from './clinic-routes.ts';
import { forgetReturn, holdLink, linkHeld, RETURN_KEY } from './return-kept.ts';

export const RETURN_WITHIN_MS = 12 * 3_600_000;
/** How long a television shows one code. */
const CODE_LIVES_MS = 10 * 60_000;

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** An id, a month, or a report's key: what the addresses of the list hold. */
const PARAM = /^(?:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|\d{4}-\d{2}|[a-z_]{1,40})$/i;

export interface Return {
  to: ClinicPath;
  params: Record<string, string>;
}

interface Kept extends Return {
  userId: string;
  tenantId: string;
  branchId: string | null;
  at: number;
}

const idOf = (value: unknown): value is string => typeof value === 'string' && ID.test(value);

/** What was kept, when every part has the shape it was written in. */
export function readKept(raw: string | null): Kept | null {
  if (raw === null) return null;
  try {
    const kept = JSON.parse(raw) as Partial<Record<keyof Kept, unknown>> | null;
    if (typeof kept !== 'object' || kept === null) return null;
    const { to, params, userId, tenantId, branchId, at } = kept;
    if (!isClinicPath(to) || typeof params !== 'object' || params === null) return null;
    if (!idOf(userId) || !idOf(tenantId) || !(branchId === null || idOf(branchId))) return null;
    if (typeof at !== 'number' || !Number.isFinite(at)) return null;
    // The route's own parameters, each of them and nothing more.
    const names = [...to.matchAll(/\$(\w+)/g)].map(([, name = '']) => name);
    const given = params as Record<string, unknown>;
    const own: Record<string, string> = {};
    for (const name of names) {
      const value = given[name];
      if (typeof value !== 'string' || !PARAM.test(value)) return null;
      own[name] = value;
    }
    return { to, params: own, userId, tenantId, branchId, at };
  } catch {
    return null;
  }
}

function read(): Kept | null {
  try {
    return readKept(sessionStorage.getItem(RETURN_KEY));
  } catch {
    return null;
  }
}

/**
 * The idle limit is ending `state`'s session on the page now open. The hours count from `endedAt`, when
 * the limit was reached: a computer that slept says so only as it wakes.
 */
export function keepReturn(
  router: AnyRouter,
  state: SessionState | undefined,
  endedAt?: number,
): void {
  // The device is with a patient: the page it went from is kept already (B-02-10).
  if (state?.kind === 'signed-in' && isWithPatient(state.session)) return;
  forgetReturn();
  if (state?.kind !== 'signed-in') return;
  const { userId, tenantId, branchId, support } = state.session;
  if (support !== null || tenantId === null) return;
  const match = router.state.matches.at(-1);
  const to: unknown = match?.routeId;
  if (match === undefined || !isClinicPath(to) || to === '/') return;
  const kept: Kept = {
    to,
    params: match.params as Record<string, string>,
    userId,
    tenantId,
    branchId: branchId ?? null,
    at: Math.min(Date.now(), endedAt ?? Date.parse(state.session.idleExpiresAt)),
  };
  try {
    sessionStorage.setItem(RETURN_KEY, JSON.stringify(kept));
  } catch {
    // Storage blocked: the next sign-in goes home.
  }
}

const PAIRING: ClinicPath = '/settings/screens/add';

/** A page asked for without a finished session: only the pairing link is remembered, by its code. */
export function holdPairingLink(pathname: string, search: Record<string, unknown>): void {
  if (pathname !== PAIRING) return;
  const code = search['code'];
  if ((typeof code === 'string' || typeof code === 'number') && /^\d{6}$/.test(String(code))) {
    holdLink({ code, at: Date.now() });
  }
}

const fresh = (at: number, within: number): boolean => {
  const age = Date.now() - at;
  return age >= 0 && age <= within;
};

/** Somebody else is signed in: what the last person left is not theirs. */
export function forgetReturnOfAnother(session: SessionView): void {
  const kept = read();
  if (kept !== null && kept.userId !== session.userId) {
    const link = linkHeld();
    forgetReturn();
    holdLink(link);
  }
}

/**
 * Where a finished session that reached `pathname` goes instead, or null to stay. Reaching any page but
 * the home page uses it up, and so does a home page with nowhere to go.
 */
export function followReturn(
  session: SessionView,
  pathname: string,
): (Return & { search?: { code: string | number } }) | null {
  if (pathname === '/') {
    const link = linkHeld();
    if (link !== null && fresh(link.at, CODE_LIVES_MS) && routeOf(PAIRING).opens(session)) {
      return { to: PAIRING, params: {}, search: { code: link.code } };
    }
    const kept = read();
    if (
      kept !== null &&
      session.support === null &&
      kept.userId === session.userId &&
      kept.tenantId === session.tenantId &&
      kept.branchId === (session.branchId ?? null) &&
      fresh(kept.at, RETURN_WITHIN_MS) &&
      routeOf(kept.to).opens(session)
    ) {
      return { to: kept.to, params: kept.params };
    }
  }
  forgetReturn();
  return null;
}
