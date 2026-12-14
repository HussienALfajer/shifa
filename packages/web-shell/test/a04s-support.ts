// Fixtures of the A-04 settings screens (slice A-04-08 part 1; drawings `A04Hours` and
// `A04Exceptions` on "Shifa Screens · Clinic web", approved 2026-11-30): a clinic with two
// branches, the members who set hours (owner, receptionist, a doctor with own hours only, support),
// and the answers of the hours and exception routes, typed from the contracts so a contract
// change breaks them. Synthetic names only (`@shifa/testing`).
import type { Schemas } from '@shifa/api-client-ts';
import type { SessionView } from '@shifa/contracts';
import { createRandom, generatePersonName } from '@shifa/testing';
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { flush, type Rendered, renderShell } from './render.tsx';
import { type FakeApi, fakeApi, json, SESSION } from './support.ts';

export type Schedule = Schemas['Schedule'];
export type ScheduleDoctorList = Schemas['ScheduleDoctorList'];
export type ScheduleException = Schemas['ScheduleException'];
export type ExceptionPreview = Schemas['ExceptionPreview'];

const random = createRandom(2026_12_01);
const name = (sex: 'male' | 'female') => {
  const n = generatePersonName(random, { sex, adult: true, region: 'aleppo' });
  return `${n.given} ${n.family}`;
};

export const ID = (n: number) => `8b2f4c1e-4a43-4f0e-9f61-3c3b1f6f0a${String(n).padStart(2, '0')}`;
export const TENANT = ID(1);
export const BRANCH = ID(2);
export const OTHER_BRANCH = ID(3);
export const BRANCH_NAME = 'فرع الشهباء';
export const OTHER_BRANCH_NAME = 'فرع الجميلية';

export const SAMER = { memberId: ID(11), name: `د. ${name('male')}` };
export const LINA = { memberId: ID(12), name: `د. ${name('female')}` };
export const BASEL = { memberId: ID(13), name: `د. ${name('male')}` };
export const MONA = { memberId: ID(14), name: `د. ${name('female')}` };
export const RECEPTION = name('female');
export const PATIENT = name('male');

/** Today in Damascus (the fixtures' zone): every date of a test is relative to it. */
export const TODAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Damascus',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(Date.now());

export function day(offset: number): string {
  const [y = 0, m = 1, d = 1] = TODAY.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
}

type Role = 'owner' | 'receptionist' | 'doctor' | 'support';

const PERMISSIONS: Record<Exclude<Role, 'support'>, string[]> = {
  owner: [
    'appointments.manage',
    'appointments.view',
    'patients.view',
    'scheduling.setup.manage',
    'schedules.manage',
    'schedules.manage_own',
  ],
  receptionist: ['appointments.manage', 'appointments.view', 'patients.view', 'schedules.manage'],
  doctor: ['appointments.manage', 'appointments.view', 'patients.view', 'schedules.manage_own'],
};

export function sessionAs(role: Role): SessionView {
  const base: SessionView = {
    ...SESSION,
    tenantId: TENANT,
    branchId: BRANCH,
    roles: [{ role: role === 'support' ? 'owner' : role, tenantId: TENANT, branchId: null }],
    permissions: PERMISSIONS[role === 'support' ? 'owner' : role],
  };
  if (role !== 'support') return base;
  return {
    ...base,
    platformAdmin: true,
    support: {
      grantId: ID(90),
      clinicName: 'مجمع النجار الطبي',
      reason: 'مراجعة أوقات العمل',
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      now: new Date().toISOString(),
    },
  };
}

const STAMP = '2026-11-30T08:00:00.000Z';

export function doctors(extra: Partial<ScheduleDoctorList> = {}): ScheduleDoctorList {
  return {
    timeZone: 'Asia/Damascus',
    doctors: [
      { ...SAMER, status: 'set', days: 6, weeklyMinutes: 1920, pendingFrom: null },
      { ...LINA, status: 'set', days: 5, weeklyMinutes: 1500, pendingFrom: null },
      { ...BASEL, status: 'scheduled', days: 4, weeklyMinutes: 1200, pendingFrom: day(30) },
      { ...MONA, status: 'unset', days: 0, weeklyMinutes: 0, pendingFrom: null },
    ],
    ...extra,
  };
}

const slot = (weekday: number, start = '09:00', end = '13:00') => ({
  weekday,
  start,
  end,
  mode: 'slot' as const,
  capacity: null,
});
const queue = (weekday: number, start = '17:00', end = '21:00', capacity = 30) => ({
  weekday,
  start,
  end,
  mode: 'queue' as const,
  capacity,
});

/** Dr. Samer's week: mornings by time Saturday–Thursday, Monday and Wednesday evenings by number. */
export const SAMER_SHIFTS = [
  slot(0),
  slot(1),
  slot(2),
  queue(2),
  slot(3),
  slot(4),
  queue(4),
  slot(5),
];

export function schedule(extra: Partial<Schedule> = {}): Schedule {
  return {
    memberId: SAMER.memberId,
    branchId: BRANCH,
    timeZone: 'Asia/Damascus',
    stepMinutes: 15,
    overbookLimit: 2,
    current: { effectiveFrom: '2026-09-01', effectiveUntil: null, shifts: SAMER_SHIFTS },
    pending: null,
    temporary: null,
    otherBranches: [
      {
        branchId: OTHER_BRANCH,
        branchName: OTHER_BRANCH_NAME,
        shifts: [
          { weekday: 3, start: '17:00', end: '20:00' },
          { weekday: 5, start: '16:00', end: '19:00' },
        ],
      },
    ],
    updatedAt: STAMP,
    ...extra,
  };
}

