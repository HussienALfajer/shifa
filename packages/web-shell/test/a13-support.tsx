// Two branches of one clinic for the change of branch and the return (slice A-13-04): the owner in all
// of it, or a person with one role in the first branch and another in the second. Pages of the table are
// replaced by a page that shows what it was given and holds what a page holds. Synthetic names only.
import type { SessionView } from '@shifa/contracts';
import { Button } from '@shifa/ui';
import { useQuery } from '@tanstack/react-query';
import { useBlocker, useParams, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { AppFrame } from '../src/account/app-frame.tsx';
import { useSignedIn } from '../src/account/data.ts';
import { useKeptOverBranch } from '../src/branch-change/rebuild.tsx';
import { useUnsaved } from '../src/branch-change/unsaved.ts';
import { useShell } from '../src/providers.tsx';
import type { ShellPages } from '../src/router.tsx';
import { click, flush, type Rendered, renderShell } from './render.tsx';
import { type FakeApi, fakeApi, json, SESSION } from './support.ts';

export const ID = (n: number) => `0b6f4c1e-4a43-4f0e-9f61-3c3b1f6f0e${String(n).padStart(2, '0')}`;
export const CLINIC = 'مجمع الياسمين الطبي';
export const OTHER_CLINIC = 'عيادة السنديان';
export const SHAHBA = { id: ID(11), name: 'فرع الشهباء' };
export const AZAZ = { id: ID(12), name: 'فرع اعزاز' };
export const PATIENT = ID(30);

type RoleName = SessionView['roles'][number]['role'];
export const inBranch = (
  branchId: string | null,
  role: RoleName,
  permissions: string[],
  tenantId = ID(1),
): SessionView => ({
  ...SESSION,
  tenantId,
  branchId,
  roles: [
    { role: 'cashier' as RoleName, tenantId, branchId: SHAHBA.id },
    { role: 'receptionist' as RoleName, tenantId, branchId: AZAZ.id },
  ].filter((r) => r.role !== role),
  permissions,
});

const clinic = (n: number, name: string, branches: { id: string; name: string }[]) => ({
  tenantId: ID(n),
  name,
  status: 'active',
  selectable: true,
  roles: ['owner'],
  tenantWide: true,
  lastActiveAt: null,
  solo: false,
  branches,
});

const ALL_KEYS = ['queue.view', 'patients.view', 'clinical.notes.view', 'appointments.view'];

/** The owner; `here(branch)` is the session the server names after a switch. */
export function branchApi(
  here: (branchId: string | null, tenantId: string) => SessionView = (branchId, tenantId) => ({
    ...SESSION,
    tenantId,
    branchId,
    roles: [{ role: 'owner', tenantId, branchId: null }],
    permissions: ALL_KEYS,
  }),
): FakeApi {
  const api = fakeApi(here(SHAHBA.id, ID(1)));
  api.answers['/api/me'] = () =>
    json(200, { userId: SESSION.userId, name: 'سلمى الحلبي', phoneE164: '+963930000123' });
  api.answers['/api/me/clinics'] = () =>
    json(200, {
      clinics: [
        clinic(1, CLINIC, [SHAHBA, AZAZ]),
        clinic(2, OTHER_CLINIC, [{ id: ID(21), name: 'الفرع الرئيسي' }]),
      ],
      invitations: [],
    });
  api.answers['/api/auth/mfa'] = () => json(200, { enrolled: false, recoveryCodesLeft: null });
  api.answers['/api/me/switch'] = (body) => {
    const { tenantId, branchId = null } = body as { tenantId: string; branchId?: string };
    api.session = here(branchId, tenantId);
    return json(200, { tenantId, branchId });
  };
  return api;
}

/** What the page's questions read; a test sets it. */
export const probe = {
  settle: undefined as (() => Promise<boolean>) | undefined,
  draft: false,
  onDevice: false,
  /** The page asks before it is left, as a form does. */
  blocks: false,
  /** The branch of every answer that was drawn, in order. */
  drawn: [] as string[],
};

function Probe() {
  const { shell } = useShell();
  const session = useSignedIn();
  const params: Record<string, string> = useParams({ strict: false });
  const search: Record<string, unknown> = useSearch({ strict: false });
  const branch = session?.branchId ?? 'all';
  const read = useQuery({
    queryKey: ['clinic', session?.tenantId, 'probe'],
    queryFn: async () => {
      await shell.api.GET('/me/clinics');
      return branch;
    },
  });
  const [typed, setTyped] = useState('');
  const [open, setOpen] = useState(false);
  const [day, setDay] = useKeptOverBranch('probe.day', 'today');
  const [saved, setSaved] = useState(false);
  useUnsaved({
    unsaved: () => typed !== '' && !saved,
    settle: async () => {
      const kept = (await probe.settle?.()) ?? false;
      if (kept) setSaved(true);
      return kept;
    },
    draft: probe.draft,
    onDevice: probe.onDevice,
  });
  useBlocker({ shouldBlockFn: () => probe.blocks && typed !== '', enableBeforeUnload: false });
  if (read.data !== undefined) probe.drawn.push(`${branch}:${read.data}`);
  return (
    <AppFrame current="home" title="صفحة" description="للتجربة">
      <div data-testid="probe" data-of={read.data} data-day={day}>
        {JSON.stringify({ params, search })}
      </div>
      <input
        aria-label="نص"
        value={typed}
        onChange={(event) => {
          setTyped(event.target.value);
        }}
      />
      <Button
        onClick={() => {
          setOpen(true);
        }}
      >
        نافذة
      </Button>
      <Button
        onClick={() => {
          setDay('tomorrow');
        }}
      >
        غداً
      </Button>
      {open && <div data-testid="opened" />}
    </AppFrame>
  );
}

const PROBES: Partial<ShellPages> = {
  patients: Probe,
  patient: Probe,
  queueBoard: Probe,
  team: Probe,
  billingHome: Probe,
  visit: Probe,
  prescription: Probe,
  report: Probe,
  reportsOne: Probe,
  myStatement: Probe,
  queueScreenAdd: Probe,
  clinicExport: Probe,
};

export async function until(check: () => boolean, what = 'what was waited for'): Promise<void> {
  for (let i = 0; i < 150; i += 1) {
    if (check()) return;
    await flush(20);
  }
  throw new Error(`never came: ${what}\n${document.body.textContent}`);
}

export const openAt = (api: FakeApi, path: string): Promise<Rendered> =>
  renderShell('clinic', api, path, PROBES);

export const shownProbe = () => document.querySelector<HTMLElement>('[data-testid="probe"]');
export const switcher = () =>
  document.querySelector<HTMLButtonElement>('[data-testid="clinic-switcher"]');
export const pathOf = (r: Rendered) => r.router.state.location.pathname;
export const typedField = () => {
  const input = document.querySelector<HTMLInputElement>('input[aria-label="نص"]');
  if (!input) throw new Error('no field');
  return input;
};
export const named = (name: string): HTMLButtonElement => {
  const found = [...document.querySelectorAll('button')].find(
    (b) => b.textContent.trim() === name || b.getAttribute('aria-label') === name,
  );
  if (!found) throw new Error(`no button ${name}: ${document.body.textContent}`);
  return found;
};
export const question = () => document.querySelector<HTMLElement>('[role="alertdialog"]');

/** Chooses a row of the header switcher. */
export async function pick(name: string): Promise<void> {
  await until(() => switcher() !== null, 'the switcher');
  const button = switcher();
  if (button) await click(button);
  const row = () =>
    [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find((el) =>
      el.textContent.includes(name),
    );
  await until(() => row() !== undefined, name);
  const found = row();
  if (found) await click(found);
}

/** Another tab moved the shared session. */
export async function movedElsewhere(api: FakeApi, session: SessionView): Promise<void> {
  api.session = session;
  const other = new BroadcastChannel('shifa-session');
  other.postMessage({ type: 'switched', from: 'another tab' });
  await flush(60);
  other.close();
}

export function clearProbe(): void {
  probe.settle = undefined;
  probe.draft = false;
  probe.onDevice = false;
  probe.blocks = false;
  probe.drawn = [];
  sessionStorage.clear();
  localStorage.clear();
  document.body.innerHTML = '';
}
