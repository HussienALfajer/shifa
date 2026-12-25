// Fixtures of offline reception (slice A-05-13): the branch's day of a05-board-support.ts as
// `GET /offline/snapshot` answers it (the cards, their appointments and charts, doctors, rooms,
// types, settings, each occurrence's next ticket number), changes as `GET /offline/changes`
// answers them, the shell client on a fake fetch, and a store key per clinic × branch × member.
// IndexedDB is fake-indexeddb's (imported by each test file). Synthetic data only.
import type { Schemas } from '@shifa/api-client-ts';
import { createShellClient } from '../src/client.ts';
import type { StoreKey } from '../src/offline/store.ts';
import { AID, BRANCH, TENANT, ZONE } from './a04-support.ts';
import {
  type Card,
  DATE,
  DIMA,
  dimaCard,
  type Entry,
  FOLLOW,
  NOW,
  ROOM_3,
  ROOM_4,
  SAMER,
  samerCard,
} from './a05-board-support.ts';
import { SESSION } from './support.ts';

export type Snapshot = Schemas['OfflineSnapshot'];
export type Changes = Schemas['OfflineChanges'];
export type Change = Schemas['OfflineChange'];
export type OfflineAppointment = Schemas['OfflineAppointment'];
export type CommandResult = Schemas['OfflineCommandResult'];

export const DEVICE = AID(200);
export const KEY: StoreKey = { tenantId: TENANT, branchId: BRANCH, userId: SESSION.userId };
export const OTHER_CLINIC: StoreKey = { ...KEY, tenantId: AID(4) };
export const CURSOR = `${DATE}.b.10`;

const entriesOf = (card: Card): Entry[] => [
  ...(card.inRoom ? [card.inRoom] : []),
  ...card.waiting,
  ...card.notArrived,
  ...card.exits,
];

export function appointmentOf(card: Card, e: Entry): OfflineAppointment {
  return {
    id: e.appointmentId,
    patientId: e.patient.id,
    memberId: card.doctor.memberId,
    typeId: e.type.id,
    roomId: card.room?.id ?? null,
    queueId: card.queueId,
    startsAt: e.slotStart ?? card.occurrence.start,
    endsAt: e.slotStart ?? card.occurrence.start,
    status: e.status,
    source: e.source,
    approval: e.approval,
    ticketNumber: e.ticketNumber,
    updatedAt: NOW,
  };
}

export function snapshot(extra: Partial<Snapshot> = {}): Snapshot {
  const cards = [samerCard(), dimaCard()];
  const entries = cards.flatMap((c) => entriesOf(c).map((e) => ({ card: c, e })));
  return {
    cursor: CURSOR,
    timeZone: ZONE,
    date: DATE,
    now: NOW,
    deviceId: DEVICE,
    cards,
    appointments: entries.map(({ card, e }) => appointmentOf(card, e)),
    patients: entries.map(({ e }) => ({
      id: e.patient.id,
      displayName: e.patient.displayName,
      fileNumber: e.patient.fileNumber,
      contactPhone: `+9639${String(e.patient.fileNumber).padStart(8, '0')}`,
      sex: 'female',
      ageYears: e.patient.ageYears ?? 30,
      noShowCount: e.patient.noShowCount,
      optIn: null,
    })),
    doctors: [SAMER, DIMA],
    rooms: [
      { ...ROOM_3, phraseKey: 'd.clinic.3' },
      { ...ROOM_4, phraseKey: null },
    ],
    voice: null,
    playList: null,
    types: [{ id: FOLLOW.id, name: FOLLOW.name, durationMinutes: 15 }],
    billing: null,
    settings: {
      branch: { ticketWidth: '80', ticketLabel: 'doctor_and_room' },
      doctors: [
        { memberId: SAMER.memberId, walkInRule: 'every_n', n: 2, defaultRoomId: ROOM_3.id },
        { memberId: DIMA.memberId, walkInRule: 'arrival', n: 2, defaultRoomId: ROOM_4.id },
      ],
    },
    counters: [
      { queueId: samerCard().queueId, memberId: SAMER.memberId, nextTicketNumber: 15 },
      { queueId: dimaCard().queueId, memberId: DIMA.memberId, nextTicketNumber: 4 },
    ],
    ...extra,
  };
}

export function changes(list: Change[], extra: Partial<Changes> = {}): Changes {
  return { cursor: `${DATE}.b.11`, now: NOW, changes: list, more: false, ...extra };
}

/** A recorded fetch answering by path (`/api/offline/snapshot`), with every request kept. */
export interface FetchBench {
  answers: Record<string, (request: Request) => Response | Promise<Response>>;
  requests: { method: string; path: string; url: URL; body: unknown }[];
  fetch: (request: Request) => Promise<Response>;
}

export function fetchBench(): FetchBench {
  const bench: FetchBench = {
    answers: {},
    requests: [],
    fetch: async (request) => {
      const url = new URL(request.url);
      const text = request.method === 'GET' ? '' : await request.clone().text();
      bench.requests.push({
        method: request.method,
        path: url.pathname,
        url,
        body: text ? (JSON.parse(text) as unknown) : undefined,
      });
      const answer = bench.answers[url.pathname];
      if (!answer) throw new TypeError('Failed to fetch');
      return answer(request);
    },
  };
  return bench;
}

/** The shell's typed client on the bench's fetch. */
export const clientOn = (bench: FetchBench) =>
  createShellClient({ origin: 'https://clinic.test', fetch: bench.fetch }).api;

export const ok = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });

export const refusal = (status: number, code: string) =>
  new Response(JSON.stringify({ error: { code, message: 'Error' } }), {
    status,
    headers: { 'content-type': 'application/json' },
  });

/** The result the server gives an applied command. */
export const applied = (commandId: string, extra: Partial<CommandResult> = {}): CommandResult => ({
  commandId,
  outcome: 'applied',
  remaps: {},
  conflict: null,
  notice: null,
  duplicateOf: [],
  rejected: null,
  created: null,
  ...extra,
});

/** A command of the outbox (made now, a fresh id). */
export function commandOf(
  type: Schemas['OfflineCommandType'],
  payload: Schemas['OfflineCommandPayload'],
): Schemas['OfflineCommand'] {
  return { commandId: crypto.randomUUID(), type, payload, deviceTime: new Date().toISOString() };
}
