// Fixtures of the A-03 reception screens (slice A-03-09; drawings `A03Search`, `A03Register`,
// `A03Chart` on "Shifa Screens · Clinic web", approved 2026-11-27): a clinic with charts, the
// members who open them (owner, receptionist, doctor limited by «مرضاي فقط», accountant, support),
// and the answers of the A-03 routes, typed from the contracts. Synthetic names and phones only.
import type { Schemas } from '@shifa/api-client-ts';
import type { SessionView } from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { flush, type Rendered, renderShell } from './render.tsx';
import { type FakeApi, fakeApi, json, SESSION } from './support.ts';

export type Card = Schemas['PatientCard'];
export type Chart = Schemas['PatientChart'];
export type SearchResult = Schemas['PatientSearchResult'];
export type FamilyMember = Schemas['FamilyMember'];
export type Candidate = Schemas['DuplicateCandidate'];
export type FormField = Schemas['PatientFormField'];

const random = createRandom(2026_11_30);

export const ID = (n: number) => `7a1f4c1e-4a43-4f0e-9f61-3c3b1f6f0f${String(n).padStart(2, '0')}`;
export const TENANT = ID(1);

export interface Person {
  given: string;
  father: string;
  family: string;
  mother: string;
  display: string;
}

export function person(sex: 'male' | 'female', adult = true): Person {
  const n = generatePersonName(random, { sex, adult, region: 'aleppo' });
  return {
    given: n.given,
    father: n.father,
    family: n.family,
    mother: n.motherGiven ?? '',
    display: `${n.given} ${n.father} ${n.family}`,
  };
}

export const phone = () => generatePhone(random, 'SY');

/** `+963930012345` → `0930 012 345`; `+905320012345` → `+90 532 001 23 45`. */
export function national(e164: string): string {
  if (e164.startsWith('+963')) {
    const d = `0${e164.slice(4)}`;
    return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
  }
  const d = e164.slice(3);
  return `+90 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`;
}

type Role = 'owner' | 'doctor' | 'receptionist' | 'assistant' | 'accountant';

const PERMISSIONS: Record<Role, string[]> = {
  owner: [
    'patients.view',
    'patients.manage',
    'patients.archive',
    'patients.merge',
    'patients.read_log.view',
    'patients.fields.manage',
    'clinic.settings.manage',
  ],
  doctor: ['patients.view', 'patients.manage'],
  receptionist: ['patients.view', 'patients.manage'],
  assistant: ['patients.view', 'patients.manage'],
  accountant: ['patients.view'],
};

export function sessionAs(role: Role | 'support'): SessionView {
  if (role === 'support') {
    return {
      ...SESSION,
      tenantId: TENANT,
      platformAdmin: true,
      roles: [{ role: 'owner', tenantId: TENANT, branchId: null }],
      permissions: [...PERMISSIONS.owner],
      support: {
        grantId: ID(90),
        clinicName: 'مجمع الشفاء الطبي',
        reason: 'مراجعة ملف لا يظهر',
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
        now: new Date().toISOString(),
      },
    };
  }
  return {
    ...SESSION,
    tenantId: TENANT,
    roles: [{ role, tenantId: TENANT, branchId: null }],
    permissions: PERMISSIONS[role],
  };
}

