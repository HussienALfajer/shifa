// The upload client (slice A-07-14; spec A-07 criteria 22, 23, 52): what a file is, a picture's size,
// a PDF's pages; chunks, a cut and the offset it goes on from; the queue on the device: kept
// encrypted, sent in order, stopped by a refusal, taken up again by the same member alone.
import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_BYTES,
  type Mime,
  megabytes,
  sentName,
  sha256Of,
  sniff,
} from '../src/clinical/files/formats.ts';
import { pdfPages } from '../src/clinical/files/pdf-pages.ts';
import { type Draw, fitted, preparePicture, saysMore } from '../src/clinical/files/picture.ts';
import { clearUploads, queueName, uploadsWaiting } from '../src/clinical/files/queue-store.ts';
import { progressOf } from '../src/clinical/files/queue-view.ts';
import { sendFile } from '../src/clinical/files/send-file.ts';
import { apiOf, bytesOf, CHUNK, fileServer, meta, PATIENT, pdfOf } from './a07-files-support.ts';
import { bytes, closeQueues, cut, owner, queueOf } from './a07-queue-support.ts';
import { errorAnswer } from './support.ts';

describe('what a chosen file is', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'heic'] as const)(
    'is told by its first bytes: %s',
    (mime) => {
      expect(sniff(bytesOf(mime, 64))).toBe(mime);
    },
  );

  it('is nothing the platform takes otherwise, however it is named', () => {
    expect(sniff(bytesOf('text', 64))).toBeNull();
    expect(sniff(new Uint8Array())).toBeNull();
  });

  it('reads its size in megabytes and names a converted picture .jpg', () => {
    expect(megabytes(1_258_291)).toBe('1.2');
    expect(megabytes(300)).toBe('0.1');
    expect(sentName('IMG_4410.HEIC', 'image/jpeg', true)).toBe('IMG_4410.jpg');
    expect(sentName('IMG_1.jpeg', 'image/jpeg', true)).toBe('IMG_1.jpeg');
    expect(sentName('scan.png', 'image/png', false)).toBe('scan.png');
  });
});

describe('a picture before it is sent', () => {
  const draw = (width: number, height: number): Draw & { jpeg: ReturnType<typeof vi.fn> } => ({
    open: () => Promise.resolve({ width, height, close: () => undefined }),
    jpeg: vi.fn(() => Promise.resolve(new Blob(['small']))),
  });

  it('is cut to a long side of 2560, its sides swapped by a quarter turn', () => {
    expect(fitted({ width: 4032, height: 3024 }, 0)).toEqual({ width: 2560, height: 1920 });
    expect(fitted({ width: 4032, height: 3024 }, 1)).toEqual({ width: 1920, height: 2560 });
    expect(fitted({ width: 800, height: 600 }, 0)).toEqual({ width: 800, height: 600 });
  });

  it('goes as it is when small and upright; a large one, a turned one or a HEIC is drawn again', async () => {
    const small = new Blob([bytesOf('image/png', 1000)]);
    const kept = await preparePicture(small, 'image/png', 0, draw(800, 600));
    expect(kept).toMatchObject({ mime: 'image/png', changed: false });
    const big = await preparePicture(small, 'image/png', 0, draw(4032, 3024));
    expect(big).toMatchObject({ mime: 'image/jpeg', changed: true, size: { width: 2560 } });
    const turning = draw(800, 600);
    const turned = await preparePicture(small, 'image/png', 5, turning);
    expect(turned).toMatchObject({ changed: true, size: { width: 600, height: 800 } });
    expect(turning.jpeg.mock.calls[0]?.[2]).toBe(1);
    expect((await preparePicture(small, null, 0, draw(8, 8))).mime).toBe('image/jpeg');
  });
});

describe('what a picture says of its place and device', () => {
  const words = (text: string) => Array.from(text, (letter) => letter.charCodeAt(0));

  it('is found in each kind, and a plain one is left alone', () => {
    const exif = [0xff, 0xe1, 0, 8, ...words('Exif'), 0, 0];
    const frame = [0xff, 0xe0, 0, 4, 1, 1];
    const jpeg = (...parts: number[][]) => new Uint8Array([0xff, 0xd8, ...parts.flat()]);
    expect(saysMore(jpeg(frame, exif, [0xff, 0xda, 0, 2]))).toBe(true);
    expect(saysMore(jpeg(frame, [0xff, 0xda, 0, 2], exif))).toBe(false);

    const png = (name: string) =>
      new Uint8Array([...bytesOf('image/png', 8), 0, 0, 0, 1, ...words(name), 7, 0, 0, 0, 0]);
    expect(saysMore(png('eXIf'))).toBe(true);
    expect(saysMore(png('gAMA'))).toBe(false);

    const webp = (name: string) =>
      new Uint8Array([...words('RIFF0000WEBP'), ...words(name), 1, 0, 0, 0, 7, 0]);
    expect(saysMore(webp('EXIF'))).toBe(true);
    expect(saysMore(webp('VP8 '))).toBe(false);
  });

  it('is dropped by drawing it again, small and upright as it is', async () => {
    const taken = new Blob([
      new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, 8, ...words('Exif'), 0, 0, 0xff, 0xda]),
    ]);
    const draw: Draw = {
      open: () => Promise.resolve({ width: 800, height: 600, close: () => undefined }),
      jpeg: () => Promise.resolve(new Blob(['plain'])),
    };
    const sent = await preparePicture(taken, 'image/jpeg', 0, draw);
    expect(await sent.blob.text()).toBe('plain');
    expect(sent.size).toEqual({ width: 800, height: 600 });
  });
});

