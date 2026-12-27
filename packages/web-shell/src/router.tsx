// The shell's router (slice A-01-06): the same few routes in both apps, each guarded by
// decideRoute() in `beforeLoad`, and the mid-session rule: a 401 while a session was known clears
// every cached query and goes to sign-in with the reason. Pages are placeholders until A-01-07.
import { hashKey, type QueryClient } from '@tanstack/react-query';
import {
  createBrowserHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  type RouterHistory,
  redirect,
} from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { forgetHeldInvitation, hasHeldInvitation } from './auth/held-invitation.ts';
import {
  changeBranch,
  endNoticeAway,
  onlyBranchChanged,
  type SignedIn,
} from './branch-change/follow.ts';
import { setBranchNotice } from './branch-change/notice.tsx';
import { setOnward } from './branch-change/onward.ts';
import { BranchOutlet } from './branch-change/rebuild.tsx';
import {
  followReturn,
  forgetReturnOfAnother,
  holdPairingLink,
  keepReturn,
} from './branch-change/return.ts';
import { causeOfEnd, forgetReturn } from './branch-change/return-kept.ts';
import type { ShellClient } from './client.ts';
import { decideRoute, owesMfa, type RouteKind, type ShellApp } from './guard.ts';
import { anyOwed, isOwed } from './owed-sign-out.ts';
import { type AdminPages, adminRoutes } from './router-admin.ts';
import { type ClinicPages, clinicRoutes } from './router-clinic.tsx';
import {
  askSessionAgain,
  askUntilAnswered,
  closeOfflineStores,
  closePersonStores,
  dropLeftBehind,
  fetchSession,
  noteSwitch,
  type SessionState,
  sessionQuery,
  sessionQueryKey,
  signOut,
  takeOwnRotation,
} from './session.ts';
import { HeardSwitch } from './switcher/now-in.tsx';
import { onOtherTabSignOut, onOtherTabSwitch } from './tabs.ts';
import { IdleBoundary } from './use-idle.tsx';

export type { ShellApp } from './guard.ts';

/** A page: a function component without props (the router's route component). */
type ComponentType = () => ReactNode;

export interface ShellPages extends ClinicPages, AdminPages {
  signIn: ComponentType;
  mfa: ComponentType;
  home: ComponentType;
  about: ComponentType;
  /** Clinic web only: the setup link page and the page naming admin web. */
  setup?: ComponentType;
  /** Clinic web only: «نسيت كلمة المرور» (A-09-05); a super admin's way is a recovery code. */
  forgotPassword?: ComponentType;
  adminWeb?: ComponentType;
  /** Clinic web only: the clinic chooser with its branch step (A-01-07 checkpoint 4). */
  choose?: ComponentType;
  /** Clinic web only: the owner's team (A-01-08 checkpoint 3); `?branch=` from a branch card. */
  team?: ComponentType;
  /** Clinic web only: the support hand-off (`/support#<token>`) and its ended page (A-02-10). */
  supportHandoff?: ComponentType;
  supportEnded?: ComponentType;
  notFound?: ComponentType;
}

export interface ShellRouterContext {
  app: ShellApp;
  shell: ShellClient;
  queryClient: QueryClient;
}

export interface SignInSearch {
  reason?: string;
  /** With `reason=idle` from the page's own timer: the idle limit it ran, for the notice. */
  minutes?: number;
}

const signInSearch = (search: Record<string, unknown>): SignInSearch => {
  const reason = search['reason'];
  if (typeof reason !== 'string' || reason === '') return {};
  const minutes = Number(search['minutes']);
  return reason === 'idle' && Number.isInteger(minutes) && minutes > 0 && minutes <= 1440
    ? { reason, minutes }
    : { reason };
};

