// Fixtures of «مراجع بدون موعد» and the arrival in A-04's list and detail (slice A-05-14; drawings
// `A05WalkIn` and `A05Arrival` on "Shifa Screens · Clinic web", approved 2026-12-01; screen contract
// sections «مراجع بدون موعد» and arrival): the board's branch at 10:40 with Samer (slot shift, in
// a shift now), Dima (queue shift, before her shift) and Lina (shift ended); the answers of
// `GET /queue/walk-in-options`, `POST /queue/walk-ins`, A-03's search and duplicate check, and the
// A-05 fields of A-04's day list and detail. Typed from the generated client, parsed with the
// contracts by a05w-contract.test.ts. Synthetic names only (`@shifa/testing`).
import type { Schemas } from '@shifa/api-client-ts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { AID, BRANCH, CONSULT, FOLLOW_UP, TYPES } from './a04-support.ts';
import { type BoardBench, boardApi } from './a05-board-bench.tsx';
import {
  at,
  DIMA,
  dimaCard,
  ROOM_3,
  ROOM_4,
  SAMER,
  SECOND,
  samerCard,
  ticket,
} from './a05-board-support.ts';
import { json } from './support.ts';

export type WalkInOptions = Schemas['QueueWalkInOptions'];
export type WalkInDoctor = Schemas['QueueWalkInDoctor'];
export type WalkInResult = Schemas['AddWalkInResult'];
export type SearchResult = Schemas['PatientSearchResult'];

const random = createRandom(2026_12_14);
const person = (sex: 'male' | 'female') =>
  generatePersonName(random, { sex, adult: true, region: 'aleppo' });

export const WALKER = person('male');
export const WALKER_NAME = `${WALKER.given} ${WALKER.father} ${WALKER.family}`;
export const WALKER_PHONE = generatePhone(random, 'SY');
export const WALKER_ID = AID(400);
export const WALKER_FILE = 10955;
export const OTHER_WALKER = person('female');
export const OTHER_WALKER_NAME = `${OTHER_WALKER.given} ${OTHER_WALKER.family}`;
export const NEW_NAME = person('male');
/** The quick registration's phones (the generator's, never a real-format number). */
export const NEW_PHONE = generatePhone(random, 'SY');
export const SIMILAR_PHONE = generatePhone(random, 'SY');

const lina = person('female');
export const LINA = { memberId: AID(112), name: `د. ${lina.given} ${lina.family}` };
export const Q_LINA = AID(152);
export const PLACE_AFTER = [person('female'), person('male')].map((p) => `${p.given} ${p.family}`);

export const WALK_INS = '/api/queue/walk-ins';
export const OPTIONS = '/api/queue/walk-in-options';
export const SEARCH = '/api/patients/search';
export const DUPLICATES = '/api/patients/duplicates';

export function walkInDoctor(extra: Partial<WalkInDoctor> = {}): WalkInDoctor {
  return {
    memberId: SAMER.memberId,
    name: SAMER.name,
    queueId: AID(150),
    room: { ...ROOM_3, source: 'default' },
    mode: 'slot',
    available: true,
    reason: null,
    startsAt: null,
    ahead: 4,
    expectedAt: at('11:45'),
    delayMinutes: 15,
    placeAfter: PLACE_AFTER,
    rule: { rule: 'every_n', n: 2 },
    nextNumber: 17,
    overCapacity: false,
    ...extra,
  };
}

/** Samer now; Dima before her 11:00 shift; Lina’s shift ended. */
export function options(extra: Partial<WalkInOptions> = {}): WalkInOptions {
  return {
    doctors: [
      walkInDoctor(),
      walkInDoctor({
        memberId: DIMA.memberId,
        name: DIMA.name,
        queueId: AID(151),
        room: { ...ROOM_4, source: 'default' },
        mode: 'queue',
        available: false,
        reason: 'before_shift',
        startsAt: at('11:00'),
        ahead: 0,
        expectedAt: null,
        delayMinutes: null,
        placeAfter: [],
        nextNumber: 4,
      }),
      walkInDoctor({
        memberId: LINA.memberId,
        name: LINA.name,
        queueId: Q_LINA,
        room: null,
        available: false,
        reason: 'ended',
        ahead: 0,
        expectedAt: null,
        delayMinutes: null,
        placeAfter: [],
        nextNumber: 9,
      }),
    ],
    ...extra,
  };
}

