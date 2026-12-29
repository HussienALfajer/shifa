// Fixtures of «الزيارة», its addenda and «عباراتي» (slice A-07-11; drawings `A07Visit`, `A07Addendum`,
// `A07Phrases`, approved 2026-12-16; the screen contract's rows of the same names): the visit of the
// patient in Samer's room (a05-board-support.ts), written, signed or another doctor's. Typed from
// the generated client and parsed with the contracts by a07-contract.test.ts. Synthetic names
// only (`@shifa/testing`).
import type { Schemas } from '@shifa/api-client-ts';
import type { SessionView } from '@shifa/contracts';
import { must } from './a03-support.ts';
import { AID, BRANCH, TENANT, TYPES, ZONE } from './a04-support.ts';
import { at, DIMA, E_IN_ROOM, FOLLOW, IN_ROOM, SAMER } from './a05-board-support.ts';
import { a05dApi, a05dSession, buttonNamed } from './a05d-support.ts';
import { click, flush } from './render.tsx';
import { type FakeApi, json } from './support.ts';

export type Visit = Schemas['Visit'];
type Section = Visit['sections'][number];

export const VISIT_ID = AID(700);
export const VISIT_PAGE = `/visits/${VISIT_ID}`;
export const VISIT_API = `/api/clinical/visits/${VISIT_ID}`;
export const NOTE_API = `${VISIT_API}/note`;
export const PHRASES_PAGE = '/account/phrases';

export const COMPLAINT = 'ألم في الحلق وحرارة منذ يومين.';

export const section = (linkId: string, extra: Partial<Section> = {}): Section => ({
  linkId,
  text: '',
  version: 0,
  copiedFrom: null,
  addendaCount: 0,
  ...extra,
});

const EMPTY_NOTE = [
  section('chief_complaint'),
  section('present_illness'),
  section('examination'),
  section('assessment'),
  section('plan'),
  section('follow_up_advice'),
];
export const WRITTEN = EMPTY_NOTE.map((s) =>
  s.linkId === 'chief_complaint' ? { ...s, text: COMPLAINT, version: 1 } : s,
);

/** One's own draft, as «التالي» opened it, with a chief complaint. */
export function visit(extra: Partial<Visit> = {}): Visit {
  return {
    id: VISIT_ID,
    dentalInNote: [],
    patient: {
      id: IN_ROOM.patient.id,
      displayName: IN_ROOM.patient.displayName,
      fileNumber: IN_ROOM.patient.fileNumber,
      sex: 'female',
      age: { years: 34, months: null, estimated: false },
      ageBand: 'adult',
      mergedInto: null,
    },
    doctor: { ...SAMER, active: true },
    own: true,
    branchId: BRANCH,
    timeZone: ZONE,
    appointment: {
      id: E_IN_ROOM,
      startsAt: at('10:00'),
      queueNumber: 12,
      inRoomSince: at('10:31'),
      state: 'in_room',
    },
    visitType: FOLLOW,
    reasonForVisit: 'ألم حلق وحرارة',
    state: 'draft',
    empty: false,
    template: { url: 'shifa:core/visit-note', version: 1 },
    sections: WRITTEN,
    vitals: [
      {
        id: AID(710),
        takenAt: at('10:22'),
        recordedBy: { memberId: AID(711), name: 'لينا سعيد' },
        values: {
          systolic: '130',
          diastolic: '85',
          pulse: '88',
          temperature: '37.9',
          weight: '64.0',
          height: null,
          spo2: null,
        },
        bmi: null,
        marks: {
          systolic: 'high',
          diastolic: 'normal',
          pulse: 'normal',
          temperature: 'high',
          spo2: null,
          bmi: null,
        },
        rangeSet: { source: 'platform', version: '1' },
        syncedLate: false,
        version: 1,
      },
    ],
    diagnoses: [],
    services: [],
    servicesVersion: 'services-1',
    followUp: null,
    plannedFollowUp: null,
    attachments: [],
    prescriptions: [],
    bundles: [],
    signed: null,
    addenda: [],
    alerts: [
      {
        kind: 'allergy',
        severity: 'critical',
        label: 'بنسلين',
        detail: 'طفح',
        source: 'clinic',
        historyItemId: AID(720),
      },
    ],
    summary: {
      allergies: [
        {
          historyItemId: AID(720),
          agent: 'بنسلين',
          reaction: 'طفح',
          severity: 'severe',
          source: 'clinic',
        },
      ],
      noKnownAllergy: false,
      chronic: [],
      medications: [],
      lastVisit: null,
    },
    version: 3,
    createdAt: at('10:31'),
    updatedAt: at('10:46'),
    allowed: ['edit_note', 'copy_previous', 'sign'],
    supportSession: false,
    teeth: null,
    ...extra,
  };
}