describe('the pages of a PDF', () => {
  it('are shown when the file says them plainly', async () => {
    const bytes = new Uint8Array(await pdfOf('a.pdf', 3).arrayBuffer());
    expect(pdfPages(bytes)).toBe(3);
  });

  it('are not guessed', () => {
    expect(pdfPages(bytesOf('application/pdf', 5000))).toBeNull();
    const two =
      '1 0 obj << /Type /Pages /Count 2 >> endobj 5 0 obj << /Type /Pages /Count 4 >> endobj';
    expect(pdfPages(new TextEncoder().encode(two))).toBeNull();
    const nested =
      '1 0 obj << /Type /Pages /Count 7 >> endobj 5 0 obj << /Type /Pages /Parent 1 0 R /Count 4 >> endobj';
    expect(pdfPages(new TextEncoder().encode(nested))).toBe(7);
  });
});

async function toSend(size: number, mime: Mime = 'application/pdf') {
  const bytes = bytesOf(mime, size);
  return {
    blob: new Blob([bytes]),
    bytes,
    mime,
    sha256: await sha256Of(bytes),
    fileName: 'cbc-result.pdf',
    patientId: PATIENT.id,
  };
}

function hooks() {
  const seen = { ids: [] as (string | null)[], offsets: [] as number[], resumed: [] as number[] };
  return {
    seen,
    onUpload: (id: string | null) => {
      seen.ids.push(id);
    },
    onOffset: (offset: number, resumed: boolean) => {
      (resumed ? seen.resumed : seen.offsets).push(offset);
    },
  };
}

const live = () => new AbortController().signal;

