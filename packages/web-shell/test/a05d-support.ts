// Fixtures of «دوري», «إعدادات الدور» and «الشاشات» (slice A-05-15; drawings `A05MyQueue`,
// `A05QueueSettings`, `A05Screens` on "Shifa Screens · Clinic web", approved 2026-12-01; screen
// contract sections «دوري», «إعدادات الدور», «الشاشات»): the doctor of a05-board-support.ts on
// their own queue, the owner's settings of the branch with three doctors and two rooms, and two
// paired screens. Typed from the generated client and parsed with the contracts by
// a05d-contract.test.ts. Synthetic names only (`@shifa/testing`).
import type { Schemas } from '@shifa/api-client-ts';
import type { SessionView } from '@shifa/contracts';
import { onlineManager } from '@tanstack/react-query';
import { must } from './a03-support.ts';
import { AID, BRANCH, TENANT, ZONE } from './a04-support.ts';
import {
  at,
  DIMA,
  NOW,
  ROOM_3,
  ROOM_4,
  SAMER,
  SOUND_UNKNOWN,
  samerCard,
} from './a05-board-support.ts';
import { flush, type Rendered, renderShell } from './render.tsx';
import { type FakeApi, fakeApi, json, SESSION } from './support.ts';

export type Mine = Schemas['QueueMine'];
export type Settings = Schemas['QueueSettings'];
export type DoctorSetting = Schemas['QueueDoctorSetting'];
export type Screen = Schemas['QueueScreen'];

export const MINE_PAGE = '/queue/mine';
export const SETTINGS_PAGE = '/settings/queue';
export const SCREENS_PAGE = '/settings/screens';
export const ADD_PAGE = '/settings/screens/add';
export const STAMP = '2026-12-01T08:00:00.000Z';

export function mine(extra: Partial<Mine> = {}): Mine {
  const counts = { unsignedCount: 0, newAddendaCount: 0 };
  return { timeZone: ZONE, now: NOW, card: samerCard(), nextOccurrence: null, ...counts, ...extra };
}

/** 40 seconds before `NOW`: a patient who entered under a minute ago (I20). */
export const JUST_NOW = new Date(Date.parse(NOW) - 40_000).toISOString();

export const BASEL = { memberId: AID(112), name: 'د. باسل الخطيب' };

export function doctorSetting(extra: Partial<DoctorSetting> = {}): DoctorSetting {
  return {
    ...SAMER,
    modesSummary: { modes: ['slot'], weekdays: [0, 1, 2, 3, 4, 6] },
    walkInRule: 'every_n',
    n: 2,
    defaultRoomId: ROOM_3.id,
    pending: null,
    ...extra,
  };
}

export function settings(extra: Partial<Settings> = {}): Settings {
  return {
    doctors: [
      doctorSetting(),
      doctorSetting({
        ...DIMA,
        modesSummary: { modes: ['queue'], weekdays: [0, 2] },
        n: 1,
        defaultRoomId: ROOM_4.id,
      }),
      doctorSetting({
        ...BASEL,
        modesSummary: { modes: ['slot', 'queue'], weekdays: [0, 1, 2, 3, 4] },
        walkInRule: 'arrival',
        n: 3,
        defaultRoomId: null,
      }),
    ],
    rooms: [ROOM_3, ROOM_4],
    branch: { ticketWidth: '80', ticketLabel: 'doctor_and_room' },
    updatedAt: STAMP,
    ...extra,
  };
}

export const SCREEN_HALL = AID(170);
export const SCREEN_UP = AID(171);
export const SCREEN_NEW = AID(172);

export function screen(extra: Partial<Screen> = {}): Screen {
  return {
    id: SCREEN_HALL,
    branchId: BRANCH,
    name: 'شاشة الصالة',
    showBy: 'doctor',
    members: [
      { id: SAMER.memberId, name: SAMER.name },
      { id: DIMA.memberId, name: DIMA.name },
    ],
    rooms: [],
    status: 'online',
    lastSeenAt: at('10:39'),
    lastCall: { number: 12, label: 'العيادة 3', at: at('10:31'), result: null },
    sound: SOUND_UNKNOWN,
    deviceKind: 'android_tv',
    pairedAt: '2026-11-28T09:00:00.000Z',
    updatedAt: STAMP,
    ...extra,
  };
}

export const UPSTAIRS = screen({
  id: SCREEN_UP,
  name: 'شاشة الطابق الثاني',
  showBy: 'room',
  members: [],
  rooms: [ROOM_4],
  status: 'offline',
  lastSeenAt: at('08:55'),
  lastCall: null,
  deviceKind: 'fully_kiosk',
  pairedAt: '2026-11-30T09:00:00.000Z',
});