export interface TeamSearch {
  /** A branch's id: the team of that branch only (improvement e). */
  branch?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const teamSearch = (search: Record<string, unknown>): TeamSearch => {
  const branch = search['branch'];
  return typeof branch === 'string' && UUID.test(branch) ? { branch } : {};
};

export interface ClinicSearch {
  /** The tab a link opens the clinic at: «الرسائل» from «واتساب المنصة» (A-09-05). */
  tab?: 'messages';
}

const clinicSearch = (search: Record<string, unknown>): ClinicSearch =>
  search['tab'] === 'messages' ? { tab: 'messages' } : {};

const searchFor = (reason: string | undefined): SignInSearch =>
  reason === undefined || reason === 'unauthorized' ? {} : { reason };

/** How long a sign-out the server did not hear may take to be heard before sign-in shows. */
const UNHEARD_MS = 2000;

/**
 * The person here left and the server has not heard it (A-07-16): signed out, whatever it answers or
 * does not. Waiting longer would leave the page they left on the screen, a patient's chart with it.
 */
async function leftUnheard(shell: ShellClient): Promise<SessionState> {
  const left: SessionState = { kind: 'signed-out', code: 'unauthorized' };
  if (!navigator.onLine) return left;
  return Promise.race([
    fetchSession(shell),
    new Promise<SessionState>((resolve) => {
      setTimeout(() => {
        resolve(left);
      }, UNHEARD_MS);
    }),
  ]).catch(() => left);
}

/** The session, asked again whenever the last answer was "signed out". */
async function loadSession(context: ShellRouterContext): Promise<SessionState> {
  const { app, shell, queryClient } = context;
  const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
  // Who signed in since is not who left.
  const another = known?.kind === 'signed-in' && !isOwed(known.session.sessionId);
  if (anyOwed() && !another) {
    const left = await leftUnheard(shell);
    if (left.kind === 'signed-out') return left;
  }
  // The cached answer when there is one (staleTime 'static': never refetched here), else a fetch.
  const state = await queryClient.query({ ...sessionQuery(shell), staleTime: 'static' });
  if (state.kind === 'signed-out') queryClient.removeQueries({ queryKey: sessionQueryKey });
  // Not known before: this browser may have been closed on somebody's reception day (audit S-1).
  if (app === 'clinic' && known === undefined) void dropLeftBehind(state);
  return state;
}

function guard(kind: RouteKind) {
  return async ({
    context,
    location,
  }: {
    context: ShellRouterContext;
    location: { pathname: string; search: object };
  }) => {
    if (kind === 'open') return;
    const state = await loadSession(context);
    const outcome = decideRoute(context.app, kind, state);
    if (context.app === 'clinic') {
      if (state.kind === 'signed-in') forgetReturnOfAnother(state.session);
      // A television's pairing link, opened signed out (A-13 criterion 18).
      if (outcome.action === 'redirect' && ['/sign-in', '/mfa', '/choose'].includes(outcome.to)) {
        holdPairingLink(location.pathname, location.search as Record<string, unknown>);
      }
    }
    // Signed in to answer an invitation (A-01-08): a finished session on clinic web goes back to
    // the invitation, whose token waits in memory (auth/held-invitation.ts).
    const finished =
      outcome.action === 'stay' ||
      (outcome.action === 'redirect' && ['/choose', '/settings/export'].includes(outcome.to));
    if (
      context.app === 'clinic' &&
      (kind === 'signed-in' || kind === 'choose' || kind === 'export') &&
      finished &&
      hasHeldInvitation()
    ) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- the router's redirect
      throw redirect({ to: '/setup' });
    }
    // A session sent elsewhere (a super admin to admin web, a refused session signed out) will
    // never answer it: the next person on this tab must not be shown it.
    if (
      outcome.action === 'sign-out' ||
      (outcome.action === 'redirect' && outcome.to === '/admin-web')
    ) {
      forgetHeldInvitation();
    }
    if (outcome.action === 'stay') {
      if (context.app !== 'clinic' || state.kind !== 'signed-in') return;
      if (kind !== 'signed-in' && kind !== 'export') return;
      // Back to the page an idle sign-out took them from (A-13 criterion 16).
      const back = followReturn(state.session, location.pathname);
      if (back === null) return;
      const { to, params, search } = back;
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- the router's redirect
      throw redirect({ to, params, ...(search ? { search } : {}), replace: true } as never);
    }
    if (outcome.action === 'sign-out') {
      await signOut(context.shell, context.queryClient);
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- the router's redirect
      throw redirect({ to: '/sign-in', search: { reason: outcome.reason } });
    }
    if (outcome.to === '/support/ended') {
      // The session's answer is not cached: the page reads what the 401 said (support/state.ts).
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- the router's redirect
      throw redirect({ to: '/support/ended' });
    }
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- the router's redirect
    throw redirect(
      outcome.to === '/sign-in'
        ? { to: '/sign-in', search: searchFor(outcome.reason) }
        : { to: outcome.to },
    );
  };
}

