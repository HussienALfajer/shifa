// Slice A-10-05: uploading a voice pack (spec A-10 criterion 8): chunks that go on after a cut from where
// the server is, what a refused file says, and the machine's checks as they end.
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { sendPack } from '../src/admin/voice-packs/send-pack.ts';
import { createShellClient } from '../src/client.ts';
import { buttonNamed, closePage, one, openAdminPage, page } from './a10p-page.ts';
import { FAILED, PACKS_API, PACKS_PAGE, pack, packServer } from './a10p-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const UPLOAD = '5c1f4c1e-4a43-4f0e-9f61-3c3b1f6f0e40';
const FILE = new File([new Uint8Array(10)], 'voice-2026.3.tar');

type Answer = Response | null;
/** A server that takes chunks of four bytes; null is a cut line. */
function server(commit: () => Answer, chunk: (offset: number) => Answer = () => json(200, {})) {
  const calls: string[] = [];
  const state = { offset: 0 };
  const fetch = (request: Request): Promise<Response> => {
    const path = new URL(request.url).pathname.replace(PACKS_API, '');
    calls.push(`${request.method} ${path.replace(UPLOAD, ':id')}`);
    const given = (answer: Answer) =>
      answer ? Promise.resolve(answer) : Promise.reject(new TypeError('cut'));
    if (path === '/uploads')
      return given(json(201, { uploadId: UPLOAD, offset: 0, chunkSize: 4, expiresAt: '' }));
    if (path.endsWith('/commit')) return given(commit());
    const at = Number(path.split('/').at(-1));
    const answer = chunk(at);
    if (answer?.ok !== true) return given(answer);
    state.offset = Math.min(FILE.size, at + 4);
    return given(json(200, { offset: state.offset }));
  };
  return { calls, state, fetch };
}
const send = (fetch: (r: Request) => Promise<Response>, before: Parameters<typeof sendPack>[3]) =>
  sendPack(
    createShellClient({ baseUrl: 'http://shell.test/api', fetch }).api,
    FILE,
    'a'.repeat(64),
    before,
    () => undefined,
    new AbortController().signal,
  );

describe('sending', () => {
  it('starts, sends every chunk in turn and commits', async () => {
    const s = server(() => json(201, pack({ state: 'checking' })));
    expect(await send(s.fetch, null)).toMatchObject({ kind: 'sent', pack: { version: '2026.3' } });
    expect(s.calls).toEqual([
      'POST /uploads',
      'PUT /uploads/:id/chunks/0',
      'PUT /uploads/:id/chunks/4',
      'PUT /uploads/:id/chunks/8',
      'POST /uploads/:id/commit',
    ]);
  });

  it('a cut goes on from where the server is', async () => {
    let cut = true;
    const s = server(
      () => json(201, pack({ state: 'checking' })),
      (at) => (at === 4 && cut ? null : json(200, {})),
    );
    const lost = await send(s.fetch, null);
    expect(lost).toMatchObject({ kind: 'lost', upload: { offset: 4 } });
    cut = false;
    s.calls.length = 0;
    const upload = lost.kind === 'lost' ? lost.upload : null;
    expect((await send(s.fetch, upload)).kind).toBe('sent');
    expect(s.calls[0]).toBe('PUT /uploads/:id/chunks/4');
  });

  it('one the server no longer has begins again', async () => {
    const s = server(
      () => null,
      () => errorAnswer(404, 'not_found'),
    );
    expect(await send(s.fetch, null)).toEqual({ kind: 'lost', upload: null });
  });

  it('a file that is not a pack is refused with its reason', async () => {
    const s = server(() => errorAnswer(400, 'not_a_pack'));
    expect(await send(s.fetch, null)).toEqual({ kind: 'refused', code: 'not_a_pack' });
  });
});

describe('the dialog', () => {
  afterEach(closePage);
  const dialog = () => one('[role="dialog"]');

  async function choose(commit: () => Response) {
    const bench = packServer([]);
    const { api } = bench;
    api.answers[`${PACKS_API}/uploads`] = () =>
      json(201, { uploadId: UPLOAD, offset: 0, chunkSize: 64, expiresAt: pack().uploadedAt });
    api.answers[`${PACKS_API}/uploads/${UPLOAD}/chunks/0`] = () =>
      json(200, { uploadId: UPLOAD, offset: 2 });
    api.answers[`${PACKS_API}/uploads/${UPLOAD}/commit`] = commit;
    await openAdminPage(api, PACKS_PAGE);
    await click(buttonNamed(page(), 'ارفع حزمة'));
    await flush(40);
    await act(async () => {
      const picker = one('[data-testid="pack-file"]') as HTMLInputElement;
      // Two bytes the fake API reads as JSON.
      const file = new File(['12'], 'voice-2026.3.tar');
      Object.defineProperty(picker, 'files', { value: [file], configurable: true });
      picker.dispatchEvent(new Event('change', { bubbles: true }));
      await Promise.resolve();
    });
    await flush(120);
    return bench;
  }

  it('checks what arrived, then names what did not pass', async () => {
    const checking = pack({ id: FAILED.id, state: 'checking', allowed: [] });
    const bench = await choose(() => json(201, checking));
    expect(dialog().textContent).toContain('يُفحص كل صوت');
    bench.packs = [FAILED];
    await flush(3200);
    expect(dialog().textContent).toContain('لم تُقبل الحزمة: صوتان لا يجتازان الفحص');
    expect(dialog().textContent).toContain('47: مشوّه');
  });

  it('a version that is here already says so', async () => {
    await choose(() => errorAnswer(409, 'version_taken'));
    expect(dialog().textContent).toContain('هذه النسخة مرفوعة من قبل');
    expect(buttonNamed(dialog(), 'اختر ملفًا آخر')).toBeTruthy();
  });
});
