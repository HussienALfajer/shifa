// Slice A-08-08, apart from React (spec A-08 «Offline»; ADR-0057): a prescription's draft in A-07-16's
// sealed store: kept as it is typed, given back over the version it was typed on, sent by itself
// when no page has it open, stopped for its doctor when it changed elsewhere, and gone when its
// member clears the device. And the allergy check the device does alone.
import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type DeviceStore,
  draftsName,
  type KeptPrescription,
} from '../src/clinical/device/store.ts';
import type { QueueOwner } from '../src/clinical/files/queue-store.ts';
import { draftSender } from '../src/clinical/prescription/data.ts';
import { deviceCheck } from '../src/clinical/prescription/device-check.ts';
import { DraftSaver } from '../src/clinical/prescription/draft-saver.ts';
import {
  type DraftContent,
  draftOfServer,
  drugLine,
  freeLine,
  keyOf,
  type Prescription,
  type SaveRequest,
} from '../src/clinical/prescription/model.ts';
import { AID } from './a04-support.ts';
import {
  benchOf,
  closeDevices,
  type DeviceBench,
  deviceOf,
  NAME,
  someone,
  store,
} from './a07-device-support.ts';
import { VISIT_ID, visit } from './a07-visit-support.ts';
import {
  AMOXICILLIN,
  IBUPROFEN,
  LIST,
  line,
  PARACETAMOL,
  prescription,
  RX_API,
  RX_ID,
} from './a08-prescription-support.ts';
import { errorAnswer, json } from './support.ts';

afterEach(closeDevices);

const lost = () => Promise.reject(new TypeError('Failed to fetch'));

/** The server's draft: what is saved over its version is taken. */
function rxOf(bench: DeviceBench) {
  const held = { rx: prescription() };
  bench.api.answers[RX_API] = (body) => {
    const sent = body as SaveRequest;
    if (sent.expectVersion !== held.rx.version)
      return errorAnswer(409, 'stale', { prescription: held.rx });
    held.rx = prescription(
      sent.lines.map((l, i) => ({
        ...line(
          i + 1,
          LIST.find((d) => d.id === l.drug?.id) ?? null,
          l.freeText ? { freeText: l.freeText } : {},
        ),
        id: l.id,
      })),
      { version: held.rx.version + 1, advice: sent.advice },
    );
    return json(200, held.rx);
  };
  return held;
}

const saverOf = (bench: DeviceBench, shown: Prescription = prescription()) =>
  new DraftSaver({ prescription: shown, send: draftSender(bench.client, RX_ID) });

const HERE = { id: RX_ID, visitId: VISIT_ID, patientName: NAME };
const plus =
  (l = drugLine(IBUPROFEN)) =>
  (c: DraftContent) => ({ ...c, lines: [...c.lines, l] });

function row(change: (c: DraftContent) => DraftContent, version = 2): KeptPrescription {
  const before = draftOfServer(prescription());
  return {
    kind: 'prescription',
    ...HERE,
    at: Date.now(),
    problem: null,
    draft: {
      content: change(before),
      version,
      savedKey: keyOf(before),
      command: null,
      templateId: null,
    },
  };
}

async function sentBy(who: QueueOwner, kept: DeviceStore, bench: DeviceBench) {
  const device = deviceOf(who, bench, Promise.resolve(kept));
  await vi.waitFor(() => {
    expect(bench.api.bodies[RX_API]?.length ?? 0).toBeGreaterThan(0);
    const [left] = device.view().writes;
    expect(left?.problem).not.toBeNull();
    expect(device.view().ready).toBe(true);
  });
  return device;
}