export function buildRouteTree(app: ShellApp, pages: ShellPages) {
  const root = createRootRouteWithContext<ShellRouterContext>()({
    // The idle limit runs here, once for every page (security review L1).
    component: () => (
      <IdleBoundary>
        {app === 'clinic' && <HeardSwitch />}
        <BranchOutlet />
      </IdleBoundary>
    ),
    ...(pages.notFound ? { notFoundComponent: pages.notFound } : {}),
  });
  const route = (path: string, kind: RouteKind, component: ComponentType) =>
    createRoute({ getParentRoute: () => root, path, beforeLoad: guard(kind), component });
  const signIn = createRoute({
    getParentRoute: () => root,
    path: '/sign-in',
    validateSearch: signInSearch,
    beforeLoad: guard('signed-out'),
    component: pages.signIn,
  });
  const team =
    app === 'clinic' && pages.team
      ? [
          createRoute({
            getParentRoute: () => root,
            path: '/team',
            validateSearch: teamSearch,
            beforeLoad: guard('signed-in'),
            component: pages.team,
          }),
        ]
      : [];
  const clinic =
    app === 'admin' && pages.clinic
      ? [
          createRoute({
            getParentRoute: () => root,
            path: '/clinics/$id',
            validateSearch: clinicSearch,
            beforeLoad: guard('signed-in'),
            component: pages.clinic,
          }),
        ]
      : [];
  const children = [
    signIn,
    ...team,
    ...clinic,
    route('/mfa', 'mfa', pages.mfa),
    route('/', 'signed-in', app === 'admin' && pages.clinics ? pages.clinics : pages.home),
    route('/about', 'open', pages.about),
  ];
  // The setup link page serves both apps (a super admin's link opens on admin web).
  if (pages.setup) children.push(route('/setup', 'open', pages.setup));
  if (app === 'clinic' && pages.forgotPassword) {
    children.push(route('/forgot-password', 'signed-out', pages.forgotPassword));
  }
  if (app === 'clinic' && pages.adminWeb) {
    children.push(route('/admin-web', 'admin-web', pages.adminWeb));
  }
  if (app === 'clinic' && pages.choose) children.push(route('/choose', 'choose', pages.choose));
  if (app === 'clinic' && pages.supportHandoff) {
    children.push(route('/support', 'open', pages.supportHandoff));
  }
  if (app === 'clinic' && pages.supportEnded) {
    children.push(route('/support/ended', 'open', pages.supportEnded));
  }
  if (app === 'clinic') {
    children.push(...clinicRoutes(pages, (path, page) => route(path, 'signed-in', page)));
    if (pages.clinicExport) {
      children.push(route('/settings/export', 'export', pages.clinicExport));
    }
  }
  if (app === 'admin') {
    children.push(...adminRoutes(pages, (path, page) => route(path, 'signed-in', page)));
  }
  return root.addChildren(children);
}

/**
 * A new session id for the same person and clinic, from a session that still owed the second
 * factor to one that passed it: the cookie rotated by enrol/confirm or the challenge.
 */
function isMfaRotation(previous: SessionState | undefined, next: SignedIn): boolean {
  if (previous?.kind !== 'signed-in') return false;
  const a = previous.session;
  const b = next.session;
  // Before the second factor no clinic route answers, so nothing cached belongs to a clinic: a
  // session that had none may name one now.
  const sameClinic = a.tenantId === b.tenantId || a.tenantId === null;
  // `owesMfa`, not "not verified": a staff session without TOTP is complete and reads clinic
  // routes; its successor gets no exception (security review L3).
  return a.userId === b.userId && sameClinic && owesMfa(a) && b.mfa === 'verified';
}

/**
 * A rotation this tab asked for (a change of password, a TOTP enrolment from My account): the
 * same person, clinic and branch, from the session id it named (`expectOwnRotation`).
 */
function isOwnRotation(previous: SessionState | undefined, next: SignedIn): boolean {
  if (previous?.kind !== 'signed-in') return false;
  const a = previous.session;
  const b = next.session;
  if (a.userId !== b.userId || a.tenantId !== b.tenantId || a.branchId !== b.branchId) {
    return false;
  }
  return takeOwnRotation(a.sessionId);
}

export interface ShellRouterOptions extends ShellRouterContext {
  pages: ShellPages;
  history?: RouterHistory;
}

