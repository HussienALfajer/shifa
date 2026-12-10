// Slice A-05-16 (backlog N5 of A-05-13; spec A-05 criterion 27; OD-180): an upload refused 403
// `device_mismatch` (the device revoked, or another member's) asks for the device again; meanwhile
// the store stays readable and the outbox is kept; once a device is bound again the outbox is
// sent with the new device, without another press.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteStore, enqueue, openStore, outboxCount } from '../src/offline/store.ts';
import { AID } from './a04-support.ts';
import { buttonNamed, cardOf, closeBoard, dialog, openBoard } from './a05-board-bench.tsx';
import { NOW, Q_SAMER, SAMER } from './a05-board-support.ts';
import { atFixtureTime, offlineApi, until } from './a05o-bench.tsx';
import { applied, commandOf, KEY } from './a05o-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const COMMANDS = '/api/offline/commands';
const AGAIN = AID(201);

beforeEach(() => {
  atFixtureTime();
});

afterEach(async () => {
  await closeBoard();
  await deleteStore(KEY);
  vi.useRealTimers();
  localStorage.clear();
});

const pending = async () => {
  const db = await openStore(KEY);
  const n = await outboxCount(db);
  db.close();
  return n;
};

describe('the device refused at the upload', () => {
  it('keeps the outbox and sends it once a device is bound again', async () => {
    const db = await openStore(KEY);
    await enqueue(db, commandOf('recall', { queueId: Q_SAMER }), { number: null });
    db.close();
    const bench = offlineApi();
    let mismatched = false;
    const sent: { deviceId: string }[] = [];
    bench.api.answers[COMMANDS] = (body) => {
      const upload = body as { deviceId: string; commands: { commandId: string }[] };
      if (!mismatched) {
        mismatched = true;
        return errorAnswer(403, 'device_mismatch');
      }
      sent.push(upload);
      return json(200, {
        serverTime: NOW,
        results: upload.commands.map((c) => applied(c.commandId)),
      });
    };
    bench.api.answers['/api/devices'] = (body) => {
      const asked = body as { deviceId?: string; label: string };
      return json(201, { deviceId: asked.deviceId ?? AGAIN, label: asked.label });
    };
    await openBoard(bench);
    await until(() => mismatched && document.querySelector('[role="dialog"]') !== null, 'asked');
    expect(dialog().textContent).toContain('سُجّل هذا الجهاز لعضو آخر');
    expect(await pending()).toBe(1);
    // The day stays readable on the device meanwhile.
    expect(cardOf(SAMER.name).textContent).toContain(SAMER.name);
    await click(buttonNamed(dialog(), 'تسجيل الجهاز'));
    await until(() => sent.length === 1, 'the outbox sent again');
    expect(sent[0]?.deviceId).toBe(AGAIN);
    await flush(200);
    expect(await pending()).toBe(0);
  });
});