export const UNPAIRED = screen({
  id: SCREEN_NEW,
  name: 'شاشة المدخل',
  status: 'unpaired',
  lastSeenAt: null,
  lastCall: null,
  deviceKind: null,
  pairedAt: null,
});

export type A05dRole = 'doctor' | 'owner' | 'reception' | 'support';

const KEYS: Record<A05dRole, string[]> = {
  doctor: ['queue.view', 'queue.manage', 'queue.call', 'appointments.view', 'patients.view'],
  owner: [
    'queue.view',
    'queue.manage',
    'queue.call',
    'queue.setup.manage',
    'scheduling.setup.manage',
    'schedules.manage',
    'appointments.view',
    'patients.view',
  ],
  reception: ['queue.view', 'queue.manage', 'queue.call', 'appointments.view', 'schedules.manage'],
  support: [
    'queue.view',
    'queue.setup.manage',
    'scheduling.setup.manage',
    'schedules.manage',
    'appointments.view',
  ],
};

export function a05dSession(role: A05dRole): SessionView {
  const base: SessionView = {
    ...SESSION,
    tenantId: TENANT,
    branchId: BRANCH,
    roles: [
      {
        role: role === 'reception' ? 'receptionist' : role === 'support' ? 'owner' : role,
        tenantId: TENANT,
        branchId: null,
      },
    ],
    permissions: KEYS[role],
  };
  if (role !== 'support') return base;
  return {
    ...base,
    platformAdmin: true,
    support: {
      grantId: AID(190),
      clinicName: 'مجمع الشفاء الطبي',
      reason: 'مراجعة إعدادات الدور',
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      now: new Date().toISOString(),
    },
  };
}

/** The fake API with the A-05-15 routes answered; tests change `answers` per case. */
export function a05dApi(role: A05dRole = 'owner'): FakeApi {
  const api = fakeApi(a05dSession(role));
  api.answers['/api/queue/mine'] = () => json(200, mine());
  api.answers['/api/queue/settings'] = () => json(200, settings());
  api.answers['/api/queue/screens'] = (body) =>
    body === undefined
      ? json(200, { items: [screen(), UPSTAIRS] })
      : json(201, { screen: { ...UNPAIRED, name: 'شاشة الصالة' } });
  // The branch's zone: the settings and screens answers carry none (times on «الشاشات»).
  api.answers['/api/branches'] = () =>
    json(200, {
      active: [
        {
          id: BRANCH,
          name: 'فرع الشهباء',
          address: null,
          phone: null,
          archivedAt: null,
          memberCount: 4,
          city: null,
          area: null,
          timeZone: ZONE,
          updatedAt: STAMP,
        },
      ],
      archived: [],
    });
  // No Centrifugo behind the fake: the pages poll (A-05-05).
  api.answers['/api/realtime/token'] = () =>
    json(503, { error: { code: 'unavailable', message: 'Error' } });
  return api;
}

let current: Rendered | undefined;

export async function openPage(
  api: FakeApi,
  path: string,
  app: 'clinic' | 'admin' = 'clinic',
): Promise<HTMLElement> {
  onlineManager.setOnline(true);
  current = await renderShell(app, api, path);
  await flush(150);
  return document.body;
}

export async function closePage(): Promise<void> {
  await current?.unmount();
  current = undefined;
}

export const routerOf = () => must(current, 'page').router;
export const queriesOf = () => must(current, 'page').queryClient;

export const bodiesOf = (api: FakeApi, path: string) => api.bodies[`/api${path}`] ?? [];

/** The element of `selector`, or the test fails naming it. */
export const one = (selector: string, root: ParentNode = document): HTMLElement =>
  must(root.querySelector<HTMLElement>(selector), selector);

/** The input of `selector`, or the test fails naming it. */
export const inputOf = (selector: string, root: ParentNode = document): HTMLInputElement =>
  must(root.querySelector<HTMLInputElement>(selector), selector);

export function buttonNamed(root: ParentNode, name: string): HTMLButtonElement {
  const found = [...root.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.getAttribute('aria-label') === name || b.textContent.trim() === name,
  );
  return must(found, `button ${name}`);
}

export const hasButton = (root: ParentNode, name: string) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].some(
    (b) => b.getAttribute('aria-label') === name || b.textContent.trim() === name,
  );

/** The open dialog (a Dialog or an AlertDialog). */
export const dialog = () =>
  must(document.querySelector<HTMLElement>('[role="dialog"], [role="alertdialog"]'), 'dialog');

export const noDialog = () =>
  document.querySelector('[role="dialog"], [role="alertdialog"]') === null;

export const toasts = () =>
  document.querySelector<HTMLElement>(':not(button)[aria-label="الإشعارات"]')?.textContent ?? '';