export function createShellRouter({ app, shell, queryClient, pages, history }: ShellRouterOptions) {
  const router = createRouter({
    routeTree: buildRouteTree(app, pages),
    context: { app, shell, queryClient },
    history: history ?? createBrowserHistory(),
    defaultPreload: false,
    // A single-page app, never rendered on a server: redirects always navigate.
    isServer: false,
  });
  // Another tab signed out: while this tab asks the server, a 401 names that tab's reason.
  let otherTab: string | undefined;
  const forget = () => {
    // The session ended mid-way (A-05-13): its empty offline stores go; pending changes stay.
    void closeOfflineStores(queryClient);
    queryClient.clear();
  };
  /** Only the idle limit keeps the page for the same person's return (A-13 criteria 16, 17). */
  const leavePage = (reason: string) => {
    if (app !== 'clinic') return;
    if (reason === 'idle') keepReturn(router, queryClient.getQueryData(sessionQueryKey));
    else forgetReturn();
  };
  const toSignIn = (reason: string) =>
    void router.navigate({ to: '/sign-in', search: searchFor(reason), ignoreBlocker: true });
  // Mid-session only: a 401 for a visitor who never had a session is the guard's business.
  const offEnded = shell.onSessionEnded((code, reason) => {
    const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
    if (known?.kind !== 'signed-in') return;
    const why = reason ?? otherTab ?? code;
    leavePage(causeOfEnd(reason, otherTab));
    forget();
    // A support grant that ended: the page that says how, never sign-in (A-02-10).
    if (reason === 'support_ended' && app === 'clinic') {
      void router.navigate({ to: '/support/ended', ignoreBlocker: true });
      return;
    }
    toSignIn(why);
  });
  /**
   * The other tab's sign-out did not reach the server (A-07-16): this tab shows the same person's
   * session, so it closes too, without asking. What was typed here stays on the device.
   */
  const leftUnheardHere = (reason: string): boolean => {
    const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
    if (known?.kind !== 'signed-in' || !isOwed(known.session.sessionId)) return false;
    leavePage(reason);
    forget();
    toSignIn(reason);
    return true;
  };
  // Never on the message alone: the server's answer decides (tabs.ts), or what that tab left owed.
  const offTabs = onOtherTabSignOut((tabReason) => {
    // «خروج» in one tab ends what every tab kept.
    if (tabReason !== 'idle') forgetReturn();
    const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
    if (known?.kind !== 'signed-in' || leftUnheardHere(tabReason)) return;
    otherTab = tabReason;
    void askSessionAgain(shell, queryClient)
      .catch(() => leftUnheardHere(tabReason))
      .finally(() => {
        otherTab = undefined;
      });
  });
  // Another tab changed the clinic or the branch: the session, and with it every write, is there
  // already, whatever a read begun before it says. Unanswered, it is asked again until it is.
  const offSwitch = onOtherTabSwitch(() => {
    const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
    if (known?.kind === 'signed-in') {
      noteSwitch();
      void queryClient
        .cancelQueries({ queryKey: sessionQueryKey })
        .then(() => askSessionAgain(shell, queryClient))
        .catch(() => askUntilAnswered(shell, queryClient));
    }
  });
  // Another person, session or clinic behind the same page (a switch or a sign-in in another
  // tab): nothing cached for the previous one may stay on screen (security review M1).
  const SESSION_HASH = hashKey(sessionQueryKey);
  let identity: string | undefined;
  let before: SessionState | undefined;
  const offLeft = app === 'clinic' ? endNoticeAway(router) : () => undefined;
  const offCache = queryClient.getQueryCache().subscribe((event) => {
    if (event.query.queryHash !== SESSION_HASH) return;
    if (event.type === 'removed') {
      identity = undefined;
      before = undefined;
      setBranchNotice(null);
      setOnward(null);
      return;
    }
    if (event.type !== 'updated') return;
    const state = event.query.state.data as SessionState | undefined;
    if (state?.kind !== 'signed-in') return;
    // The branch too: a switch to another branch of the same clinic keeps nothing cached for the
    // previous one (A-01-07 checkpoint 4 review finding 1).
    const { userId, sessionId, tenantId, branchId } = state.session;
    const next = `${userId}|${sessionId}|${tenantId ?? ''}|${branchId ?? ''}`;
    const changed = identity !== undefined && identity !== next;
    const rotated = changed && (isMfaRotation(before, state) || isOwnRotation(before, state));
    const previous = before;
    identity = next;
    before = state;
    // The rotation after the second factor is the same person in the same clinic: what is cached
    // stays theirs, and the MFA page shows the recovery codes before it goes on (A-01-07).
    if (!changed || rotated) return;
    if (app === 'clinic' && onlyBranchChanged(previous, state)) {
      changeBranch({
        router,
        queryClient,
        keepHash: SESSION_HASH,
        previous,
        session: state.session,
      });
      return;
    }
    // Another clinic or person: what was said of the last one is not true here.
    setBranchNotice(null);
    setOnward(null);
    queryClient.removeQueries({ predicate: (q) => q.queryHash !== SESSION_HASH });
    // Another person: the former one never signs out here, so their offline stores go now.
    if (previous?.kind === 'signed-in' && previous.session.userId !== userId) {
      void closePersonStores(previous.session.userId);
    }
    // A support tab whose cookie now answers as someone else's clinic session (a shared browser
    // profile): the support reading ended; it never carries on as that person (A-02-10 security
    // review M1; the server-side refusal is in docs/release-blockers.md).
    if (
      app === 'clinic' &&
      previous?.kind === 'signed-in' &&
      previous.session.support &&
      !state.session.support
    ) {
      void router.navigate({ to: '/support/ended', ignoreBlocker: true });
      return;
    }
    // Never held by a page's leave guard (admin web's one-time link): nothing of the previous
    // session may stay on screen (A-01-10 checkpoint 3 review, 8).
    void router.navigate({ to: '/', ignoreBlocker: true });
  });
  const dispose = () => {
    offEnded();
    offTabs();
    offSwitch();
    offCache();
    offLeft();
  };
  return { router, dispose };
}

export type ShellRouter = ReturnType<typeof createShellRouter>['router'];
