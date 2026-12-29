// Slice B-01-05: what is recorded on the teeth, on the device (spec B-01a criterion 19; ADR-0057):
// closed like the rest, given back to its visit, sent by itself in its order when no page has the
// visit open, and stopped, never lost, by a conflict, a refusal or a signed visit.
import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ClinicalDevice } from '../src/clinical/device/device.ts';
import { sendTeeth } from '../src/clinical/device/send-kept.ts';
import { draftsName, type KeptTeethRow, teethRow } from '../src/clinical/device/store.ts';
import type { Draft } from '../src/clinical/teeth/command.ts';
import { teethSender } from '../src/clinical/teeth/send-teeth.ts';
import { TeethSaver } from '../src/clinical/teeth/teeth-saver.ts';
import { must } from './a03-support.ts';
import {
  benchOf,
  closeDevices,
  deviceOf,
  NAME,
  sessionOf,
  someone,
  store,
} from './a07-device-support.ts';
import { VISIT_ID } from './a07-visit-support.ts';
import type { FakeMouth } from './b01-teeth-support.ts';
import { DENTIST, HELPER, nextId, recorded, TEETH_API, withTeeth } from './b01-teeth-support.ts';

afterEach(closeDevices);
const lost = () => Promise.reject(new TypeError('Failed to fetch'));

const note = (tooth: number, text: string): Draft => ({
  kind: 'note',
  recordId: nextId(),
  tooth,
  text,
  ends: [],
});
const caries = (tooth: number): Draft => ({
  kind: 'add',
  item: 'caries',
  said: { surfaces: ['O'] },
  parts: [{ recordId: nextId(), tooth, beside: false, area: null, role: null }],
  groupId: null,
  ends: [],
});
/** A member at a server that has this mouth. */
function clinic(server: FakeMouth) {
  const who = someone();
  const bench = benchOf(who);
  withTeeth(bench.api, server);
  // Without a connection nothing answers, the open page neither.
  const answer = must(bench.api.answers[TEETH_API], 'the answer');
  bench.api.answers[TEETH_API] = (...asked) => (bench.online.on ? answer(...asked) : lost());
  return { who, bench };
}
type Bench = ReturnType<typeof clinic>['bench'];
const saverOn = (bench: Bench, server?: FakeMouth) => {
  const saver = new TeethSaver({
    visitId: VISIT_ID,
    me: DENTIST,
    send: teethSender(bench.client, VISIT_ID),
  });
  if (server) saver.adopt(server.read());
  return saver;
};
const openOn = (device: ClinicalDevice, saver: TeethSaver) =>
  device.openTeeth({ visitId: VISIT_ID, patientName: NAME }, saver);
const rowsOf = (device: ClinicalDevice) =>
  device.writes().filter((w): w is KeptTeethRow => w.kind === 'teeth');