export const UNSET: Partial<Schedule> = {
  memberId: MONA.memberId,
  current: null,
  pending: null,
  temporary: null,
  otherBranches: [],
  updatedAt: null,
};

export function exception(n: number, extra: Partial<ScheduleException> = {}): ScheduleException {
  return {
    id: ID(40 + n),
    kind: 'leave',
    branchId: null,
    memberId: BASEL.memberId,
    doctorName: BASEL.name,
    from: day(1),
    to: day(1),
    startTime: null,
    endTime: null,
    mode: null,
    stepMinutes: null,
    capacity: null,
    reasonKey: 'travel',
    reasonText: null,
    inactive: false,
    affectedCount: 0,
    createdByName: RECEPTION,
    createdAt: STAMP,
    updatedAt: STAMP,
    removedAt: null,
    ...extra,
  };
}

export const MY_CLINICS = {
  clinics: [
    {
      tenantId: TENANT,
      name: 'مجمع النجار الطبي',
      status: 'active',
      selectable: true,
      roles: ['owner'],
      tenantWide: true,
      lastActiveAt: STAMP,
      solo: false,
      branches: [
        { id: BRANCH, name: BRANCH_NAME },
        { id: OTHER_BRANCH, name: OTHER_BRANCH_NAME },
      ],
    },
  ],
  invitations: [],
};

/** The routes' default answers for a member; tests override `api.answers` per case. */
export function settingsApi(role: Role = 'owner'): FakeApi {
  const api = fakeApi(sessionAs(role));
  api.answers['/api/me/clinics'] = () => json(200, MY_CLINICS);
  api.answers['/api/scheduling/schedules'] = () => json(200, doctors());
  api.answers[`/api/scheduling/schedules/${SAMER.memberId}`] = (body) =>
    body === undefined
      ? json(200, schedule())
      : json(200, { ...schedule(), movedToNeedsMoving: 0 });
  api.answers[`/api/scheduling/schedules/${MONA.memberId}`] = (body) =>
    body === undefined
      ? json(200, schedule(UNSET))
      : json(200, { ...schedule({ memberId: MONA.memberId }), movedToNeedsMoving: 0 });
  api.answers[`/api/scheduling/schedules/${SAMER.memberId}/preview`] = () =>
    json(200, { affectedCount: 0, firstDates: [] });
  api.answers[`/api/scheduling/schedules/${MONA.memberId}/preview`] = () =>
    json(200, { affectedCount: 0, firstDates: [] });
  api.answers['/api/scheduling/doctors'] = () =>
    json(200, { doctors: [{ ...BASEL, hasSchedule: true }] });
  api.answers['/api/scheduling/exceptions'] = (body) =>
    body === undefined
      ? json(200, {
          timeZone: 'Asia/Damascus',
          items: [
            exception(1, { affectedCount: 2 }),
            exception(2, {
              kind: 'closure',
              memberId: null,
              doctorName: null,
              branchId: BRANCH,
              from: day(5),
              to: day(5),
              reasonKey: 'holiday',
            }),
          ],
          total: 2,
        })
      : json(201, { ...exception(9), movedToNeedsMoving: 2 });
  api.answers['/api/scheduling/exceptions/preview'] = () =>
    json(200, { affectedCount: 0, items: [], inactive: false });
  // An edit's preview (review B2) of each fixture item.
  for (let n = 1; n <= 9; n += 1) {
    api.answers[`/api/scheduling/exceptions/${exception(n).id}/preview`] = () =>
      json(200, { affectedCount: 0, items: [], inactive: false });
  }
  return api;
}

export async function open(api: FakeApi, path: string): Promise<Rendered> {
  onlineManager.setOnline(true);
  const shown = await renderShell('clinic', api, path);
  await flush(80);
  return shown;
}

/** The value, or the test fails naming what was missing. */
export function must<T>(value: T | null | undefined, what = 'element'): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`);
  return value;
}

export const textOf = (root: ParentNode): string => (root as HTMLElement).textContent;

/** Requests to `path` with `method`, in order. */
export const callsTo = (api: FakeApi, method: string, path: string): number =>
  api.calls.filter((c) => c === `${method} /api${path}`).length;

/** Types digits into a Time Input labelled `label` inside `root`, the way a person does. */
export async function typeTime(root: ParentNode, label: string, digits: string): Promise<void> {
  // Named by `aria-label`, or by the field's label through `aria-labelledby`.
  const named = (g: HTMLElement) =>
    (g.getAttribute('aria-labelledby') ?? '')
      .split(' ')
      .some((id) => id !== '' && document.getElementById(id)?.textContent.trim() === label);
  const groups = [...root.querySelectorAll<HTMLElement>('[role="group"]')].filter(
    (g) =>
      g.getAttribute('aria-label') === label || named(g) || g.textContent.trim().startsWith(label),
  );
  const hour = must(groups[0]?.querySelector<HTMLElement>('[role="spinbutton"]'), label);
  await act(async () => {
    hour.focus();
    // A segment is an input (the UI SDK reads `beforeinput`): a key press, then the text it types.
    for (const key of digits) {
      const target = document.activeElement;
      target?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      target?.dispatchEvent(
        new InputEvent('beforeinput', {
          data: key,
          inputType: 'insertText',
          bubbles: true,
          cancelable: true,
        }),
      );
      await Promise.resolve();
    }
  });
  await flush(20);
}

/** Says the browser went offline (and back online after the test). */
export async function goOffline(): Promise<() => Promise<void>> {
  const original = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine');
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
  await act(async () => {
    window.dispatchEvent(new Event('offline'));
    await Promise.resolve();
  });
  return async () => {
    if (original) Object.defineProperty(navigator, 'onLine', original);
    else Reflect.deleteProperty(navigator, 'onLine');
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await Promise.resolve();
    });
  };
}