export const ADDENDUM: Visit['addenda'][number] = {
  id: AID(730),
  reason: 'correction',
  otherReason: null,
  linkId: 'chief_complaint',
  text: 'مدة الأعراض ثلاثة أيام لا يومان.',
  author: { memberId: DIMA.memberId, name: DIMA.name },
  at: at('18:20'),
};

export const signedVisit = (extra: Partial<Visit> = {}): Visit =>
  visit({
    state: 'signed',
    signed: { at: at('10:52'), byName: SAMER.name },
    version: 4,
    allowed: ['add_addendum'],
    ...extra,
  });

type Book = Schemas['PhraseBook'];
type Phrase = Schemas['DoctorPhrase'];

export function phrase(n: number, extra: Partial<Phrase> = {}): Phrase {
  return {
    id: AID(750 + n),
    linkId: 'plan',
    label: null,
    text: `عبارة الخطة ${'أ'.repeat(n)}`,
    position: n,
    useCount: n,
    lastUsedAt: null,
    version: 1,
    ...extra,
  };
}

export const PRESSURE = phrase(1, {
  label: 'قياس الضغط',
  text: 'إعادة قياس الضغط بعد أسبوعين.',
  useCount: 35,
  lastUsedAt: at('09:00'),
});
export const FLUIDS = phrase(2, { text: 'سوائل دافئة وراحة.', useCount: 87 });
export const NORMAL = phrase(3, {
  linkId: 'chief_complaint',
  label: 'مراجعة الضغط',
  text: 'مراجعة لقياس الضغط',
});

export function book(extra: Partial<Book> = {}): Book {
  return {
    listVersion: '2026.1',
    sections: EMPTY_NOTE.map(({ linkId }) => {
      const mine =
        linkId === 'plan' ? [PRESSURE, FLUIDS] : linkId === 'chief_complaint' ? [NORMAL] : [];
      return {
        linkId,
        count: mine.length,
        limit: 50,
        mine,
        platform:
          linkId === 'plan' ? [{ id: 'plan-1', text: 'خافض حرارة عند اللزوم', hidden: false }] : [],
      };
    }),
    ...extra,
  };
}

export type A07Role = 'doctor' | 'other' | 'assistant' | 'support';

export function a07Session(role: A07Role): SessionView {
  const base = a05dSession(role === 'support' ? 'support' : 'doctor');
  const keys = ['clinical.notes.view', ...(role === 'support' ? [] : ['patients.view'])];
  if (role === 'support') return { ...base, permissions: [...base.permissions, ...keys] };
  if (role === 'assistant')
    return {
      ...base,
      roles: [{ role: 'assistant', tenantId: TENANT, branchId: null }],
      permissions: keys,
    };
  return { ...base, permissions: [...base.permissions, ...keys, 'clinical.notes.write'] };
}

/** A save answered as the server does: each section one version on. */
export function savedNote(body: unknown, version = 4) {
  const { sections } = body as Schemas['SaveNoteRequest'];
  return {
    version,
    updatedAt: at('10:48'),
    sections: sections.map((s) => ({
      linkId: s.linkId,
      text: s.text,
      version: s.baseVersion + 1,
      copiedFrom: null,
    })),
  };
}

/** The fake API with the visit's routes answered; tests change `answers` per case. */
export function a07Api(role: A07Role = 'doctor', shown: Visit = visit()): FakeApi {
  const api = a05dApi('doctor');
  api.session = a07Session(role);
  api.answers[VISIT_API] = () => json(200, shown);
  api.answers[NOTE_API] = (body) => json(200, savedNote(body));
  api.answers['/api/me/phrases'] = () => json(200, book());
  api.answers['/api/scheduling/appointment-types'] = () => json(200, TYPES);
  return api;
}

/** The writing field of the note's section called `name`. */
export function noteField(name: string): HTMLTextAreaElement {
  const found = [...document.querySelectorAll<HTMLElement>('[role="group"]')].find(
    (g) => g.querySelector('h2, h3, h4')?.textContent.startsWith(name) === true,
  );
  return must(found?.querySelector<HTMLTextAreaElement>('textarea'), `note section ${name}`);
}

const menuItem = (word: string) =>
  [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((m) =>
    m.textContent.includes(word),
  );

/** Opens the menu named `trigger` and chooses the item holding `item`. */
export async function choose(trigger: string, item: string): Promise<void> {
  await click(buttonNamed(document, trigger));
  await flush(40);
  await click(must(menuItem(item), `menu item ${item}`));
  await flush(60);
}

export const callsTo = (api: FakeApi, call: string) => api.calls.filter((c) => c === call).length;