/** A date of birth `years` ago (and a day, so the age is whole). */
export function bornYearsAgo(years: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function card(n: number, who: Person, extra: Partial<Card> = {}): Card {
  return {
    id: ID(n),
    displayName: who.display,
    fileNumber: 1000 + n,
    sex: 'female',
    birthDate: bornYearsAgo(34),
    birthDateEstimated: false,
    contactPhone: PHONE,
    state: 'active',
    ...extra,
  };
}

export function result(n: number, who: Person, extra: Partial<SearchResult> = {}): SearchResult {
  return {
    ...card(n, who),
    givenName: who.given,
    fatherName: who.father,
    familyName: who.family,
    archivedAt: null,
    matchedBy: 'name',
    matchedParts: [0, 1],
    mergedFileNumber: null,
    noShowCount: 0,
    familySize: 1,
    relation: null,
    ...extra,
  };
}

export const PHONE = phone();
export const SECOND_PHONE = phone();
export const REEM = person('female');
export const HOLDER = person('male');
export const CHILD = person('female', false);
export const DOCTOR = person('female');
export const OLD_DOCTOR = person('female');
export const EDITOR = person('female');

export const ALLOWED_ALL = {
  edit: true,
  archive: true,
  restore: false,
  merge: true,
  readLog: true,
};

/** Yesterday, fixed once: every chart() of a test shows the same `updatedAt`. */
const YESTERDAY = new Date(Date.now() - 86_400_000).toISOString();

export function chart(extra: Partial<Chart> = {}): Chart {
  const at = YESTERDAY;
  return {
    ...card(43, REEM),
    givenName: REEM.given,
    fatherName: REEM.father,
    familyName: REEM.family,
    motherName: REEM.mother,
    secondPhone: SECOND_PHONE,
    previousFileNumber: 'A-1180',
    registeredBranch: { id: ID(11), name: 'فرع الشهباء' },
    createdAt: '2026-03-12T09:00:00.000Z',
    createdByName: EDITOR.display,
    updatedAt: at,
    updatedByName: EDITOR.display,
    archivedAt: null,
    archivedByName: null,
    mergedInto: null,
    relation: 'wife',
    family: [
      { ...card(12, HOLDER, { sex: 'male', birthDate: bornYearsAgo(41) }), relation: 'holder' },
      {
        ...card(87, CHILD, { birthDate: bornYearsAgo(9), birthDateEstimated: true }),
        relation: 'daughter',
      },
    ],
    treatingDoctors: [
      { memberId: ID(51), name: DOCTOR.display, active: true },
      { memberId: ID(52), name: OLD_DOCTOR.display, active: false },
    ],
    fields: [
      {
        key: 'cf_1',
        label: 'جهة الإحالة',
        section: 'الإحالة',
        order: 0,
        type: 'single_choice',
        value: ID(61),
        sensitive: false,
        options: [
          { id: ID(61), label: 'طبيب آخر', archived: false },
          { id: ID(62), label: 'صيدلية', archived: false },
        ],
      },
      {
        key: 'cf_2',
        label: 'أفضل وقت للاتصال',
        section: 'التواصل',
        order: 0,
        type: 'text',
        value: null,
        sensitive: false,
        options: [],
      },
      {
        key: 'cf_3',
        label: 'سبب الإعفاء من الرسوم',
        section: 'الإعفاء',
        order: 0,
        type: 'text',
        value: 'حالة اجتماعية',
        sensitive: true,
        options: [],
      },
    ],
    allowed: { ...ALLOWED_ALL },
    origin: null,
    onlineBlocked: null,
    noShowCount: 0,
    ...extra,
  };
}

export const READS = {
  reads: [
    {
      at: new Date().toISOString(),
      actorName: EDITOR.display,
      roles: ['receptionist'],
      branchName: 'فرع الشهباء',
      support: false,
      supportAgentName: null,
      sensitiveIncluded: false,
    },
    {
      at: new Date(Date.now() - 3_600_000).toISOString(),
      actorName: null,
      roles: ['owner'],
      branchName: null,
      support: true,
      supportAgentName: DOCTOR.display,
      sensitiveIncluded: true,
    },
  ],
  page: 1,
  pageSize: 5,
  total: 38,
  supportTotal: 1,
};

export const DOCTORS = {
  doctors: [
    { memberId: ID(51), name: DOCTOR.display, active: true },
    { memberId: ID(52), name: OLD_DOCTOR.display, active: false },
  ],
};

export const FIELDS: { fields: FormField[] } = {
  fields: [
    {
      key: 'cf_1',
      label: 'جهة الإحالة',
      type: 'single_choice',
      required: false,
      validation: { minLength: null, maxLength: null, min: null, max: null, pattern: null },
      default: null,
      options: [
        { id: ID(61), label: 'طبيب آخر' },
        { id: ID(62), label: 'صيدلية' },
      ],
      section: 'الإحالة',
      order: 0,
      editable: true,
      sensitive: false,
    },
    {
      key: 'cf_4',
      label: 'رقم بطاقة التأمين',
      type: 'text',
      required: false,
      validation: { minLength: 8, maxLength: 12, min: null, max: null, pattern: null },
      default: null,
      options: [],
      section: 'التأمين',
      order: 0,
      editable: true,
      sensitive: false,
    },
  ],
};

/** The A-03 routes' default answers for a member; tests override `api.answers` per case. */
export function patientsApi(role: Role | 'support' = 'receptionist', count = 1284): FakeApi {
  const api = fakeApi(sessionAs(role));
  api.answers['/api/patients/count'] = () =>
    json(200, {
      active: count,
      archived: role === 'owner' ? 3 : 0,
      limitedToMyPatients: false,
    });
  api.answers['/api/patients/recent'] = () => json(200, { items: [] });
  api.answers['/api/patients/search'] = () =>
    json(200, { results: [], truncated: false, limitedToMyPatients: false });
  api.answers['/api/patients/doctors'] = () => json(200, DOCTORS);
  api.answers['/api/patients/fields'] = () => json(200, FIELDS);
  api.answers['/api/patients/family'] = () => json(200, { holder: null, members: [] });
  api.answers['/api/patients/duplicates'] = () => json(200, { candidates: [] });
  api.answers[`/api/patients/${ID(43)}`] = () => json(200, chart());
  api.answers[`/api/patients/${ID(43)}/reads`] = () => json(200, READS);
  return api;
}

export async function open(api: FakeApi, path: string): Promise<Rendered> {
  // An earlier test's `offline` event leaves the query library's global state offline (it pauses
  // every read until an `online` event): each page starts online, as the browser says.
  onlineManager.setOnline(true);
  const shown = await renderShell('clinic', api, path);
  await flush(60);
  return shown;
}

/** The control whose label reads `name` (the required asterisk left out). */
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- the caller names the element it expects, as querySelector<T>
export function control<T extends HTMLElement = HTMLInputElement>(
  root: ParentNode,
  name: string,
): T {
  for (const label of root.querySelectorAll('label')) {
    if (label.textContent.replace('*', '').trim() !== name) continue;
    const id = label.htmlFor;
    // A checkbox or a switch sits inside its label; its own role is what a person presses.
    const found = id
      ? root.querySelector<T>(`[id="${id}"]`)
      : label.querySelector<T>('[role="checkbox"], [role="switch"], input');
    if (found) return found;
  }
  throw new Error(`no control labelled ${name}`);
}

/** The value, or the test fails naming what was missing (lint: no casts in the tests). */
export function must<T>(value: T | null | undefined, what = 'element'): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`);
  return value;
}

export function textOf(root: ParentNode): string {
  return (root as HTMLElement).textContent;
}

/** The registration form: the wide drawer on a desktop, or the full page on a phone. */
export function form(): HTMLElement {
  const found = document.querySelector<HTMLElement>('[data-testid="patient-form"]');
  if (!found) throw new Error('no patient form');
  return found;
}

export async function press(element: HTMLElement, key: string): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    await Promise.resolve();
  });
}