describe('one file on its way', () => {
  it('goes in chunks, whole and in order, then is committed', async () => {
    const server = fileServer();
    const file = await toSend(2.5 * CHUNK);
    const h = hooks();
    const outcome = await sendFile(apiOf(server), file, null, h, live());
    expect(outcome).toMatchObject({ kind: 'sent', file: { size: file.bytes.length } });
    expect(h.seen.offsets).toEqual([CHUNK, 2 * CHUNK, 2.5 * CHUNK]);
    const [kept] = server.uploads.values();
    expect(kept?.bytes).toEqual(file.bytes);
    expect(kept?.body).toEqual({
      purpose: 'attachment',
      patientId: PATIENT.id,
      declaredMime: 'application/pdf',
      size: file.bytes.length,
      sha256: file.sha256,
      fileName: 'cbc-result.pdf',
    });
  });

  it('is cut, and goes on from the last chunk the server confirmed', async () => {
    const server = fileServer();
    const file = await toSend(3 * CHUNK);
    const h = hooks();
    let chunks = 0;
    server.before = (call) => {
      if (call.includes('/chunks/')) chunks += 1;
      return chunks === 3 ? cut() : undefined;
    };
    expect(await sendFile(apiOf(server), file, null, h, live())).toEqual({ kind: 'lost' });
    const id = h.seen.ids[0] ?? null;
    server.before = () => undefined;
    const from = server.calls.length;
    const again = hooks();
    const outcome = await sendFile(apiOf(server), file, id, again, live());
    expect(outcome.kind).toBe('sent');
    expect(again.seen.resumed).toEqual([2 * CHUNK]);
    expect(server.calls.slice(from).filter((c) => c.includes('/chunks/'))).toHaveLength(1);
    expect(server.uploads.get(id ?? '')?.bytes).toEqual(file.bytes);
  });

  it('takes the server’s offset when a chunk landed and its answer did not', async () => {
    const server = fileServer();
    const file = await toSend(2 * CHUNK);
    server.before = async (call) => {
      if (call.endsWith('/chunks/0')) {
        const [kept] = server.uploads.values();
        if (kept?.offset === 0) {
          kept.bytes.set(file.bytes.subarray(0, CHUNK));
          kept.offset = CHUNK;
        }
      }
      return Promise.resolve(undefined);
    };
    expect((await sendFile(apiOf(server), file, null, hooks(), live())).kind).toBe('sent');
    const [kept] = server.uploads.values();
    expect(kept?.bytes).toEqual(file.bytes);
  });

  it('starts again when the server no longer has it, or found it damaged', async () => {
    const server = fileServer();
    const file = await toSend(CHUNK);
    const h = hooks();
    expect((await sendFile(apiOf(server), file, 'gone', h, live())).kind).toBe('sent');
    expect(h.seen.ids[0]).toBeNull();

    let damaged = 0;
    server.before = (call) => {
      if (!call.endsWith('/commit') || damaged > 0) return undefined;
      damaged += 1;
      return errorAnswer(400, 'checksum_mismatch');
    };
    expect((await sendFile(apiOf(server), file, null, hooks(), live())).kind).toBe('sent');
  });

  it('says why it is refused, when to come back, and that the session is over', async () => {
    const server = fileServer();
    const file = await toSend(CHUNK);
    const answers: [Response, unknown][] = [
      [
        errorAnswer(429, 'attachments_daily_limit', { dailyLimit: 50 }),
        { kind: 'refused', code: 'attachments_daily_limit', limit: 50 },
      ],
      [
        errorAnswer(400, 'unsupported_type'),
        { kind: 'refused', code: 'unsupported_type', limit: null },
      ],
      // Away for a while is no answer, as a cut line is; a failure of its own is counted.
      [errorAnswer(503, 'service_unavailable'), { kind: 'lost' }],
      [errorAnswer(500, 'internal'), { kind: 'later', afterMs: null }],
      [new Response('<html>', { status: 403 }), { kind: 'later', afterMs: null }],
      [errorAnswer(401, 'unauthorized'), { kind: 'signedOut' }],
      // In a patient's hands (B-02-09): not a try of the file.
      [errorAnswer(423, 'with_patient'), { kind: 'lost' }],
    ];
    for (const [answer, outcome] of answers) {
      server.before = () => answer;
      expect(await sendFile(apiOf(server), file, null, hooks(), live())).toEqual(outcome);
    }
    const limited = errorAnswer(429, 'upload_rate_limited');
    limited.headers.set('retry-after', '30');
    server.before = () => limited;
    expect(await sendFile(apiOf(server), file, null, hooks(), live())).toEqual({
      kind: 'later',
      afterMs: 30_000,
    });
  });
});

