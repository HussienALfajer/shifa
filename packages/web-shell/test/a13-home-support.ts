// The home page's answers (slice A-13-03; drawing `A13Home`, approved 2026-12-26): the day of each role
// in one branch and in «كل الفروع», as `GET /home` gives it. Synthetic; no name of a patient is in it.
import type { Home, HomeBranch, HomeItem, HomeQueue, SessionView } from '@shifa/contracts';
import { onlineManager } from '@tanstack/react-query';
import { AZAZ, branchApi, ID, SHAHBA } from './a13-support.tsx';
import { type Rendered, renderShell } from './render.tsx';
import { type FakeApi, json, QUIET_HOME, SESSION } from './support.ts';

export const QUEUE: HomeQueue = {
  waiting: 6,
  inRoom: 3,
  toCome: 9,
  done: 11,
  noShow: 2,
  avgWaitMinutes: 18,
  nextAt: '2026-12-03T08:00:00.000Z',
  working: true,
};
export const MINE: HomeQueue = {
  waiting: 2,
  inRoom: 1,
  toCome: 4,
  done: 5,
  noShow: null,
  avgWaitMinutes: null,
  nextAt: null,
  working: true,
};
export const IDLE: HomeQueue = {
  ...QUEUE,
  waiting: 0,
  inRoom: 0,
  toCome: 0,
  done: 0,
  noShow: 0,
  avgWaitMinutes: null,
  nextAt: null,
  working: false,
};

export const item = (key: HomeItem['key'], extra: Partial<HomeItem> = {}): HomeItem => ({
  key,
  count: 1,
  oldestAt: null,
  parts: null,
  branches: [],
  ...extra,
});

export const line = (
  branch: { id: string; name: string },
  extra: Partial<HomeBranch> = {},
): HomeBranch => ({
  branchId: branch.id,
  name: branch.name,
  working: true,
  queue: { waiting: 4, done: 7 },
  billing: null,
  items: 3,
  ...extra,
});

export const home = (extra: Partial<Home> = {}): Home => ({ ...QUIET_HOME, ...extra });

/** The owner in «كل الفروع»: a drawer in each branch, requests in one, rates of the whole clinic. */
export const OWNER_ALL = home({
  second: 'reports',
  queue: { ...QUEUE, avgWaitMinutes: null },
  received: true,
  waiting: [
    item('drawers', {
      count: 3,
      oldestAt: '2026-12-02T16:12:00.000Z',
      branches: [
        { branchId: SHAHBA.id, count: 2 },
        { branchId: AZAZ.id, count: 1 },
      ],
    }),
    item('requests', {
      count: 2,
      oldestAt: '2026-12-03T07:09:00.000Z',
      branches: [{ branchId: AZAZ.id, count: 2 }],
    }),
    item('statements', { count: 2, oldestAt: '2026-10-31T21:00:00.000Z' }),
  ],
  branches: [line(SHAHBA), line(AZAZ, { queue: { waiting: 2, done: 4 }, items: 3 })],
});

type RoleName = SessionView['roles'][number]['role'];

const KEYS: Partial<Record<RoleName, string[]>> = {
  owner: [
    'queue.view',
    'patients.view',
    'appointments.view',
    'appointments.manage',
    'billing.view',
    'billing.cash.approve',
    'booking.requests.decide',
    'reports.finance',
    'reports.activity',
    'commissions.view',
    'commissions.approve',
    'schedules.manage',
  ],
  doctor: [
    'queue.view',
    'queue.call',
    'schedules.manage_own',
    'patients.view',
    'clinical.notes.view',
    'clinical.notes.write',
    'appointments.view',
  ],
  receptionist: [
    'queue.view',
    'queue.manage',
    'queue.offline',
    'patients.view',
    'appointments.view',
    'appointments.manage',
    'booking.requests.decide',
  ],
  assistant: ['queue.view', 'clinical.documents.print', 'patients.view'],
  accountant: ['billing.view', 'billing.cash.session', 'billing.cash.approve', 'reports.finance'],
};

/** A member with these roles in the whole clinic, working in `branchId`. */
export const memberIn = (branchId: string | null, ...roles: RoleName[]): SessionView => ({
  ...SESSION,
  tenantId: ID(1),
  branchId,
  roles: roles.map((role) => ({ role, tenantId: ID(1), branchId: null })),
  permissions: [...new Set(roles.flatMap((role) => KEYS[role] ?? []))],
});

export function homeApi(
  answer: Home | ((branchId: string | null) => Home),
  roles: RoleName[] = ['owner'],
  branchId: string | null = null,
): FakeApi {
  const api = branchApi((branch) => memberIn(branch, ...roles));
  api.session = memberIn(branchId, ...roles);
  api.answers['/api/home'] = (_body, url) => {
    const asked = url.searchParams.get('branchId');
    return json(200, typeof answer === 'function' ? answer(asked) : { ...answer, branchId: asked });
  };
  return api;
}

/** The clinic has one branch. */
export function solo(api: FakeApi): FakeApi {
  api.answers['/api/me/clinics'] = () =>
    json(200, {
      clinics: [
        {
          tenantId: ID(1),
          name: 'عيادة الزيتون',
          status: 'active',
          selectable: true,
          roles: ['owner'],
          tenantWide: true,
          lastActiveAt: null,
          solo: true,
          branches: [SHAHBA],
        },
      ],
      invitations: [],
    });
  return api;
}

export const openHome = (api: FakeApi): Promise<Rendered> => {
  onlineManager.setOnline(true);
  return renderShell('clinic', api, '/');
};

const page = () => document.querySelector<HTMLElement>('[data-testid="home"]');
export const homeText = () => page()?.textContent ?? '';
/** A part of the page by its heading. */
export const part = (title: string): HTMLElement | undefined =>
  [...(page()?.querySelectorAll<HTMLElement>('section') ?? [])].find(
    (s) => s.querySelector('h2')?.textContent === title,
  );
export const tilesOf = (root: ParentNode | undefined) =>
  [...(root?.querySelectorAll('[data-slot="figure-tile"]') ?? [])].map((t) => t.textContent);
export const rowNamed = (words: string): HTMLElement => {
  const row = [
    ...(page()?.querySelectorAll<HTMLElement>(
      '[data-slot="open-row"], [data-slot="branch-lines"] button',
    ) ?? []),
  ].find((r) => r.textContent.includes(words));
  if (!row) throw new Error(`no row ${words}: ${homeText()}`);
  return row;
};
export const linkTo = (path: string) =>
  page()?.querySelector<HTMLAnchorElement>(`a[href="${path}"]`) ?? null;
/** The branch of every `GET /home`, in order; `all` without one. */
export const homeReads = (api: FakeApi) =>
  api.requested
    .filter((r) => r.startsWith('/api/home'))
    .map((r) => new URL(r, 'http://x').searchParams.get('branchId') ?? 'all');

export function clearHome(): void {
  onlineManager.setOnline(true);
  localStorage.clear();
  sessionStorage.clear();
  document.body.innerHTML = '';
}
