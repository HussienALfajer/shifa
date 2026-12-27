// Where the home page's buttons go (slice A-13-03; spec A-13 criteria 1, 28): the main one is there at
// once, from the session's roles, before the server answers. Only a page that opens to the member is
// ever offered.
import { type ClinicPath, routeOf } from '../branch-change/clinic-routes.ts';
import { isSupport } from '../guard.ts';
import type { SessionView } from '../session.ts';
import type { Home } from './data.ts';

const opens = (session: SessionView, path: ClinicPath) => routeOf(path).opens(session);

type RoleName = SessionView['roles'][number]['role'];

/** The member's roles where they work now; a support session reads as the owner. */
function rolesHere(session: SessionView): ReadonlySet<RoleName> {
  if (isSupport(session)) return new Set(['owner']);
  const { tenantId, branchId } = session;
  return new Set(
    session.roles.flatMap((r) =>
      r.tenantId === tenantId &&
      (r.branchId === null || branchId === null || r.branchId === branchId)
        ? [r.role]
        : [],
    ),
  );
}

export const has = (session: SessionView, ...roles: RoleName[]): boolean => {
  const here = rolesHere(session);
  return roles.some((role) => here.has(role));
};

const MAIN = { my_queue: '/queue/mine', queue: '/queue', billing: '/billing' } as const;
const SECOND = { reports: '/reports', papers: '/papers' } as const;
export type MainPath = (typeof MAIN)[keyof typeof MAIN];
export type SecondPath = (typeof SECOND)[keyof typeof SECOND];

/** What the day's figures will be, for the place kept while they load. */
export const mainKindOf = (session: SessionView): Home['main'] =>
  has(session, 'doctor')
    ? 'my_queue'
    : has(session, 'receptionist', 'assistant', 'owner')
      ? 'queue'
      : 'billing';

export function mainPathOf(session: SessionView, home: Home | undefined): MainPath | null {
  const first = MAIN[home?.main ?? mainKindOf(session)];
  // A role whose key was taken away is not sent to a page that turns it back.
  const all = [first, ...Object.values(MAIN)];
  return all.find((path) => opens(session, path)) ?? null;
}

export function secondPathOf(session: SessionView, home: Home | undefined): SecondPath | null {
  const second =
    home === undefined
      ? has(session, 'assistant') && opens(session, '/papers')
        ? 'papers'
        : has(session, 'owner')
          ? 'reports'
          : null
      : home.second;
  if (second === null) return null;
  const path = SECOND[second];
  return opens(session, path) ? path : null;
}

export const opensHours = (session: SessionView): boolean => opens(session, '/account/hours');
export const opensReport = (session: SessionView): boolean => opens(session, '/reports');
