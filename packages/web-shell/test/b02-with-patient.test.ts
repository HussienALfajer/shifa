// Spec B-02c criterion 7 (slice B-02-09): the device is with a patient, and what another tab of the same
// session holds is neither lost nor said to be refused: every sender takes the 423 as «not now», and
// all of it arrives once the member is back.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { notTheirs } from '../src/clinical/files/queue-owner.ts';
import { draftSender } from '../src/clinical/prescription/data.ts';
import { reportSender } from '../src/clinical/reports/data.ts';
import { teethSender } from '../src/clinical/teeth/send-teeth.ts';
import { TeethSaver } from '../src/clinical/teeth/teeth-saver.ts';
import { noteSender } from '../src/clinical/visit/send-note.ts';
import { must } from './a03-support.ts';
import {
  benchOf,
  closeDevices,
  type DeviceBench,
  deviceOf,
  diagnosis,
  draft,
  NAME,
  sessionOf,
  someone,
  store,
  vitals,
} from './a07-device-support.ts';
import { NOTE_API, VISIT_ID } from './a07-visit-support.ts';
import { VITALS_API } from './a07-vitals-support.ts';
import { DENTIST, nextId, recorded, TEETH_API, withTeeth } from './b01-teeth-support.ts';
import { errorAnswer, json } from './support.ts';

afterEach(closeDevices);

const LOCK = () => errorAnswer(423, 'with_patient');
const SESSION_API = '/api/auth/session';
/** The device goes to the patient: 423 everywhere, and the session says so; it comes back by the answer. */
function handedOver({ api }: DeviceBench, who: Parameters<typeof sessionOf>[0]): () => void {
  const before = { ...api.answers };
  for (const path of Object.keys(api.answers)) api.answers[path] = LOCK;
  const { tenantId, ...rest } = sessionOf(who);
  expect(tenantId).not.toBeNull();
  api.answers[SESSION_API] = () => json(200, { ...rest, tenantId: null, withPatient: true });
  return () => {
    Reflect.deleteProperty(api.answers, SESSION_API);
    Object.assign(api.answers, before);
  };
}

describe('while the device is with a patient', () => {
  it('no sender takes the 423 for an answer about what it sent', async () => {
    const who = someone();
    const bench = benchOf(who);
    withTeeth(bench.api, recorded());
    const rx = `/api/clinical/prescriptions/${VISIT_ID}`;
    const report = `/api/clinical/reports/${VISIT_ID}`;
    for (const path of [rx, report]) bench.api.answers[path] = LOCK;
    const back = handedOver(bench, who);
    const { client } = bench;
    const none = { kind: 'none' };
    const command = { commandId: nextId(), deviceTime: new Date().toISOString() };
    expect(await noteSender(client, VISIT_ID)({ ...command, sections: [] })).toEqual(none);
    expect(await teethSender(client, VISIT_ID)({ commands: [] })).toEqual(none);
    const lines = { ...command, lines: [], advice: null, expectVersion: 1 };
    expect(await draftSender(client, VISIT_ID)(lines)).toEqual(none);
    expect(await reportSender(client, VISIT_ID)({} as never)).toEqual(none);
    // The session is theirs still: no file is given up, and none is said to be another member's.
    expect(await notTheirs(client, who)).toEqual({ kind: 'lost' });
    back();
    expect(await notTheirs(client, who)).toBeNull();
  });

  it('a note, a tooth, vital signs and a diagnosis wait on the device and arrive after it', async () => {
    const who = someone();
    const bench = benchOf(who);
    const server = recorded();
    withTeeth(bench.api, server);
    const back = handedOver(bench, who);

    const kept = await store(who);
    await kept.drafts.put(draft());
    await kept.writes.put(vitals());
    await kept.writes.put(diagnosis());
    kept.close();
    const device = deviceOf(who, bench);
    const saver = new TeethSaver({
      visitId: VISIT_ID,
      me: DENTIST,
      send: teethSender(bench.client, VISIT_ID),
    });
    saver.adopt(server.read());
    const page = device.openTeeth({ visitId: VISIT_ID, patientName: NAME }, saver);
    await vi.waitFor(() => {
      expect(page.keeps()).toBe(true);
    });
    saver.write({
      ...{ kind: 'note', recordId: nextId(), tooth: 26, text: 'يراقب بعد شهر', ends: [] },
    });
    await page.persist();
    await device.leave(page);
    for (let i = 0; i < 6; i += 1) {
      device.wake();
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    expect(device.writes().map((r) => [r.kind, r.problem])).toEqual(
      expect.arrayContaining([
        ['vitals', null],
        ['diagnosis', null],
        ['teeth', null],
      ]),
    );
    const sent = (path: string) => bench.api.calls.filter((c) => c.includes(path)).length;
    const asked = sent(NOTE_API.replace('/api', '')) + sent(VITALS_API.replace('/api', ''));

    back();
    device.wake();
    await vi.waitFor(() => {
      expect(device.waiting()).toBe(false);
    });
    expect(server.mouth.notes.at(-1)?.values.text).toBe('يراقب بعد شهر');
    expect(
      sent(NOTE_API.replace('/api', '')) + sent(VITALS_API.replace('/api', '')),
    ).toBeGreaterThan(asked);
    expect(must(bench.api.answers[TEETH_API], 'the mouth')).toBeDefined();
  });
});