/** Dima in a full queue shift now: the walk-in takes number 21, past her 20. */
export function overOptions(): WalkInOptions {
  return {
    doctors: [
      walkInDoctor({
        memberId: DIMA.memberId,
        name: DIMA.name,
        queueId: AID(151),
        room: { ...ROOM_4, source: 'default' },
        mode: 'queue',
        ahead: 6,
        expectedAt: at('12:10'),
        delayMinutes: null,
        placeAfter: [],
        rule: { rule: 'arrival', n: 2 },
        nextNumber: 21,
        overCapacity: true,
      }),
    ],
  };
}

export function searchResult(extra: Partial<SearchResult> = {}): SearchResult {
  return {
    id: WALKER_ID,
    displayName: WALKER_NAME,
    fileNumber: WALKER_FILE,
    sex: 'male',
    birthDate: '1985-03-02',
    birthDateEstimated: false,
    contactPhone: WALKER_PHONE,
    state: 'active',
    givenName: WALKER.given,
    fatherName: WALKER.father,
    familyName: WALKER.family,
    archivedAt: null,
    matchedBy: 'phone',
    matchedParts: [],
    mergedFileNumber: null,
    noShowCount: 2,
    familySize: 1,
    relation: null,
    ...extra,
  };
}

/** The candidate A-03 names for a quick registration typed like the chosen chart. */
export function candidate(): Schemas['DuplicateCandidate'] {
  return {
    visible: true,
    fileNumber: WALKER_FILE,
    reason: 'same_phone_similar_name',
    card: {
      id: WALKER_ID,
      displayName: WALKER_NAME,
      fileNumber: WALKER_FILE,
      sex: 'male',
      birthDate: '1985-03-02',
      birthDateEstimated: false,
      contactPhone: WALKER_PHONE,
      state: 'active',
    },
  };
}

/** What `POST /queue/walk-ins` answers: number 17 waiting at Samer’s, its ticket. */
export function walkInResult(extra: Partial<WalkInResult> = {}): WalkInResult {
  const card = samerCard({ version: 8 });
  return {
    entry: {
      ...SECOND,
      appointmentId: AID(410),
      ticketNumber: 17,
      source: 'walk_in',
      status: 'waiting',
      slotStart: null,
      arrivedAt: at('10:41'),
      expectedAt: at('11:45'),
      ahead: 4,
      marks: ['walk_in'],
      patient: {
        id: WALKER_ID,
        displayName: WALKER_NAME,
        fileNumber: WALKER_FILE,
        ageYears: 41,
        noShowCount: 2,
      },
      type: { id: FOLLOW_UP.id, name: FOLLOW_UP.name },
    },
    patient: { id: WALKER_ID, fileNumber: WALKER_FILE },
    card,
    ticket: ticket(17, { ahead: 4, expectedAt: at('11:45') }),
    ...extra,
  };
}

export interface WalkInBench extends BoardBench {
  options: { answer: () => Response | Promise<Response> };
  add: { answer: (body: unknown) => Response | Promise<Response> };
  search: { answer: () => Response | Promise<Response> };
  duplicates: { answer: () => Response | Promise<Response> };
}

/** The board's bench with the walk-in's answers (reception may register charts). */
export function walkInApi(extra: string[] = ['patients.manage']): WalkInBench {
  const board = boardApi('reception');
  const session = board.api.session;
  if (session) session.permissions = [...session.permissions, ...extra];
  const bench: WalkInBench = {
    ...board,
    options: { answer: () => json(200, options()) },
    add: { answer: () => json(201, walkInResult()) },
    search: {
      answer: () =>
        json(200, {
          results: [
            searchResult(),
            searchResult({
              id: AID(401),
              displayName: OTHER_WALKER_NAME,
              fileNumber: 10120,
              noShowCount: 0,
            }),
          ],
          truncated: false,
          limitedToMyPatients: false,
        }),
    },
    duplicates: { answer: () => json(200, { candidates: [] }) },
  };
  const { api } = bench;
  api.answers[OPTIONS] = () => bench.options.answer();
  api.answers[WALK_INS] = (body) => bench.add.answer(body);
  api.answers[SEARCH] = () => bench.search.answer();
  api.answers[DUPLICATES] = () => bench.duplicates.answer();
  api.answers['/api/scheduling/appointment-types'] = () => json(200, TYPES);
  api.answers[`/api/queue/entries/${AID(410)}/ticket`] = () =>
    json(200, ticket(17, { copy: true }));
  return bench;
}

export { BRANCH, CONSULT, DIMA, dimaCard, FOLLOW_UP, SAMER };
