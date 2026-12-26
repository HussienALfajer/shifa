// What a change of branch does to every page of clinic web (slice A-13-04; spec A-13 criteria 10, 11 and
// 26): each built route has a row with a page name that exists, stays where the page is open in the new
// branch and goes home where it is not or shows a record of the branch that was left.
import { createI18n } from '@shifa/i18n/runtime';
import { createMemoryHistory } from '@tanstack/react-router';
import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import {
  afterBranchChange,
  CLINIC_ROUTES,
  type ClinicPath,
  OUTSIDE_THE_CLINIC,
  routeOf,
} from '../src/branch-change/clinic-routes.ts';
import { createShellClient } from '../src/client.ts';
import { shellPages } from '../src/pages.tsx';
import { createShellRouter } from '../src/router.tsx';
import type { SessionView } from '../src/session.ts';
import { fakeApi, SESSION } from './support.ts';

const TENANT = SESSION.tenantId ?? '';
const BRANCH = '0b6f4c1e-4a43-4f0e-9f61-3c3b1f6f0a0b';
const as = (role: SessionView['roles'][number]['role'], ...permissions: string[]): SessionView => ({
  ...SESSION,
  branchId: BRANCH,
  roles: [{ role, tenantId: TENANT, branchId: role === 'owner' ? null : BRANCH }],
  permissions,
});

const paths = Object.keys(CLINIC_ROUTES) as ClinicPath[];
const staying = (session: SessionView) =>
  paths.filter((path) => afterBranchChange(path, {}, session).to === 'stay');

function builtRoutes(): string[] {
  const { router, dispose } = createShellRouter({
    app: 'clinic',
    shell: createShellClient({ baseUrl: 'http://shell.test/api', fetch: fakeApi(null).fetch }),
    queryClient: new QueryClient(),
    history: createMemoryHistory({ initialEntries: ['/about'] }),
    pages: shellPages,
  });
  dispose();
  return Object.keys(router.routesById).filter((id) => id !== '__root__');
}

describe('the table of the clinic’s pages', () => {
  it('has every page of clinic web, and none that is not built', () => {
    expect([...paths, ...OUTSIDE_THE_CLINIC].sort()).toEqual(builtRoutes().sort());
  });

  it('names every page in words that exist', () => {
    const i18n = createI18n();
    for (const path of paths) expect(i18n.exists(routeOf(path).name), path).toBe(true);
  });

  it('keeps a person who may open nothing on what is open to anybody', () => {
    expect(staying(as('receptionist'))).toEqual(['/', '/account']);
  });

  it('keeps reception on the pages of its keys', () => {
    const reception = as(
      'receptionist',
      ...['queue.view', 'patients.view', 'appointments.view', 'appointments.manage'],
    );
    expect(staying(reception)).toEqual([
      '/',
      '/account',
      '/patients',
      '/patients/$id',
      '/appointments',
      '/appointments/needs-moving',
      '/queue',
      '/queue/calls',
      '/queue/offline',
    ]);
  });

  it('keeps the owner on the clinic’s own pages, which no permission names', () => {
    expect(staying(as('owner'))).toEqual(
      expect.arrayContaining(['/settings', '/team', '/branches', '/settings/whatsapp']),
    );
  });
});

describe('after a change of branch', () => {
  const doctor = as('doctor', 'clinical.notes.view', 'clinical.notes.write', 'patients.view');

  it('a page closed in the new branch leads home and says which', () => {
    expect(afterBranchChange('/billing', {}, as('receptionist'))).toEqual({
      to: 'home',
      why: { kind: 'closed', path: '/billing' },
    });
  });

  it.each([
    ['/visits/$id', {}, 'visit'],
    ['/visits/$id/prescriptions/$prescriptionId', {}, 'prescription'],
    ['/patients/$id/reports/$reportId', {}, 'report'],
    ['/patients/$id/reports/new', { visit: BRANCH }, 'visit'],
  ])('%s stays behind in its branch', (path, search, record) => {
    expect(afterBranchChange(path, search, doctor)).toEqual({
      to: 'home',
      why: { kind: 'left', record },
    });
  });

  it('a patient’s chart stays, and so does a report not yet written from it', () => {
    const search = { tab: 'files', visit: undefined };
    expect(afterBranchChange('/patients/$id', search, doctor)).toEqual({
      to: 'stay',
      search: { tab: 'files' },
    });
    expect(afterBranchChange('/patients/$id/reports/new', {}, doctor).to).toBe('stay');
  });

  it('keeps no other part of the address: it may name the old branch', () => {
    expect(afterBranchChange('/team', { branch: BRANCH }, as('owner'))).toEqual({
      to: 'stay',
      search: {},
    });
  });

  it('goes home without a word from a page outside the clinic', () => {
    for (const path of [undefined, '/choose', '/nowhere'])
      expect(afterBranchChange(path, {}, doctor)).toEqual({ to: 'home', why: null });
  });
});