describe('what is recorded without a connection', () => {
  it('is on the disk, unreadable, and goes by itself in its order when it is back', async () => {
    const server = recorded();
    const { who, bench } = clinic(server);
    bench.online.on = false;
    const device = deviceOf(who, bench);
    const saver = saverOn(bench, server);
    const page = openOn(device, saver);
    await vi.waitFor(() => {
      expect(page.keeps()).toBe(true);
    });
    saver.write(caries(26));
    saver.write(note(26, 'يراقب بعد شهر'));
    expect(await page.persist()).toBe(true);
    expect(rowsOf(device)).toHaveLength(1);
    const raw = await openDB(draftsName(who));
    const [row] = (await raw.getAll('writes')) as { box: { data: ArrayBuffer } }[];
    raw.close();
    const latin = new TextDecoder('latin1');
    const disk = latin.decode(row?.box.data);
    for (const words of ['caries', NAME, 'يراقب'])
      expect(disk).not.toContain(latin.decode(new TextEncoder().encode(words)));

    await device.leave(page);
    expect(server.standing()).not.toContain('26 caries O');
    const sent = vi.fn();
    device.onSent(sent);
    bench.online.on = true;
    device.wake();
    await vi.waitFor(() => {
      expect(sent).toHaveBeenCalledOnce();
    });
    expect(server.standing()).toContain('26 caries O');
    expect(server.mouth.notes.at(-1)?.values.text).toBe('يراقب بعد شهر');
    expect(device.waiting()).toBe(false);
  });

  it('is given back to the visit that opens again, and left to it', async () => {
    const server = recorded();
    const { who, bench } = clinic(server);
    bench.api.answers[TEETH_API] = lost;
    const first = deviceOf(who, bench);
    const saver = saverOn(bench, server);
    const page = openOn(first, saver);
    await vi.waitFor(() => {
      expect(page.keeps()).toBe(true);
    });
    saver.write(caries(26));
    await page.persist();
    await first.close();

    withTeeth(bench.api, server);
    bench.online.on = false;
    const second = deviceOf(who, bench);
    const again = saverOn(bench, server);
    openOn(second, again);
    await vi.waitFor(() => {
      expect(server.standing()).toContain('26 caries O');
    });
    await vi.waitFor(() => {
      expect(second.waiting()).toBe(false);
    });
  });

  it('is beside the note of the same visit, each under its own name', async () => {
    const server = recorded();
    const { who, bench } = clinic(server);
    const kept = await store(who);
    await kept.drafts.put({
      id: VISIT_ID,
      at: Date.now(),
      patientName: NAME,
      problem: 'conflict',
      note: { command: null, sections: [] },
    });
    bench.online.on = false;
    const device = deviceOf(who, bench, Promise.resolve(kept));
    const saver = saverOn(bench, server);
    const page = openOn(device, saver);
    await vi.waitFor(() => {
      expect(page.keeps()).toBe(true);
    });
    saver.write(caries(26));
    await page.persist();
    expect(device.notes()).toHaveLength(1);
    expect(rowsOf(device)).toHaveLength(1);
    await device.clear();
    expect(device.waiting()).toBe(false);
  });
});

describe('what cannot go by itself', () => {
  async function leftWith(act: (server: FakeMouth) => unknown) {
    const server = recorded();
    const { who, bench } = clinic(server);
    bench.online.on = false;
    const device = deviceOf(who, bench);
    const saver = saverOn(bench, server);
    const page = openOn(device, saver);
    await vi.waitFor(() => {
      expect(page.keeps()).toBe(true);
    });
    saver.write(caries(47));
    saver.write(caries(26));
    await device.leave(page);
    act(server);
    bench.online.on = true;
    device.wake();
    await vi.waitFor(() => {
      expect(rowsOf(device)[0]?.problem).not.toBeNull();
    });
    return { server, bench, device, row: must(rowsOf(device)[0], 'the row') };
  }

  it('a long row stops where another member signed in, before its next part', async () => {
    const server = recorded();
    const { who, bench } = clinic(server);
    const saver = new TeethSaver({
      visitId: VISIT_ID,
      me: DENTIST,
      send: () => Promise.resolve({ kind: 'none' }),
    });
    saver.adopt(server.read());
    for (let i = 0; i < 60; i += 1) saver.write(note(26, `ملاحظة ${String(i)}`));
    const answer = must(bench.api.answers[TEETH_API], 'the answer');
    bench.api.answers[TEETH_API] = (...asked) => {
      bench.api.session = sessionOf(someone());
      return answer(...asked);
    };
    const row: KeptTeethRow = {
      kind: 'teeth',
      id: teethRow(VISIT_ID),
      at: Date.now(),
      patientName: NAME,
      visitId: VISIT_ID,
      problem: null,
      teeth: must(saver.kept(), 'what waits'),
    };
    expect(await sendTeeth(bench.client, who, row)).toEqual({ kind: 'later' });
    expect(bench.api.calls.filter((c) => c === `POST ${TEETH_API}`)).toHaveLength(1);
  });

  it('a tooth written on by another waits to be compared; the rest is sent', async () => {
    const { server, bench, row } = await leftWith((s) =>
      s.add('fracture', 47, {}, { visitId: VISIT_ID, by: HELPER }),
    );
    expect(row.problem).toBe('conflict');
    expect(server.standing()).toContain('26 caries O');
    expect(server.standing()).not.toContain('47 caries O');
    // The visit opened again shows the two.
    const saver = saverOn(bench, server);
    saver.restore(row.teeth);
    await saver.flush();
    expect(saver.view().clashes[0]?.teeth).toEqual([47]);
  });

  it('a visit signed meanwhile stops it, whole', async () => {
    const { row } = await leftWith((s) => {
      s.isDraft = false;
    });
    expect(row.problem).toBe('visit_signed');
    expect(row.teeth.queue).toHaveLength(2);
  });
});