describe('a prescription’s draft on the device', () => {
  it('is kept sealed while it is typed, and given back after the page was lost', async () => {
    const who = someone();
    const bench = benchOf(who);
    bench.online.on = false;
    bench.api.answers[RX_API] = lost;
    const device = deviceOf(who, bench);
    const saver = saverOf(bench);
    saver.open();
    const page = device.openPrescription(HERE, saver);
    await vi.waitFor(() => {
      expect(page.keeps()).toBe(true);
    });
    saver.change(plus());
    expect(await page.persist()).toBe(true);
    expect(device.writes()).toMatchObject([{ kind: 'prescription', id: RX_ID }]);

    const raw = await openDB(draftsName(who));
    const rows = (await raw.getAll('writes')) as object[];
    raw.close();
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain('Ibuprofen');
    expect(JSON.stringify(rows)).not.toContain(NAME);

    // Lost without a word: another opening finds the lines.
    await device.close();
    const again = saverOf(bench);
    const next = deviceOf(who, bench).openPrescription(HERE, again);
    await vi.waitFor(() => {
      expect(next.keeps()).toBe(true);
    });
    expect(again.view().lines.map((l) => l.drug?.id)).toEqual([PARACETAMOL.id, IBUPROFEN.id]);
    expect(again.unsaved).toBe(true);
  });

  it('goes by itself when no page has it open, and leaves the device', async () => {
    const who = someone();
    const kept = await store(who);
    await kept.writes.put(row(plus()));
    const bench = benchOf(who);
    const held = rxOf(bench);
    const device = await sentBy(who, kept, bench);
    expect(held.rx.lines.map((l) => l.drug?.id)).toEqual([PARACETAMOL.id, IBUPROFEN.id]);
    expect(await kept.writes.all()).toEqual([]);
    expect(device.waiting()).toBe(false);
  });

  it('is left to the page that has it open', async () => {
    const who = someone();
    const bench = benchOf(who);
    const kept = await store(who);
    bench.api.answers[RX_API] = lost;
    const device = deviceOf(who, bench, Promise.resolve(kept));
    const saver = saverOf(bench);
    const page = device.openPrescription(HERE, saver);
    await vi.waitFor(() => {
      expect(page.keeps()).toBe(true);
    });
    // The page is not sending: only the device could.
    saver.open()();
    saver.change(plus());
    await page.persist();
    device.wake();
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(bench.api.bodies[RX_API]).toBeUndefined();
  });

  it('stops when it changed elsewhere, and both versions meet on its page', async () => {
    const who = someone();
    const kept = await store(who);
    await kept.writes.put(row(plus()));
    const bench = benchOf(who);
    const held = rxOf(bench);
    held.rx = prescription([line(1, AMOXICILLIN)], { version: 5 });
    const device = await sentBy(who, kept, bench);
    expect(device.view().writes).toMatchObject([{ problem: 'draft_changed' }]);
    expect(held.rx.version).toBe(5);

    const saver = saverOf(bench, held.rx);
    saver.open();
    device.openPrescription(HERE, saver);
    await vi.waitFor(() => {
      expect(saver.view().state.kind).toBe('stale');
    });
    expect(saver.view().lines).toHaveLength(2);
    expect(saver.view().theirs?.content.lines).toHaveLength(1);
  });

  it('that had landed, its answer lost, is not written twice', async () => {
    const who = someone();
    const bench = benchOf(who);
    const held = rxOf(bench);
    const answer = bench.api.answers[RX_API];
    const commands: string[] = [];
    // It lands; the answer does not.
    bench.api.answers[RX_API] = async (body, request) => {
      commands.push((body as SaveRequest).commandId);
      await answer?.(body, request);
      return lost();
    };
    const saver = saverOf(bench);
    saver.open();
    saver.change(plus());
    await saver.flush();
    const draft = saver.kept();
    if (draft === null) throw new Error('nothing kept');
    expect(draft.command).not.toBeNull();

    // The same command is answered with the draft as it is.
    bench.api.answers[RX_API] = (body) => {
      commands.push((body as SaveRequest).commandId);
      return json(200, held.rx);
    };
    const kept = await store(who);
    await kept.writes.put({ ...row((c) => c), draft });
    await sentBy(who, kept, bench);
    expect(commands[1]).toBe(commands[0]);
    expect(await kept.writes.all()).toEqual([]);
  });

  it('a free line without its instruction waits for its doctor, after the rest is saved', async () => {
    const who = someone();
    const kept = await store(who);
    await kept.writes.put(row((c) => plus(freeLine('شراب محلي'))(plus()(c))));
    const bench = benchOf(who);
    const held = rxOf(bench);
    const device = await sentBy(who, kept, bench);
    expect(held.rx.lines).toHaveLength(2);
    expect(device.view().writes).toMatchObject([{ problem: 'draft_incomplete' }]);
    // Its page has it back, after the lines that are saved.
    const saver = saverOf(bench, held.rx);
    const page = device.openPrescription(HERE, saver);
    await vi.waitFor(() => {
      expect(page.keeps()).toBe(true);
    });
    expect(saver.view().lines.map((l) => l.free?.name)).toEqual([
      undefined,
      undefined,
      'شراب محلي',
    ]);
    expect(saver.view().state.kind).toBe('incomplete');
  });

  it.each([
    [409, 'document_issued'],
    [404, 'not_found'],
  ] as const)('one issued or deleted meanwhile stops (%i)', async (status, code) => {
    const who = someone();
    const kept = await store(who);
    await kept.writes.put(row(plus()));
    const bench = benchOf(who);
    bench.api.answers[RX_API] = () => errorAnswer(status, code);
    const device = await sentBy(who, kept, bench);
    expect(device.view().writes).toMatchObject([{ problem: 'draft_closed' }]);
    // Its words are still there to be copied.
    expect(await kept.writes.all()).toHaveLength(1);
  });

  it('nothing of it is left once its member has the device cleared', async () => {
    const who = someone();
    const bench = benchOf(who);
    bench.api.answers[RX_API] = lost;
    const kept = await store(who);
    const device = deviceOf(who, bench, Promise.resolve(kept));
    const saver = saverOf(bench);
    const page = device.openPrescription(HERE, saver);
    await vi.waitFor(() => {
      expect(page.keeps()).toBe(true);
    });
    saver.change(plus());
    await page.persist();
    expect(device.waiting()).toBe(true);
    // One more write is on its way when the device is cleared.
    saver.change(plus(drugLine(AMOXICILLIN)));
    void page.persist();
    await device.clear();
    expect(await kept.writes.all()).toEqual([]);
    saver.change(plus(drugLine(AMOXICILLIN)));
    await page.persist();
    expect(device.waiting()).toBe(false);
    expect(await kept.writes.all()).toEqual([]);
  });
});

