// What a member keeps on a device (slice A-07-16), apart from React: the store, the notes open on a
// page and the sending of the rest, over the fake API and `fake-indexeddb`. Synthetic words only.
import type { Schemas } from '@shifa/api-client-ts';
import type { SessionView } from '@shifa/contracts';
import { createShellClient } from '../src/client.ts';
import { ClinicalDevice } from '../src/clinical/device/device.ts';
import {
  type DeviceStore,
  type KeptDiagnosis,
  type KeptDraft,
  type KeptVitals,
  openDeviceStore,
} from '../src/clinical/device/store.ts';
import type { QueueOwner } from '../src/clinical/files/queue-store.ts';
import { NoteSaver } from '../src/clinical/visit/note-saver.ts';
import { noteSender } from '../src/clinical/visit/send-note.ts';
import { must } from './a03-support.ts';
import { AID } from './a04-support.ts';
import { at } from './a05-board-support.ts';
import { ADD_API, FREE, ofText } from './a07-diagnosis-support.ts';
import { keyOf } from './a07-queue-support.ts';
import { NOTE_API, savedNote, VISIT_ID, WRITTEN } from './a07-visit-support.ts';
import { saved as savedVitals, VITALS_API } from './a07-vitals-support.ts';
import { type FakeApi, fakeApi, json, SESSION } from './support.ts';

export const NAME = 'مريض تجريبي';
export const WORDS = 'راحة وسوائل دافئة';

/** `GET /me/clinics` of a doctor of the clinic `here` and of `there`. */
export const twoClinics = (here: string | null, there: string) => ({
  clinics: [
    { id: here, name: 'عيادة أولى' },
    { id: there, name: 'عيادة ثانية' },
  ].map(({ id, name }) => ({
    tenantId: id,
    name,
    status: 'active',
    selectable: true,
    roles: ['doctor'],
    tenantWide: false,
    lastActiveAt: null,
    solo: true,
    branches: [],
  })),
  invitations: [],
});

let member = 0;
/** Another member at each call. */
export const someone = (): QueueOwner => {
  member += 1;
  return { tenantId: AID(900), userId: AID(1000 + member) };
};

export const sessionOf = ({ tenantId, userId }: QueueOwner): SessionView => ({
  ...SESSION,
  tenantId,
  userId,
});

export const store = async (who: QueueOwner): Promise<DeviceStore> =>
  must(await openDeviceStore(who, await keyOf(who)), 'store');

/** The plan typed over its version `version`. */
export const draft = (extra: Partial<KeptDraft> = {}, version = 0): KeptDraft => ({
  id: VISIT_ID,
  at: Date.now(),
  patientName: NAME,
  problem: null,
  note: {
    command: null,
    sections: [
      {
        linkId: 'plan',
        text: WORDS,
        copiedFrom: null,
        held: { text: '', version, copiedFrom: null },
      },
    ],
  },
  ...extra,
});

export const vitals = (extra: Partial<KeptVitals> = {}): KeptVitals => ({
  kind: 'vitals',
  id: AID(910),
  at: Date.now(),
  patientName: NAME,
  visitId: VISIT_ID,
  problem: null,
  body: {
    commandId: AID(910),
    deviceTime: at('10:40'),
    patientId: AID(911),
    visitId: VISIT_ID,
    takenAt: at('10:40'),
    values: { pulse: '88' },
  },
  ...extra,
});

export const diagnosis = (extra: Partial<KeptDiagnosis> = {}): KeptDiagnosis => ({
  kind: 'diagnosis',
  id: AID(912),
  at: Date.now(),
  patientName: NAME,
  visitId: VISIT_ID,
  problem: null,
  named: ofText(FREE),
  body: {
    commandId: AID(912),
    deviceTime: at('10:41'),
    kind: 'free_text',
    text: FREE,
    laterality: null,
    certainty: 'confirmed',
  },
  ...extra,
});

const open: ClinicalDevice[] = [];
export async function closeDevices(): Promise<void> {
  await Promise.all(open.splice(0).map((device) => device.close()));
}

export interface DeviceBench {
  api: FakeApi;
  client: ReturnType<typeof createShellClient>['api'];
  online: { on: boolean };
}

/** A server that takes everything, with `who` signed in. */
export function benchOf(who: QueueOwner): DeviceBench {
  const api = fakeApi(sessionOf(who));
  api.answers[NOTE_API] = (body) => json(200, savedNote(body));
  api.answers[VITALS_API] = () => json(200, savedVitals());
  api.answers[ADD_API] = () => json(200, {} satisfies Partial<Schemas['Diagnosis']>);
  const { api: client } = createShellClient({
    baseUrl: 'http://shell.test/api',
    fetch: api.fetch,
  });
  return { api, client, online: { on: true } };
}

export function deviceOf(
  who: QueueOwner,
  bench: DeviceBench,
  kept: Promise<DeviceStore | null> = store(who),
): ClinicalDevice {
  const device = new ClinicalDevice({
    api: bench.client,
    owner: who,
    store: kept,
    online: () => bench.online.on,
    random: () => 0,
  });
  open.push(device);
  return device;
}

export const saverOf = (bench: DeviceBench): NoteSaver =>
  new NoteSaver({
    sections: WRITTEN,
    updatedAt: at('10:46'),
    send: noteSender(bench.client, VISIT_ID),
  });

export const textOf = (saver: NoteSaver, linkId = 'plan') =>
  saver.view().sections.find((s) => s.linkId === linkId)?.text;
