// Fixtures of offline cash (slice A-06-13; drawings `A06Rates` offline and «فاتورة جديدة»,
// `A06Invoice` offline, `A06Pay` offline and failed, `A06SheetReceipt` offline; spec A-06
// criteria 27, 28, 48): A-06's receptionist with `queue.offline` and a device kept on the browser,
// the store of today's branch with its billing block (the rates as last synced at 10:28, the rate
// of 09:05, today's prices, the open drawer, the issued invoice 2026-000184 and the next
// provisional numbers 12 and 7), the offline routes answered, and a switch that cuts the network.
// Synthetic names only (`@shifa/testing`, through a06-support.ts).
import type { Schemas } from '@shifa/api-client-ts';
import { createRandom, generatePhone } from '@shifa/testing';
import { vi } from 'vitest';
import type { StoreKey } from '../src/offline/store.ts';
import { NO_VOICE } from './a05-board-support.ts';
import { DOCTOR_ID, INVOICE_ID, invoice, invoiceApi, PATIENT_ID } from './a06-invoice-support.ts';
import {
  at,
  context,
  DOCTOR,
  ID,
  NOW,
  PATIENT_A,
  PATIENT_B,
  ratesNow,
  SHAHBA,
  TENANT,
} from './a06-support.ts';
import { flush } from './render.tsx';
import { type FakeApi, json, SESSION } from './support.ts';

const phones = createRandom(2026_12_15);
const PHONE_A = generatePhone(phones, 'SY');
const PHONE_B = generatePhone(phones, 'SY');

export type Snapshot = Schemas['OfflineSnapshot'];
export type OfflineBilling = Schemas['OfflineBilling'];
export type OfflineCommand = Schemas['OfflineCommand'];
export type CommandResult = Schemas['OfflineCommandResult'];

export const KEY: StoreKey = { tenantId: TENANT, branchId: SHAHBA, userId: SESSION.userId };
export const DEVICE = ID(98);
export const SESSION_ID = ID(40);
export const DATE = '2026-12-02';
export const CONSULT = ID(52);
export const XRAY = ID(54);
export const VISIT_TYPE = ID(55);
export const QUEUE_ID = ID(56);
export const APPOINTMENT_A = ID(57);
export const APPOINTMENT_B = ID(58);
export const PATIENT_B_ID = ID(72);
/** When the device last took the rates. */
export const SYNCED_AT = at('10:28');

const syp = (minor: string) => ({ currency: 'SYP' as const, minor });

export function offlineBilling(extra: Partial<OfflineBilling> = {}): OfflineBilling {
  return {
    rates: { ...ratesNow(), syncedAt: SYNCED_AT },
    services: [
      {
        id: CONSULT,
        name: 'معاينة',
        code: null,
        currency: 'SYP',
        price: syp('150000'),
        priceSource: 'clinic',
        appointmentTypeIds: [VISIT_TYPE],
      },
      {
        id: XRAY,
        name: 'تصوير شعاعي',
        code: null,
        currency: 'USD',
        price: { currency: 'USD', minor: '500' },
        priceSource: 'branch',
        appointmentTypeIds: [],
      },
    ],
    context: context(SHAHBA, { session: { id: SESSION_ID, state: 'open' } }),
    session: {
      id: SESSION_ID,
      state: 'open',
      branchId: SHAHBA,
      branchDay: DATE,
      openedAt: at('08:32'),
      currencies: ['SYP', 'TRY', 'USD'],
    },
    drawerCash: [
      syp('500000'),
      { currency: 'USD', minor: '10000' },
      { currency: 'TRY', minor: '0' },
    ],
    openInvoices: [invoice()],
    patientCredit: [],
    counters: { nextInvoice: 12, nextReceipt: 7 },
    ...extra,
  };
}

const appointment = (id: string, patientId: string, status: 'waiting' | 'in_room') => ({
  id,
  patientId,
  memberId: DOCTOR_ID,
  typeId: VISIT_TYPE,
  roomId: null,
  queueId: QUEUE_ID,
  startsAt: at('10:00'),
  endsAt: at('10:15'),
  status,
  source: 'phone' as const,
  approval: null,
  ticketNumber: null,
  updatedAt: NOW,
});