describe('typed before the device answered', () => {
  it('the lines of both stay', () => {
    const saver = saverOf(benchOf(someone()));
    saver.change(plus(drugLine(AMOXICILLIN)));
    saver.restore(row(plus()).draft);
    expect(saver.view().lines.map((l) => l.drug?.id)).toEqual([
      PARACETAMOL.id,
      AMOXICILLIN.id,
      IBUPROFEN.id,
    ]);
  });

  const noted =
    (note: string) =>
    (c: DraftContent): DraftContent => ({
      ...c,
      lines: c.lines.map((l, i) => (i === 0 ? { ...l, note } : l)),
    });
  const notes = (saver: DraftSaver) => saver.view().lines.map((l) => l.note);

  it('a line changed on the device is not lost to the old one', () => {
    const saver = saverOf(benchOf(someone()));
    const old = saver.view().lines[0]?.note ?? '';
    saver.change(plus());
    saver.restore(row(noted('حبتان لا حبة')).draft);
    expect(old).not.toBe('حبتان لا حبة');
    expect(notes(saver)).toEqual(['حبتان لا حبة', '']);
  });

  it('a line taken away on the device stays away', () => {
    const saver = saverOf(benchOf(someone()));
    saver.change(plus());
    saver.restore(row((c) => ({ ...c, lines: [], advice: 'راحة' })).draft);
    expect(saver.view().lines.map((l) => l.drug?.id)).toEqual([IBUPROFEN.id]);
    expect(saver.view().advice).toBe('راحة');
  });

  it('a line changed in both stays twice, marked for the doctor', () => {
    const saver = saverOf(benchOf(someone()));
    saver.change(noted('من هنا'));
    saver.restore(row(noted('من الجهاز')).draft);
    expect(notes(saver)).toEqual(['من هنا', 'من الجهاز']);
    expect(saver.view().lines.map((l) => l.mark?.kind)).toEqual(['merged', 'merged']);
    expect(new Set(saver.view().lines.map((l) => l.id)).size).toBe(2);
  });

  it('over a draft changed elsewhere, the doctor is asked which version stays', async () => {
    const bench = benchOf(someone());
    const held = rxOf(bench);
    held.rx = prescription([line(1, AMOXICILLIN)], { version: 5 });
    const saver = saverOf(bench, held.rx);
    saver.open();
    saver.change(plus());
    saver.restore(row(noted('من الجهاز')).draft);
    await saver.flush();
    expect(saver.view().state.kind).toBe('stale');
    expect(held.rx.version).toBe(5);
    expect(saver.view().theirs?.content.lines).toHaveLength(1);
  });
});

describe('the allergy check of the device', () => {
  const summary = prescription().safety;
  const allergic = (label: string) => [
    {
      kind: 'allergy' as const,
      severity: 'critical' as const,
      label,
      detail: 'طفح',
      source: 'clinic' as const,
      historyItemId: AID(720),
    },
  ];

  it('finds the drug of the group, over the alerts of the page', () => {
    const check = deviceCheck(allergic('بنسلين'), summary);
    expect(check(drugLine(AMOXICILLIN))).toMatchObject({
      state: 'match',
      acknowledgement: null,
      allergies: [{ agent: 'بنسلين', reaction: 'طفح', severity: 'severe' }],
    });
    expect(check(drugLine(PARACETAMOL)).state).toBe('clear');
  });

  it('says what it could not compare, as the server does', () => {
    const check = deviceCheck(allergic('بنسلين'), summary);
    expect(check(freeLine('شراب محلي'))).toMatchObject({ state: 'unchecked', cause: 'free_text' });
    // One known name does not hide the word beside it (audit PAT-01).
    const partly = deviceCheck(allergic('بنسلين وزعتر بري'), summary);
    expect(partly(drugLine(PARACETAMOL)).cause).toBe('unknown_agent');
    const hidden = deviceCheck(allergic('بنسلين'), { ...summary, namesOnly: true });
    expect(hidden(drugLine(PARACETAMOL)).cause).toBe('list_hidden');
    const unrecorded = deviceCheck([], { ...summary, allergyState: 'not_recorded' });
    expect(unrecorded(drugLine(PARACETAMOL)).cause).toBe('allergy_not_recorded');
  });

  it('reads the visit’s own alerts', () => {
    expect(deviceCheck(visit().alerts, summary)(drugLine(AMOXICILLIN)).state).toBe('match');
  });
});