describe('the queue on the device', () => {
  afterEach(closeQueues);

  it('sends the files in order, attaches each and forgets them', async () => {
    const server = fileServer();
    const who = owner();
    const queue = await queueOf(server, who);
    const finished = vi.fn();
    const attached = vi.fn();
    queue.onFinished(finished);
    queue.onAttached(attached);
    const first = meta({ visit: { kind: 'now' } });
    const second = meta({ fileName: 'b.pdf', visit: { kind: 'visit', id: 'v1' } });
    await queue.add([
      { meta: first, bytes: bytes() },
      { meta: second, bytes: bytes() },
    ]);
    await vi.waitFor(() => {
      expect(finished).toHaveBeenCalledOnce();
    });
    expect(finished.mock.calls[0]?.[0]).toMatchObject({
      patientName: PATIENT.displayName,
      count: 2,
    });
    expect(attached).toHaveBeenCalledTimes(2);
    expect(server.attached.map((a) => a.body.commandId)).toEqual([
      first.commandId,
      second.commandId,
    ]);
    expect(server.attached[0]?.body).not.toHaveProperty('visitId');
    expect(server.attached[1]?.body.visitId).toBe('v1');
    expect(queue.view().files).toEqual([]);
    expect(await uploadsWaiting(who)).toBe(0);
  });

  it('keeps what waits offline, encrypted, and sends it when the connection is back', async () => {
    const server = fileServer();
    const who = owner();
    const online = { on: false };
    const queue = await queueOf(server, who, online);
    await queue.add([{ meta: meta(), bytes: bytes() }]);
    expect(server.calls).toEqual([]);
    expect(queue.view()).toMatchObject({ durable: true, files: [{ state: 'waiting' }] });
    expect(await uploadsWaiting(who)).toBe(1);

    const raw = await openDB(queueName(who));
    const kept = (await raw.getAll('files')) as { box: { data: ArrayBuffer } }[];
    const [file] = (await raw.getAll('bytes')) as { data: ArrayBuffer }[];
    // No key beside them (A-07-16).
    expect([...raw.objectStoreNames]).toEqual(['bytes', 'files']);
    raw.close();
    const text = new TextDecoder('latin1');
    expect(JSON.stringify(kept)).not.toContain(PATIENT.displayName);
    expect(JSON.stringify(kept)).not.toContain('cbc-result');
    expect(JSON.stringify(kept)).not.toContain(PATIENT.id);
    expect(text.decode(file?.data)).not.toContain('%PDF');

    online.on = true;
    queue.wake();
    await vi.waitFor(() => {
      expect(server.attached).toHaveLength(1);
    });
  });

  it('goes on after a reload from the server’s offset, for the same member only', async () => {
    const server = fileServer();
    const who = owner();
    const queue = await queueOf(server, who);
    server.before = (call) => (call.includes(`/chunks/${String(CHUNK)}`) ? cut() : undefined);
    await queue.add([{ meta: meta(), bytes: bytes(2 * CHUNK) }]);
    await vi.waitFor(() => {
      expect(queue.view().files[0]).toMatchObject({ state: 'paused', offset: CHUNK });
    });
    queue.close();
    server.before = () => undefined;

    const other = await queueOf(server, owner());
    expect(other.view().files).toEqual([]);

    const from = server.calls.length;
    const back = await queueOf(server, who);
    await vi.waitFor(() => {
      expect(server.attached).toHaveLength(1);
    });
    expect(server.calls.slice(from).filter((c) => c.includes('/chunks/'))).toHaveLength(1);
    // The server has the file a moment before the queue reads its answer and lets the file go.
    await vi.waitFor(() => {
      expect(back.view().files).toEqual([]);
    });
  });

  it('stops a refused file for its member and sends the next; the day’s limit stops the chart’s', async () => {
    const server = fileServer();
    const queue = await queueOf(server, owner());
    let starts = 0;
    server.before = (call) => {
      if (call !== 'POST /files/uploads') return undefined;
      starts += 1;
      return starts === 1 ? errorAnswer(400, 'unsupported_type') : undefined;
    };
    await queue.add([
      { meta: meta(), bytes: bytes() },
      { meta: meta(), bytes: bytes() },
    ]);
    await vi.waitFor(() => {
      expect(queue.view().files.map((f) => f.state)).toEqual(['failed', 'done']);
    });
    expect(progressOf(queue.view().files)).toMatchObject({ failed: 1, waiting: 0 });
    const [stopped] = queue.view().files;
    await queue.retry(stopped?.file.id ?? '');
    await vi.waitFor(() => {
      expect(server.attached).toHaveLength(2);
    });

    server.before = () => errorAnswer(429, 'attachments_daily_limit', { dailyLimit: 50 });
    const from = server.calls.length;
    await queue.add([
      { meta: meta(), bytes: bytes() },
      { meta: meta(), bytes: bytes() },
    ]);
    await vi.waitFor(() => {
      expect(queue.view().files.map((f) => f.file.failed?.code)).toEqual([
        'attachments_daily_limit',
        'attachments_daily_limit',
      ]);
    });
    expect(server.calls.length - from).toBe(1);
  });

  it('sends a file again when the server kept it no longer, and once only by its command', async () => {
    const server = fileServer();
    const queue = await queueOf(server, owner());
    let asked = 0;
    server.before = (call) => {
      if (!call.endsWith('/attachments')) return undefined;
      asked += 1;
      return asked === 1 ? errorAnswer(404, 'file_not_found') : undefined;
    };
    await queue.add([{ meta: meta(), bytes: bytes() }]);
    await vi.waitFor(() => {
      expect(server.attached).toHaveLength(1);
    });
    expect(server.calls.filter((c) => c === 'POST /files/uploads')).toHaveLength(2);
  });

  it('forgets a removed file here and on the server, and everything when asked', async () => {
    const server = fileServer();
    const who = owner();
    const queue = await queueOf(server, who);
    server.before = (call) => (call.includes('/chunks/') ? cut() : undefined);
    await queue.add([{ meta: meta(), bytes: bytes() }]);
    await vi.waitFor(() => {
      expect(server.calls.some((c) => c.includes('/chunks/'))).toBe(true);
    });
    await queue.remove(queue.view().files[0]?.file.id ?? '');
    expect(queue.view().files).toEqual([]);
    await vi.waitFor(() => {
      expect(server.uploads.size).toBe(0);
    });

    await queue.add([{ meta: meta(), bytes: bytes() }]);
    queue.close();
    expect(await uploadsWaiting(who)).toBe(1);
    await clearUploads(who);
    expect(await uploadsWaiting(who)).toBe(0);
  });

  it('takes no file above the limit of the platform', () => {
    expect(MAX_BYTES).toBe(20 * 1024 * 1024);
  });
});