/** Today of the branch as the device keeps it: two patients of the doctor, and the billing. */
export function offlineSnapshot(extra: Partial<Snapshot> = {}): Snapshot {
  return {
    cursor: `${DATE}.b.10`,
    timeZone: 'Asia/Damascus',
    date: DATE,
    now: NOW,
    deviceId: DEVICE,
    cards: [],
    appointments: [
      appointment(APPOINTMENT_A, PATIENT_ID, 'in_room'),
      appointment(APPOINTMENT_B, PATIENT_B_ID, 'waiting'),
    ],
    patients: [
      {
        id: PATIENT_ID,
        displayName: PATIENT_A,
        fileNumber: 10233,
        contactPhone: PHONE_A,
        sex: 'female',
        ageYears: 34,
        noShowCount: 0,
        optIn: null,
      },
      {
        id: PATIENT_B_ID,
        displayName: PATIENT_B,
        fileNumber: 10288,
        contactPhone: PHONE_B,
        sex: 'male',
        ageYears: 41,
        noShowCount: 0,
        optIn: null,
      },
    ],
    doctors: [{ memberId: DOCTOR_ID, name: DOCTOR }],
    rooms: [],
    voice: null,
    playList: null,
    types: [{ id: VISIT_TYPE, name: 'معاينة', durationMinutes: 15 }],
    billing: offlineBilling(),
    settings: { branch: { ticketWidth: '80', ticketLabel: 'doctor_and_room' }, doctors: [] },
    counters: [],
    ...extra,
  };
}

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

export interface CashBench {
  api: FakeApi;
  net: { cut: boolean };
  /** The bodies of the writes that never reached the server, by path. */
  lost: Record<string, unknown[]>;
}

/**
 * A-06's billing routes for a receptionist with `queue.offline` and a device kept here, the
 * offline routes answered (the snapshot with billing; nothing taken by the upload until asked),
 * and `net.cut` failing every request with no answer, as when the internet drops.
 */
export function cashBench(extra: readonly string[] = []): CashBench {
  const api = invoiceApi('receptionist');
  const session = api.session;
  if (session) {
    api.session = { ...session, permissions: [...session.permissions, 'queue.offline', ...extra] };
  }
  localStorage.setItem(
    `shifa:device:${TENANT}:${SESSION.userId}`,
    JSON.stringify({ deviceId: DEVICE, label: 'استقبال-1' }),
  );
  api.answers['/api/devices'] = () => json(201, { deviceId: DEVICE, label: 'استقبال-1' });
  api.answers['/api/offline/snapshot'] = () => json(200, offlineSnapshot());
  api.answers['/api/offline/changes'] = () =>
    json(200, { cursor: `${DATE}.b.11`, now: NOW, changes: [], more: false });
  api.answers['/api/offline/commands'] = (body) => {
    const sent = body as { commands: { commandId: string }[] };
    return json(200, { serverTime: NOW, results: sent.commands.map((c) => applied(c.commandId)) });
  };
  api.answers['/api/queue/today'] = () =>
    json(200, {
      timeZone: 'Asia/Damascus',
      date: DATE,
      now: NOW,
      hasShiftsToday: false,
      cards: [],
      summary: { waiting: 0, inRoom: 0, done: 0, noShow: 0, avgWaitMinutes: null },
      screens: [],
      ticketLabel: 'doctor_and_room',
      voice: NO_VOICE,
    });
  const bench: CashBench = { api, net: { cut: false }, lost: {} };
  const real = api.fetch;
  api.fetch = async (request) => {
    if (!bench.net.cut) return real(request);
    const path = new URL(request.url).pathname;
    const text = request.method === 'GET' ? '' : await request.clone().text();
    if (text) (bench.lost[path] ??= []).push(JSON.parse(text) as unknown);
    throw new TypeError('Failed to fetch');
  };
  return bench;
}

/** The fixture's time (10:40 in Damascus), timers left real. */
export function atFixtureTime(): void {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(NOW) });
}

/** Waits (in small flushes) until `ready` holds, up to about 3 s. */
export async function until(ready: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 60; i += 1) {
    if (ready()) return;
    await flush(50);
  }
  throw new Error(`waited for ${what}`);
}

export { DOCTOR_ID, INVOICE_ID, PATIENT_ID };
